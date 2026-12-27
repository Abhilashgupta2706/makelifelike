/**
 * realism-kit-webgpu.js  (part of the makelifelike skill)
 *
 * The same baseline as realism-kit.js for WebGPURenderer + TSL (three/webgpu), which is where three.js
 * now ships screen-space ambient occlusion, reflections, global illumination and temporal anti-aliasing.
 * Tested with three r188 (December 2026) in headless Chrome on WebGPURenderer's WebGL2 backend (forceWebGL).
 * NOT verified on the native WebGPU backend: the test machine had no stable WebGPU device. Test it on a real GPU.
 *
 * Use this path for NEW vanilla three.js projects that need ambient occlusion or other screen-space effects.
 * Do NOT move an existing project here unasked: ShaderMaterial, RawShaderMaterial, onBeforeCompile,
 * EffectComposer passes and many GLSL helper libraries do not run on WebGPURenderer.
 *
 * The TSL API moves quickly. If something errors on a newer release, read the JSDoc at the top of
 * node_modules/three/examples/jsm/tsl/display/<Name>Node.js: each file carries a current usage example.
 */
import * as THREE from 'three/webgpu';
import { pass, mrt, output, normalView, screenUV, builtinAOContext, uniform, float, vec2, vec3, vec4, mix, smoothstep, length, luminance, rand, time } from 'three/tsl';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';

export const KIT_TESTED_WITH = 188;

/** Renderer with the same colour pipeline as the WebGL kit. Call before anything else and await it. */
export async function createRendererGPU( canvas, o = {} ) {

	const renderer = new THREE.WebGPURenderer( { canvas, antialias: true, forceWebGL: o.forceWebGL === true } );
	await renderer.init(); // required before PMREM, feature checks or on-demand rendering
	renderer.setPixelRatio( Math.min( window.devicePixelRatio || 1, o.dpr ?? 1.5 ) );
	renderer.setSize( canvas.clientWidth || canvas.width, canvas.clientHeight || canvas.height, false );
	renderer.toneMapping = { agx: THREE.AgXToneMapping, neutral: THREE.NeutralToneMapping, aces: THREE.ACESFilmicToneMapping }[ o.toneMapping || 'neutral' ];
	renderer.toneMappingExposure = o.exposure ?? 1;
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFShadowMap; // soft on WebGPURenderer. PCFSoftShadowMap was removed here in r186.
	return renderer;

}

/** Soft-box room as light and reflections. No file needed. */
export async function envStudioGPU( renderer, scene, o = {} ) {

	const { RoomEnvironment } = await import( 'three/addons/environments/RoomEnvironment.js' );
	const pmrem = new THREE.PMREMGenerator( renderer );
	scene.environment = pmrem.fromScene( new RoomEnvironment(), 0.04 ).texture;
	scene.environmentIntensity = o.intensity ?? 1;
	pmrem.dispose();

}

/** Procedural sky (SkyMesh) as background and as light. The lighting copy has no sun disc. */
export async function envFromSkyGPU( renderer, scene, o = {} ) {

	const { SkyMesh } = await import( 'three/addons/objects/SkyMesh.js' );
	const dir = o.direction || new THREE.Vector3().setFromSphericalCoords( 1, THREE.MathUtils.degToRad( 90 - ( o.elevation ?? 30 ) ), THREE.MathUtils.degToRad( o.azimuth ?? 135 ) );
	const build = ( disc ) => {

		const s = new SkyMesh();
		s.scale.setScalar( 9000 );
		s.rayleigh.value = o.rayleigh ?? 1.2;
		s.mieCoefficient.value = 0.005 * ( o.turbidity ?? 3 ) / 2; // r188: turbidity is deprecated, fold it into mie
		s.mieDirectionalG.value = 0.8;
		if ( s.cloudCoverage ) s.cloudCoverage.value = o.clouds ?? 0.25;
		s.sunPosition.value.copy( dir );
		if ( s.showSunDisc ) s.showSunDisc.value = disc ? 1 : 0;
		return s;

	};

	const sky = build( true );
	scene.add( sky );
	const envScene = new THREE.Scene();
	envScene.add( build( false ) );
	const pmrem = new THREE.PMREMGenerator( renderer );
	scene.environment = pmrem.fromScene( envScene, 0, 1, 20000 ).texture;
	// Raw sky values are high. Start near 0.3 and calibrate with a grey card: see references/lighting.md.
	scene.environmentIntensity = o.intensity ?? 0.3;
	pmrem.dispose();
	return { sky, direction: dir };

}

/**
 * Post pipeline, everything opt-in:
 *   scene pass (linear HDR) with ambient occlusion fed INTO the lighting -> [bloom] -> tone map + sRGB (automatic) -> [grade, grain]
 *
 * Ambient occlusion here darkens only indirect light, which is physically right: a sunlit crevice stays sunlit.
 * Use pipeline.render() in the loop instead of renderer.render().
 *
 * @param {object} o
 * @param {boolean|object} [o.ao]     true or { radius: metres, scale, samples, resolutionScale }
 * @param {boolean|object} [o.bloom]  true or { strength (max 0.2), radius, threshold (min 1.0) }
 * @param {object} [o.grade]          { vignette (max 0.25), grain (max 0.02), saturation, contrast }
 */
export function createPipeline( renderer, scene, camera, o = {} ) {

	const pipeline = new THREE.RenderPipeline( renderer );
	const scenePass = pass( scene, camera );
	const out = { pipeline, nodes: {} };

	if ( o.ao ) {

		const a = typeof o.ao === 'object' ? o.ao : {};
		// Pre-pass: depth and normals only, opaque objects only.
		const prePass = pass( scene, camera );
		prePass.transparent = false;
		prePass.setMRT( mrt( { output: normalView } ) );
		const aoPass = ao( prePass.getTextureNode( 'depth' ), prePass.getTextureNode(), camera );
		aoPass.radius.value = a.radius ?? 0.4; // metres. Too large gives dark halos around everything.
		aoPass.scale.value = a.scale ?? 1.2; // r188 uses multi-bounce AO, which is weaker on bright surfaces: raise scale, not radius.
		aoPass.samples.value = a.samples ?? 16;
		aoPass.resolutionScale = a.resolutionScale ?? 0.5; // half resolution is enough and far cheaper
		scenePass.contextNode = builtinAOContext( aoPass.getTextureNode().sample( screenUV ).r );
		out.nodes.ao = aoPass;

	}

	let color = scenePass.getTextureNode( 'output' );

	if ( o.bloom ) {

		const b = typeof o.bloom === 'object' ? o.bloom : {};
		const bloomPass = bloom( color, Math.min( b.strength ?? 0.12, o.uncapped ? 9 : 0.2 ), b.radius ?? 0.6, o.uncapped ? ( b.threshold ?? 1 ) : Math.max( b.threshold ?? 1, 1 ) );
		color = color.add( bloomPass );
		out.nodes.bloom = bloomPass;

	}

	if ( o.grade ) {

		// Grade in display space: take over the output transform so it happens once, before the grade.
		const g = o.grade, cap = ( v, m ) => ( o.uncapped ? v : Math.min( v, m ) );
		pipeline.outputColorTransform = false;
		let c = color.renderOutput(); // tone mapping + sRGB
		const sat = float( THREE.MathUtils.clamp( g.saturation ?? 1, 0.85, 1.1 ) ), con = float( THREE.MathUtils.clamp( g.contrast ?? 1, 0.95, 1.1 ) );
		let rgb = mix( vec3( luminance( c.rgb ) ), c.rgb, sat );
		rgb = rgb.sub( 0.5 ).mul( con ).add( 0.5 );
		const vig = float( cap( g.vignette ?? 0, 0.25 ) );
		rgb = rgb.mul( float( 1 ).sub( vig.mul( smoothstep( 0.25, 0.85, length( screenUV.sub( 0.5 ) ).mul( 1.2 ) ) ) ) );
		// Grain as zero-mean noise, so it does not brighten the frame (FilmNode multiplies and only brightens).
		if ( g.grain ) rgb = rgb.add( rand( screenUV.add( vec2( time.fract(), time.mul( 1.7 ).fract() ) ) ).sub( 0.5 ).mul( cap( g.grain, 0.02 ) ) );
		color = vec4( rgb, c.a );

	}

	pipeline.outputNode = color;
	out.render = () => pipeline.render();
	return out;

}
