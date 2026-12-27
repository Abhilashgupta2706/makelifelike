/**
 * realism-kit.js  (part of the makelifelike skill)
 *
 * Thin helpers over official three.js APIs for a photoreal baseline on WebGLRenderer.
 * Tested with three r188 (December 2026) in headless Chrome. Written to also run on r163 and later
 * (scene.environmentIntensity, which the sky normalisation relies on, arrived in r163). Not tested on older releases.
 * frameStats() and the draw-call numbers in auditRealism() are for WebGLRenderer only.
 *
 * Needs the bare specifier 'three' to resolve: a bundler (Vite, webpack, Angular CLI) does this, and a plain page
 * needs an import map (see assets/starter.html).
 * No custom lighting shaders: only the grade pass and contact-shadow blur use small GLSL.
 *
 * If the installed three.js is newer and something here errors, trust the installed
 * source in node_modules/three over this file and read the Migration Guide:
 * https://github.com/mrdoob/three.js/wiki/Migration-Guide
 *
 * Everything is opt-in. Nothing here switches a post effect on unless you ask for it.
 */
import * as THREE from 'three';

export const KIT_TESTED_WITH = 188;
const REV = parseInt( THREE.REVISION, 10 );

/* ------------------------------------------------------------------ */
/* Quality tiers: pick the LOWEST tier that meets the brief.            */
/* Budgets are starting points. Measure on the real target device.      */
/* ------------------------------------------------------------------ */
export const TIERS = {
	low: { dpr: 1, shadowMap: 1024, shadows: true, msaa: 0, post: false, ao: false, bloom: false, contactShadows: true, maxDrawCalls: 80, maxTriangles: 100e3, maxTextureSize: 1024 },
	medium: { dpr: 1.5, shadowMap: 2048, shadows: true, msaa: 4, post: true, ao: false, bloom: false, contactShadows: true, maxDrawCalls: 200, maxTriangles: 300e3, maxTextureSize: 2048 },
	high: { dpr: 2, shadowMap: 4096, shadows: true, msaa: 4, post: true, ao: true, bloom: true, contactShadows: true, maxDrawCalls: 500, maxTriangles: 1e6, maxTextureSize: 4096 }
};

/** Rough device guess. A measured frame time on the real device beats this. */
export function guessTier() {

	const mobile = /Android|iPhone|iPad|Mobile/i.test( navigator.userAgent );
	const cores = navigator.hardwareConcurrency || 4;
	const mem = navigator.deviceMemory || 4;
	if ( mobile || cores <= 4 || mem <= 4 ) return 'low';
	if ( cores <= 8 || mem <= 8 ) return 'medium';
	return 'high';

}

/* ------------------------------------------------------------------ */
/* 1. Renderer: colour pipeline and shadows                             */
/* ------------------------------------------------------------------ */
/**
 * @param {HTMLCanvasElement} canvas
 * @param {object} o
 * @param {'low'|'medium'|'high'} [o.tier='medium']
 * @param {'agx'|'neutral'|'aces'} [o.toneMapping='agx']  agx: natural scenes. neutral: products and brand colours. aces: punchy film look.
 * @param {number} [o.exposure=1]
 */
export function createRenderer( canvas, o = {} ) {

	const tier = TIERS[ o.tier || 'medium' ];
	const renderer = new THREE.WebGLRenderer( { canvas, antialias: true, powerPreference: 'high-performance' } );
	renderer.setPixelRatio( Math.min( window.devicePixelRatio || 1, tier.dpr ) );
	const w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height;
	renderer.setSize( w, h, false );

	// Output is sRGB by default. Tone mapping turns scene light (0..infinity) into display values.
	renderer.outputColorSpace = THREE.SRGBColorSpace;
	renderer.toneMapping = { agx: THREE.AgXToneMapping, neutral: THREE.NeutralToneMapping, aces: THREE.ACESFilmicToneMapping }[ o.toneMapping || 'agx' ];
	renderer.toneMappingExposure = o.exposure ?? 1;

	renderer.shadowMap.enabled = tier.shadows;
	// r182+: PCFShadowMap is soft and PCFSoftShadowMap is deprecated.
	renderer.shadowMap.type = REV >= 182 ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
	return renderer;

}

/* ------------------------------------------------------------------ */
/* 2. Camera: think in lens millimetres, not fov                        */
/* ------------------------------------------------------------------ */
/** three.js fov is VERTICAL. 24mm ~ 53 deg, 35mm ~ 38 deg, 50mm ~ 27 deg, 85mm ~ 16 deg (full-frame, 24mm sensor height). */
export function focalLengthToFov( mm, sensorHeight = 24 ) {

	return THREE.MathUtils.radToDeg( 2 * Math.atan( sensorHeight / ( 2 * mm ) ) );

}

/* ------------------------------------------------------------------ */
/* 3. Light                                                             */
/* ------------------------------------------------------------------ */
/** Colour temperature in kelvin to a THREE.Color (Tanner Helland fit, 1000 K to 40000 K). */
export function kelvinToColor( k ) {

	const t = THREE.MathUtils.clamp( k, 1000, 40000 ) / 100;
	let r, g, b;
	if ( t <= 66 ) {

		r = 255;
		g = 99.4708025861 * Math.log( t ) - 161.1195681661;
		b = t <= 19 ? 0 : 138.5177312231 * Math.log( t - 10 ) - 305.0447927307;

	} else {

		r = 329.698727446 * Math.pow( t - 60, - 0.1332047592 );
		g = 288.1221695283 * Math.pow( t - 60, - 0.0755148492 );
		b = 255;

	}

	const c = ( v ) => THREE.MathUtils.clamp( v, 0, 255 ) / 255;
	return new THREE.Color().setRGB( c( r ), c( g ), c( b ), THREE.SRGBColorSpace );

}

/** Direction TO the sun. elevation: degrees above horizon. azimuth: degrees clockwise from +Z, seen from above. */
export function sunDirection( elevationDeg, azimuthDeg ) {

	const phi = THREE.MathUtils.degToRad( 90 - elevationDeg );
	const theta = THREE.MathUtils.degToRad( azimuthDeg );
	return new THREE.Vector3().setFromSphericalCoords( 1, phi, theta );

}

/**
 * Mood presets. One coherent bundle each: do not mix values between rows.
 *   sun   = DirectionalLight intensity. A surface facing the sun receives this much.
 *   skyE  = light a horizontal surface receives from the sky alone, in the same units.
 *   So sun:sky contrast = sun * sin(elevation) : skyE on the ground, and sun : skyE on a sun-facing wall.
 * Units are normalised so exposure stays near 1 (a real camera would change exposure instead).
 * whiteBalance is the kelvin value that renders as neutral: warmer lights look orange, cooler look blue.
 */
export const MOODS = {
	'noon-clear': { elevation: 58, sunKelvin: 5600, whiteBalance: 5600, sun: 3.3, skyE: 0.55, turbidity: 2.5, rayleigh: 1.0, clouds: 0.15, exposure: 0.42, visibilityKm: 30 },
	'afternoon': { elevation: 30, sunKelvin: 4900, whiteBalance: 5400, sun: 3.3, skyE: 0.5, turbidity: 3, rayleigh: 1.2, clouds: 0.25, exposure: 0.55, visibilityKm: 20 },
	'golden-hour': { elevation: 8, sunKelvin: 3300, whiteBalance: 5000, sun: 2.6, skyE: 0.55, turbidity: 6, rayleigh: 2.2, clouds: 0.25, exposure: 0.75, visibilityKm: 12 },
	'overcast': { elevation: 45, sunKelvin: 6500, whiteBalance: 6500, sun: 0.15, skyE: 2.2, turbidity: 12, rayleigh: 0.6, clouds: 0.95, exposure: 0.5, visibilityKm: 8 },
	'blue-hour': { elevation: - 5, sunKelvin: 9000, whiteBalance: 5500, sun: 0, skyE: 0.35, gradient: [ 0x0b1f4a, 0x44608f, 0xd8a078 ], exposure: 1.0, visibilityKm: 10 }
};

/** Colour of a light of temperature k as seen by a camera white-balanced to wb. */
export function lightColor( k, wb = 6500 ) {

	const c = kelvinToColor( k ), w = kelvinToColor( wb );
	c.r /= w.r;
	c.g /= w.g;
	c.b /= w.b;
	const m = Math.max( c.r, c.g, c.b );
	return c.multiplyScalar( 1 / m );

}

// Light arriving on an upward-facing surface from an environment scene (approximate, for normalising).
function measureUpIrradiance( renderer, envScene ) {

	const N = 64, FOV = 150, rt = new THREE.WebGLRenderTarget( N, N, { type: THREE.HalfFloatType } );
	const cam = new THREE.PerspectiveCamera( FOV, 1, 0.1, 30000 );
	cam.up.set( 0, 0, - 1 );
	cam.lookAt( 0, 1, 0 );
	const prev = renderer.getRenderTarget();
	renderer.setRenderTarget( rt );
	renderer.render( envScene, cam );
	const buf = new Uint16Array( N * N * 4 );
	renderer.readRenderTargetPixels( rt, 0, 0, N, N, buf );
	renderer.setRenderTarget( prev );
	rt.dispose();
	// E = integral of L * cos(theta) over the hemisphere. For a perspective image that is sum of L * cos^4(theta) * pixel area.
	const t = Math.tan( THREE.MathUtils.degToRad( FOV / 2 ) ), d = 2 * t / N, h = THREE.DataUtils.fromHalfFloat;
	const E = new THREE.Color( 0, 0, 0 );
	for ( let y = 0; y < N; y ++ ) for ( let x = 0; x < N; x ++ ) {

		const px = ( x + 0.5 ) * d - t, py = ( y + 0.5 ) * d - t, c2 = 1 / ( 1 + px * px + py * py ), i = ( y * N + x ) * 4;
		const w = c2 * c2 * d * d * SKY_CAL / Math.PI;
		E.r += Math.min( h( buf[ i ] ), 50 ) * w;
		E.g += Math.min( h( buf[ i + 1 ] ), 50 ) * w;
		E.b += Math.min( h( buf[ i + 2 ] ), 50 ) * w;

	}

	return E; // divided by pi: a grey card then reads albedo * skyE, like DirectionalLight intensity

}

const SKY_CAL = 1.25; // calibrated so that a grey card reads albedo * skyE (see references/lighting.md)

/**
 * Procedural sky as BOTH the visible background and the image-based light.
 * The sun disc is hidden in the lighting copy so that the DirectionalLight is the only sun.
 * For the best realism use a real HDRI instead: see envFromHDR().
 */
export async function envFromSky( renderer, scene, o = {} ) {

	const m = { ...MOODS[ o.mood || 'noon-clear' ], ...o };
	const dir = sunDirection( m.elevation, o.azimuth ?? 135 );
	const pmrem = new THREE.PMREMGenerator( renderer );
	const envScene = new THREE.Scene();
	let sky = null, dome = null;

	if ( m.gradient || m.elevation < 0 ) {

		// Sun below the horizon: the analytic sky goes black, so use a painted gradient (zenith, mid, horizon glow).
		const g = m.gradient || [ 0x0b1f4a, 0x44608f, 0xd8a078 ];
		const c = document.createElement( 'canvas' );
		c.width = 4;
		c.height = 256;
		const ctx = c.getContext( '2d' ), grd = ctx.createLinearGradient( 0, 0, 0, 256 );
		const hex = ( h ) => '#' + new THREE.Color( h ).getHexString();
		grd.addColorStop( 0, hex( g[ 0 ] ) );
		grd.addColorStop( 0.42, hex( g[ 1 ] ) );
		grd.addColorStop( 0.5, hex( g[ 2 ] ) );
		grd.addColorStop( 0.53, hex( g[ 1 ] ) );
		grd.addColorStop( 1, '#101216' );
		ctx.fillStyle = grd;
		ctx.fillRect( 0, 0, 4, 256 );
		const tex = new THREE.CanvasTexture( c );
		tex.colorSpace = THREE.SRGBColorSpace;
		const mk = () => new THREE.Mesh( new THREE.SphereGeometry( 9000, 32, 32 ), new THREE.MeshBasicMaterial( { map: tex, side: THREE.BackSide, fog: false, depthWrite: false } ) );
		dome = mk();
		dome.name = 'SkyDome';
		dome.userData.noContactShadow = true;
		envScene.add( mk() );

	} else {

		const { Sky } = await import( 'three/addons/objects/Sky.js' );
		const build = () => {

			const s = new Sky();
			s.scale.setScalar( 9000 );
			const u = s.material.uniforms;
			const set = ( k, v ) => {

				if ( u[ k ] !== undefined ) u[ k ].value = v;

			};

			// r188 deprecated the turbidity uniform: haze now goes into mieCoefficient (0.005 * turbidity / 2).
			if ( REV >= 188 ) set( 'mieCoefficient', 0.005 * ( m.turbidity ?? 2 ) / 2 );
			else {

				set( 'turbidity', m.turbidity );
				set( 'mieCoefficient', 0.005 );

			}

			set( 'rayleigh', m.rayleigh );
			set( 'mieDirectionalG', 0.8 );
			set( 'cloudCoverage', m.clouds ); // r18x Sky has clouds. Older versions ignore this.
			u.sunPosition.value.copy( dir );
			return s;

		};

		sky = build();
		sky.name = 'Sky';
		// Let the visible sky be dimmed by the same factor as the sky light, so background and lighting agree.
		// Analytic skies are far more saturated than measured skylight, which turns every shadow electric blue.
		// The lighting copy is desaturated (skySaturation), the visible sky only slightly.
		const patch = ( mesh, brightness, saturation ) => {

			const mat = mesh.material, fs = mat.fragmentShader;
			mat.uniforms.skyBrightness = { value: brightness };
			mat.uniforms.skySaturation = { value: saturation };
			if ( fs.includes( '#include <tonemapping_fragment>' ) ) mat.fragmentShader = 'uniform float skyBrightness;\nuniform float skySaturation;\n' + fs.replace( '#include <tonemapping_fragment>', 'gl_FragColor.rgb = mix( vec3( dot( gl_FragColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) ), gl_FragColor.rgb, skySaturation ) * skyBrightness;\n#include <tonemapping_fragment>' );

		};

		patch( sky, 1, o.skyVisibleSaturation ?? 0.85 );
		const envSky = build();
		patch( envSky, 1, o.skySaturation ?? 0.45 );
		// Lighting copy has no sun disc: the DirectionalLight is the only sun. Two suns is a classic fake.
		if ( envSky.material.uniforms.showSunDisc ) envSky.material.uniforms.showSunDisc.value = 0;
		envScene.add( envSky );

	}

	// Normalise: whatever the sky model outputs, scale it so a horizontal surface receives skyE.
	const rgb = measureUpIrradiance( renderer, envScene );
	const measured = 0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b;
	const scale = measured > 1e-4 ? ( m.skyE ?? 0.5 ) / measured : 1;
	const skyRGB = rgb.multiplyScalar( scale ); // light from the sky on flat ground, per channel
	const target = pmrem.fromScene( envScene, 0, 1, 20000 );
	scene.environment = target.texture;
	scene.environmentIntensity = scale;
	pmrem.dispose();
	envScene.traverse( ( n ) => {

		if ( n.isSky && n.dispose ) return n.dispose(); // r188 Sky also owns a cloud noise render target
		n.geometry?.dispose();
		n.material?.dispose();

	} );

	if ( sky ) {

		sky.material.uniforms.skyBrightness.value = scale * ( o.skyVisibleBoost ?? 1 );
		scene.add( sky );

	} else {

		dome.material.color.setScalar( scale * ( o.skyVisibleBoost ?? 1 ) );
		scene.add( dome );

	}

	if ( o.setExposure !== false && m.exposure ) renderer.toneMappingExposure = m.exposure;
	return { sky: sky || dome, direction: dir, mood: m, target, scale, measured, skyRGB };

}

/**
 * Real HDRI as light and reflections. Prefer CC0 files from polyhaven.com (1k or 2k .hdr is enough for lighting).
 * If the HDRI contains a visible sun, either use it alone (no DirectionalLight, so no sharp shadows),
 * or add ONE DirectionalLight aimed from the HDRI's sun and lower environmentIntensity.
 */
export async function envFromHDR( renderer, scene, url, o = {} ) {

	// r180 and later: HDRLoader. On older versions pass the class yourself: { Loader: RGBELoader }.
	// (A literal import of a file that does not exist in the installed version breaks bundlers, so only one is named here.)
	const Loader = o.Loader || ( await import( 'three/addons/loaders/HDRLoader.js' ) ).HDRLoader;
	const tex = await new Loader().loadAsync( url );
	tex.mapping = THREE.EquirectangularReflectionMapping;
	scene.environment = tex;
	scene.environmentIntensity = o.intensity ?? 1;
	if ( o.rotationY ) scene.environmentRotation.y = o.rotationY;
	if ( o.background !== false ) {

		scene.background = tex;
		scene.backgroundBlurriness = o.backgroundBlur ?? 0;
		scene.backgroundIntensity = o.backgroundIntensity ?? 1;
		if ( o.rotationY ) scene.backgroundRotation.y = o.rotationY;

	}

	return tex;

}

/** Neutral soft-box room. Good default for product and car viewers. No file needed. */
export async function envStudio( renderer, scene, o = {} ) {

	const { RoomEnvironment } = await import( 'three/addons/environments/RoomEnvironment.js' );
	const pmrem = new THREE.PMREMGenerator( renderer );
	const room = new RoomEnvironment();
	const target = pmrem.fromScene( room, 0.04 );
	scene.environment = target.texture;
	scene.environmentIntensity = o.intensity ?? 1;
	pmrem.dispose();
	return target;

}

/**
 * One sun with shadows fitted to the area that matters.
 * @param {THREE.Box3} o.fit  Box that must receive sharp shadows. Keep it as SMALL as the shot allows.
 * @param {object} [o.balanceWith]  The object returned by envFromSky(). Sets the sun colour by auto white balance.
 */
export function addSun( scene, o = {} ) {

	const tier = TIERS[ o.tier || 'medium' ];
	const dir = o.direction || sunDirection( o.elevation ?? 45, o.azimuth ?? 135 );
	let color = lightColor( o.kelvin ?? 5600, o.whiteBalance ?? 5600 );
	const intensity = o.intensity ?? 3;
	if ( o.balanceWith?.skyRGB && intensity > 0 ) {

		// Auto white balance, as a camera does: choose the sun colour so that sun + sky on sunlit ground adds up to
		// the intended cast (neutral at noon, warm at golden hour). Shadows then go cool on their own, lit by sky only.
		const sky = o.balanceWith.skyRGB, sunE = intensity * Math.max( dir.y, 0.12 );
		const cast = new THREE.Color( 1, 1, 1 ).lerp( color, 0.6 );
		const total = sunE + 0.2126 * sky.r + 0.7152 * sky.g + 0.0722 * sky.b;
		const c = new THREE.Color( ( total * cast.r - sky.r ) / sunE, ( total * cast.g - sky.g ) / sunE, ( total * cast.b - sky.b ) / sunE );
		c.r = THREE.MathUtils.clamp( c.r, 0.3, 2 );
		c.g = THREE.MathUtils.clamp( c.g, 0.3, 2 );
		c.b = THREE.MathUtils.clamp( c.b, 0.25, 2 );
		const l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
		color = c.multiplyScalar( 1 / l ); // keep the brightness, change only the colour

	}

	const sun = new THREE.DirectionalLight( color, intensity );
	sun.name = 'Sun';
	sun.castShadow = tier.shadows && o.shadows !== false;

	const box = o.fit || new THREE.Box3( new THREE.Vector3( - 10, 0, - 10 ), new THREE.Vector3( 10, 6, 10 ) );
	const sphere = box.getBoundingSphere( new THREE.Sphere() );
	const r = sphere.radius;
	sun.position.copy( sphere.center ).addScaledVector( dir, r * 2 );
	sun.target.position.copy( sphere.center );
	scene.add( sun, sun.target );

	const cam = sun.shadow.camera;
	cam.left = cam.bottom = - r;
	cam.right = cam.top = r;
	cam.near = 0.1;
	cam.far = r * 4;
	cam.updateProjectionMatrix();
	const size = o.mapSize || tier.shadowMap;
	sun.shadow.mapSize.set( size, size );
	// Bias scales with texel size. Too low gives acne (stripes). Too high detaches the shadow from the object.
	const texel = ( 2 * r ) / size;
	sun.shadow.bias = - 0.0001;
	sun.shadow.normalBias = texel * 1.5;
	// Penumbra width in texels. The real sun is 0.53 degrees wide, so shadows soften with distance from the caster.
	sun.shadow.radius = o.softness ?? 2.5;
	sun.userData.shadowTexelMetres = texel;
	return sun;

}

/* ------------------------------------------------------------------ */
/* 4. Grounding: contact shadows that work on every tier                */
/* ------------------------------------------------------------------ */
/**
 * Soft dark patch where objects meet the floor (a blurred depth render from below).
 * This is the single cheapest fix for "floating" objects. Call .update() after objects move.
 * Static scene: call update() once.
 *
 * Defaults suit a room or yard: size 10 m, height 1.2 m (how far above the floor still casts), y just above 0.
 * Tabletop: { size: 1.5, height: 0.25, y: tableTopY + 0.001, x, z, blur: 1.6 } and set
 * userData.noContactShadow = true on the table itself and on anything that should not count as a caster.
 */
// createContactShadows: portions adapted from the three.js contact-shadow example and blur shaders
// (MIT, Copyright three.js authors). See THIRD_PARTY_NOTICES.md.
export function createContactShadows( renderer, scene, o = {} ) {

	const size = o.size ?? 10, res = o.resolution ?? 512, height = o.height ?? 1.2;
	const blur = o.blur ?? 2.2, opacity = o.opacity ?? 0.55, y = o.y ?? 0.002;

	const group = new THREE.Group();
	group.name = 'ContactShadows';
	group.position.set( o.x ?? 0, y, o.z ?? 0 );

	const rt = new THREE.WebGLRenderTarget( res, res );
	const rtBlur = new THREE.WebGLRenderTarget( res, res );
	rt.texture.generateMipmaps = rtBlur.texture.generateMipmaps = false;

	const planeGeo = new THREE.PlaneGeometry( size, size ).rotateX( Math.PI / 2 );
	const plane = new THREE.Mesh( planeGeo, new THREE.MeshBasicMaterial( { map: rt.texture, opacity, transparent: true, depthWrite: false, toneMapped: false } ) );
	plane.renderOrder = 1;
	plane.scale.y = - 1;
	group.add( plane );

	const cam = new THREE.OrthographicCamera( - size / 2, size / 2, size / 2, - size / 2, 0, height );
	cam.rotation.x = Math.PI / 2; // looks up from the floor
	group.add( cam );

	// Depth as alpha: closer to the floor = darker.
	const depthMat = new THREE.MeshDepthMaterial();
	depthMat.depthTest = depthMat.depthWrite = false;
	depthMat.userData.darkness = { value: o.darkness ?? 1.6 };
	depthMat.onBeforeCompile = ( s ) => {

		s.uniforms.darkness = depthMat.userData.darkness;
		s.fragmentShader = 'uniform float darkness;\n' + s.fragmentShader.replace(
			'gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );',
			'gl_FragColor = vec4( vec3( 0.0 ), ( 1.0 - fragCoordZ ) * darkness );' );

	};

	const blurMat = ( dirX, dirY ) => new THREE.ShaderMaterial( {
		uniforms: { tDiffuse: { value: null }, d: { value: new THREE.Vector2( dirX, dirY ) } },
		vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
		fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 d; varying vec2 vUv; void main(){ vec4 s = vec4(0.0); s += texture2D(tDiffuse, vUv - 4.0*d)*0.051; s += texture2D(tDiffuse, vUv - 3.0*d)*0.0918; s += texture2D(tDiffuse, vUv - 2.0*d)*0.12245; s += texture2D(tDiffuse, vUv - d)*0.1531; s += texture2D(tDiffuse, vUv)*0.1633; s += texture2D(tDiffuse, vUv + d)*0.1531; s += texture2D(tDiffuse, vUv + 2.0*d)*0.12245; s += texture2D(tDiffuse, vUv + 3.0*d)*0.0918; s += texture2D(tDiffuse, vUv + 4.0*d)*0.051; gl_FragColor = s; }',
		depthTest: false
	} );
	const hBlur = blurMat( 1, 0 ), vBlur = blurMat( 0, 1 );
	const blurPlane = new THREE.Mesh( planeGeo );
	blurPlane.visible = false;
	group.add( blurPlane );

	const pass = ( amount ) => {

		blurPlane.visible = true;
		blurPlane.material = hBlur;
		hBlur.uniforms.tDiffuse.value = rt.texture;
		hBlur.uniforms.d.value.set( amount / res, 0 );
		renderer.setRenderTarget( rtBlur );
		renderer.render( blurPlane, cam );
		blurPlane.material = vBlur;
		vBlur.uniforms.tDiffuse.value = rtBlur.texture;
		vBlur.uniforms.d.value.set( 0, amount / res );
		renderer.setRenderTarget( rt );
		renderer.render( blurPlane, cam );
		blurPlane.visible = false;

	};

	scene.add( group );

	group.update = () => {

		const bg = scene.background, om = scene.overrideMaterial, ca = renderer.getClearAlpha(), target = renderer.getRenderTarget();
		const hidden = [];
		scene.traverse( ( n ) => {

			// Skip sky domes, helpers and anything flagged as not grounded.
			if ( n.isMesh && n.visible && ( n.material?.side === THREE.BackSide || n.userData.noContactShadow || n.material?.transparent ) ) {

				n.visible = false;
				hidden.push( n );

			}

		} );
		plane.visible = false;
		scene.background = null;
		scene.overrideMaterial = depthMat;
		renderer.setClearAlpha( 0 );
		renderer.setRenderTarget( rt );
		renderer.clear();
		renderer.render( scene, cam );
		scene.overrideMaterial = om;
		pass( blur );
		pass( blur * 0.4 );
		renderer.setRenderTarget( target );
		renderer.setClearAlpha( ca );
		scene.background = bg;
		plane.visible = true;
		hidden.forEach( ( n ) => ( n.visible = true ) );

	};

	group.dispose = () => {

		rt.dispose();
		rtBlur.dispose();
		planeGeo.dispose();
		plane.material.dispose();
		hBlur.dispose();
		vBlur.dispose();
		depthMat.dispose();
		scene.remove( group );

	};

	return group;

}

/* ------------------------------------------------------------------ */
/* 5. Materials: procedural surface maps when no scanned textures exist */
/* ------------------------------------------------------------------ */
function hash( x, y, s ) {

	let h = ( x * 374761393 + y * 668265263 + s * 1442695041 ) | 0;
	h = ( h ^ ( h >>> 13 ) ) * 1274126177 | 0;
	return ( ( h ^ ( h >>> 16 ) ) >>> 0 ) / 4294967295;

}

/** Tileable value noise with several octaves. Returns 0..1. */
function fbm( x, y, period, octaves, seed ) {

	let sum = 0, amp = 0.5, norm = 0, p = period;
	for ( let o = 0; o < octaves; o ++ ) {

		const xi = Math.floor( x ), yi = Math.floor( y ), xf = x - xi, yf = y - yi;
		const u = xf * xf * ( 3 - 2 * xf ), v = yf * yf * ( 3 - 2 * yf );
		const w = ( a, b ) => hash( ( ( a % p ) + p ) % p, ( ( b % p ) + p ) % p, seed + o * 17 );
		const a = w( xi, yi ), b = w( xi + 1, yi ), c = w( xi, yi + 1 ), d = w( xi + 1, yi + 1 );
		sum += amp * ( a + ( b - a ) * u + ( c - a ) * v + ( a - b - c + d ) * u * v );
		norm += amp;
		amp *= 0.5;
		x *= 2;
		y *= 2;
		p *= 2;

	}

	return sum / norm;

}

/**
 * Colour, roughness and bump maps from layered noise: broad stains + medium blotches + fine grain.
 * Three scales matter: one scale of noise reads as "procedural", three read as a surface.
 * This is a FALLBACK. Photoscanned CC0 texture sets (Poly Haven, ambientCG) look better.
 *
 * @param {object} o
 * @param {number|string} o.color       Base colour (sRGB hex). Keep non-metals between about #323232 and #f0f0f0.
 * @param {number} [o.roughness=0.7]    Mean roughness.
 * @param {number} [o.roughnessVar=0.25] How far roughness swings. This variation is what breaks the "plastic" look.
 * @param {number} [o.colorVar=0.12]    Brightness swing of the colour map.
 * @param {number} [o.grain=0.5]        Strength of fine bump detail.
 * @param {number} [o.stretch=1]        >1 stretches the pattern along U (wood grain, brushed metal).
 * @param {number} [o.repeat=1]         Texture repeats across the UV range. Set from real size: about one repeat per 1 to 3 metres.
 * @param {number} [o.speckle=0.5]      Per-pixel sparkle (concrete aggregate, sand, cast metal). 0 for smooth paint.
 */
export function makeSurfaceMaps( o = {} ) {

	const size = o.size ?? 512, seed = o.seed ?? 1, stretch = o.stretch ?? 1;
	const base = new THREE.Color( o.color ?? 0x8a8a86 ).convertLinearToSRGB();
	const rough = o.roughness ?? 0.7, rVar = o.roughnessVar ?? 0.25, cVar = o.colorVar ?? 0.12, grain = o.grain ?? 0.5;
	const mk = () => {

		const c = document.createElement( 'canvas' );
		c.width = c.height = size;
		return c;

	};

	const cC = mk(), cR = mk(), cB = mk();
	const iC = cC.getContext( '2d' ).createImageData( size, size ), iR = cR.getContext( '2d' ).createImageData( size, size ), iB = cB.getContext( '2d' ).createImageData( size, size );
	for ( let y = 0; y < size; y ++ ) for ( let x = 0; x < size; x ++ ) {

		const u = x / size, v = y / size, i = ( y * size + x ) * 4;
		const broad = fbm( u * 3 / stretch, v * 3, 3, 3, seed );
		const mid = fbm( u * 12 / stretch, v * 12, 12, 3, seed + 5 );
		const fine = fbm( u * 96 / stretch, v * 96 * ( stretch > 1 ? 2 : 1 ), 96, 2, seed + 9 );
		const speck = hash( x, y, seed + 3 );
		const tone = 1 + ( broad - 0.5 ) * cVar * 0.7 + ( mid - 0.5 ) * cVar * 0.9 + ( fine - 0.5 ) * cVar * 1.1 + ( speck - 0.5 ) * cVar * ( o.speckle ?? 0.5 );
		iC.data[ i ] = Math.min( 255, base.r * 255 * tone );
		iC.data[ i + 1 ] = Math.min( 255, base.g * 255 * tone );
		iC.data[ i + 2 ] = Math.min( 255, base.b * 255 * tone * ( 1 - ( broad - 0.5 ) * 0.06 ) );
		iC.data[ i + 3 ] = 255;
		// Dark stains are usually rougher (dust, dirt). Polished patches are smoother.
		const r = THREE.MathUtils.clamp( rough + ( 0.5 - broad ) * rVar * 1.2 + ( mid - 0.5 ) * rVar * 0.9 + ( fine - 0.5 ) * rVar * 0.4, 0.04, 1 );
		iR.data[ i ] = iR.data[ i + 1 ] = iR.data[ i + 2 ] = r * 255;
		iR.data[ i + 3 ] = 255;
		const b = 0.5 + ( fine - 0.5 ) * grain + ( mid - 0.5 ) * grain * 0.4 + ( speck - 0.5 ) * grain * ( o.speckle ?? 0.5 ) * 0.6;
		iB.data[ i ] = iB.data[ i + 1 ] = iB.data[ i + 2 ] = THREE.MathUtils.clamp( b, 0, 1 ) * 255;
		iB.data[ i + 3 ] = 255;

	}

	cC.getContext( '2d' ).putImageData( iC, 0, 0 );
	cR.getContext( '2d' ).putImageData( iR, 0, 0 );
	cB.getContext( '2d' ).putImageData( iB, 0, 0 );
	const tex = ( c, srgb, rep ) => {

		const t = new THREE.CanvasTexture( c );
		t.wrapS = t.wrapT = THREE.RepeatWrapping;
		t.repeat.setScalar( rep );
		t.anisotropy = 8;
		// Colour maps are sRGB. Roughness, bump, normal, metalness and AO are data: leave them untagged.
		t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
		return t;

	};

	const rep = o.repeat ?? 1;
	// Each map has its own UV transform (r151+). A different, non-integer repeat for roughness hides the tiling.
	return { map: tex( cC, true, rep ), roughnessMap: tex( cR, false, o.roughnessRepeat ?? rep * 0.37 ), bumpMap: tex( cB, false, rep ) };

}

/** Convenience: a PBR material from makeSurfaceMaps(). metal=true gives a raw metal (metalness 1). */
export function makeSurfaceMaterial( o = {} ) {

	const maps = makeSurfaceMaps( o );
	return new THREE.MeshStandardMaterial( {
		...maps,
		roughness: 1, // the map carries the value
		metalness: o.metal ? 1 : 0, // metalness is 0 or 1. In-between values are for dirt transitions inside a map only.
		bumpScale: o.bumpScale ?? 0.6
	} );

}

/**
 * Large-scale tonal variation as vertex colours (multiplies the colour map, costs nothing).
 * Real floors, walls and terrain are never one even tone across 20 metres. The geometry needs enough vertices.
 * @param {number} [o.scale=6]   Size of the blotches in metres.
 * @param {number} [o.amount=0.25] Brightness swing (0.25 = plus or minus 12%).
 */
export function applyMacroVariation( mesh, o = {} ) {

	const g = mesh.geometry, pos = g.attributes.position, scale = o.scale ?? 6, amount = o.amount ?? 0.25, seed = o.seed ?? 2;
	const col = new Float32Array( pos.count * 3 ), v = new THREE.Vector3();
	for ( let i = 0; i < pos.count; i ++ ) {

		v.fromBufferAttribute( pos, i );
		const n = fbm( v.x / scale + 100, ( v.z + v.y ) / scale + 100, 4096, 4, seed );
		const t = 1 + ( n - 0.5 ) * 2 * amount;
		col[ i * 3 ] = t;
		col[ i * 3 + 1 ] = t;
		col[ i * 3 + 2 ] = t * ( 1 - ( n - 0.5 ) * 0.05 );

	}

	g.setAttribute( 'color', new THREE.BufferAttribute( col, 3 ) );
	// Clone: with vertexColors on, any OTHER mesh sharing this material but lacking a colour attribute renders black.
	mesh.material = mesh.material.clone();
	mesh.material.vertexColors = true;

}

/* ------------------------------------------------------------------ */
/* 6. Post: opt-in, capped, in the right order                          */
/* ------------------------------------------------------------------ */
// Hard caps. Effects must be invisible at first glance. If you can name the effect from the frame, it is too strong.
export const CAPS = { bloomStrength: 0.2, bloomThresholdMin: 1.0, vignette: 0.25, grain: 0.02, saturation: [ 0.85, 1.1 ], contrast: [ 0.95, 1.1 ] };

const GradeShader = {
	name: 'RealismGrade',
	uniforms: { tDiffuse: { value: null }, vignette: { value: 0 }, grain: { value: 0 }, saturation: { value: 1 }, contrast: { value: 1 }, tint: { value: new THREE.Color( 1, 1, 1 ) }, time: { value: 0 } },
	vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
	fragmentShader: `
		uniform sampler2D tDiffuse; uniform float vignette, grain, saturation, contrast, time; uniform vec3 tint; varying vec2 vUv;
		float h( vec2 p ){ p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
		void main(){
			vec4 c = texture2D( tDiffuse, vUv );
			c.rgb *= tint;                                             // white balance trim
			float l = dot( c.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
			c.rgb = mix( vec3( l ), c.rgb, saturation );
			c.rgb = ( c.rgb - 0.5 ) * contrast + 0.5;
			vec2 q = vUv - 0.5;
			c.rgb *= 1.0 - vignette * smoothstep( 0.25, 0.85, length( q ) * 1.2 );
			c.rgb += ( h( vUv * 1000.0 + time ) - 0.5 ) * grain;        // also hides 8-bit banding in skies
			gl_FragColor = vec4( clamp( c.rgb, 0.0, 1.0 ), c.a );
		}`
};

/**
 * Post chain in the only correct order:
 *   render (linear HDR, MSAA) -> [AO] -> [depth of field] -> [bloom] -> OutputPass (tone map + sRGB, once) -> [grade in display space]
 * Options: ao (+ GTAOPass class on r187 or older), dof { focus, aperture, maxblur }, bloom { strength, radius, threshold },
 * grade { vignette, grain, saturation, contrast, tint }.
 * Use composer.render() instead of renderer.render() once this exists.
 * Everything is off unless requested. Values above CAPS are clamped unless o.uncapped is true.
 */
export async function createPost( renderer, scene, camera, o = {} ) {

	const tier = TIERS[ o.tier || 'medium' ];
	const [ { EffectComposer }, { RenderPass }, { OutputPass }, { ShaderPass } ] = await Promise.all( [
		import( 'three/addons/postprocessing/EffectComposer.js' ),
		import( 'three/addons/postprocessing/RenderPass.js' ),
		import( 'three/addons/postprocessing/OutputPass.js' ),
		import( 'three/addons/postprocessing/ShaderPass.js' )
	] );
	const size = renderer.getDrawingBufferSize( new THREE.Vector2() );
	// A composer target has no canvas MSAA. Ask for samples here or edges go jagged.
	const rt = new THREE.WebGLRenderTarget( size.x, size.y, { type: THREE.HalfFloatType, samples: tier.msaa } );
	const composer = new EffectComposer( renderer, rt );
	composer.addPass( new RenderPass( scene, camera ) );
	const cap = ( v, max ) => ( o.uncapped ? v : Math.min( v, max ) );
	const out = { composer, passes: {} };

	if ( o.ao && tier.ao ) {

		// Screen-space ambient occlusion on WebGL exists only up to r187 (GTAOPass was removed in r188).
		// It is not imported here, because naming a missing file breaks bundlers. On r187 or older pass the class in:
		//   import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';  createPost( ..., { ao: true, GTAOPass } )
		if ( o.GTAOPass ) {

			const ao = new o.GTAOPass( scene, camera, size.x, size.y );
			ao.updateGtaoMaterial?.( { radius: o.aoRadius ?? 0.35, distanceExponent: 1, thickness: 1, scale: 1, samples: 16 } );
			composer.addPass( ao );
			out.passes.ao = ao;

		} else {

			console.info( '[realism-kit] No screen-space AO on WebGLRenderer in three r' + REV + '. Use contact shadows and baked or aoMap occlusion, or realism-kit-webgpu.js.' );

		}

	}

	if ( o.dof ) {

		// Depth of field. focus is the distance to the sharp plane in metres. Keep aperture small: strong blur on a wide
		// shot makes a scene look like a miniature. Off for architecture and landscape.
		const { BokehPass } = await import( 'three/addons/postprocessing/BokehPass.js' );
		const d = typeof o.dof === 'object' ? o.dof : {};
		const dof = new BokehPass( scene, camera, { focus: d.focus ?? 3, aperture: d.aperture ?? 0.0006, maxblur: o.uncapped ? ( d.maxblur ?? 0.006 ) : Math.min( d.maxblur ?? 0.006, 0.01 ) } );
		composer.addPass( dof );
		out.passes.dof = dof;

	}

	if ( o.bloom && tier.bloom ) {

		const { UnrealBloomPass } = await import( 'three/addons/postprocessing/UnrealBloomPass.js' );
		const b = typeof o.bloom === 'object' ? o.bloom : {};
		// Threshold above 1.0 (linear) means only true light sources and sun glints bloom, never white walls.
		const bloom = new UnrealBloomPass( size, cap( b.strength ?? 0.12, CAPS.bloomStrength ), b.radius ?? 0.6, o.uncapped ? ( b.threshold ?? 1.0 ) : Math.max( b.threshold ?? 1.0, CAPS.bloomThresholdMin ) );
		composer.addPass( bloom );
		out.passes.bloom = bloom;

	}

	composer.addPass( new OutputPass() ); // tone mapping + sRGB happen here, exactly once

	if ( o.grade ) {

		const g = o.grade;
		const grade = new ShaderPass( GradeShader );
		const clampR = ( v, [ a, b ] ) => ( o.uncapped ? v : THREE.MathUtils.clamp( v, a, b ) );
		grade.uniforms.vignette.value = cap( g.vignette ?? 0, CAPS.vignette );
		grade.uniforms.grain.value = cap( g.grain ?? 0, CAPS.grain );
		grade.uniforms.saturation.value = clampR( g.saturation ?? 1, CAPS.saturation );
		grade.uniforms.contrast.value = clampR( g.contrast ?? 1, CAPS.contrast );
		if ( g.tint ) grade.uniforms.tint.value.set( g.tint );
		composer.addPass( grade );
		out.passes.grade = grade;

	}

	out.setSize = ( w, h ) => composer.setSize( w, h );
	out.render = ( dt ) => {

		if ( out.passes.grade ) out.passes.grade.uniforms.time.value = ( performance.now() % 1000 ) / 1000;
		composer.render( dt );

	};

	return out;

}

/* ------------------------------------------------------------------ */
/* 7. Atmosphere                                                        */
/* ------------------------------------------------------------------ */
/**
 * Distance haze. Density comes from visibility, and the colour MUST match the horizon or the scene gets a hard edge.
 * FogExp2 falls off with distance squared, so density is about 2 / visibility in metres.
 */
export function addHaze( scene, o = {} ) {

	const vis = ( o.visibilityKm ?? 20 ) * 1000;
	scene.fog = new THREE.FogExp2( o.color ?? 0xbfd0e0, 2 / vis );
	return scene.fog;

}

/* ------------------------------------------------------------------ */
/* 8. Measure: numbers the agent can check without eyes                 */
/* ------------------------------------------------------------------ */
/**
 * Reads the frame that was JUST rendered (call right after render, in the same task).
 * A normally exposed daylight frame: mean about 0.35 to 0.55, clipped under 1%, crushed under 2%.
 */
export function frameStats( renderer ) {

	const gl = renderer.getContext();
	const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
	const step = Math.max( 1, Math.floor( Math.min( w, h ) / 160 ) );
	const px = new Uint8Array( w * h * 4 );
	gl.readPixels( 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px );
	const lum = [];
	let clipped = 0, crushed = 0, sat = 0;
	for ( let y = 0; y < h; y += step ) for ( let x = 0; x < w; x += step ) {

		const i = ( y * w + x ) * 4, r = px[ i ] / 255, g = px[ i + 1 ] / 255, b = px[ i + 2 ] / 255;
		const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
		lum.push( l );
		if ( r > 0.985 && g > 0.985 && b > 0.985 ) clipped ++;
		if ( l < 0.02 ) crushed ++;
		const mx = Math.max( r, g, b ), mn = Math.min( r, g, b );
		sat += mx > 0 ? ( mx - mn ) / mx : 0;

	}

	lum.sort( ( a, b ) => a - b );
	const n = lum.length, q = ( p ) => lum[ Math.min( n - 1, Math.floor( p * n ) ) ];
	const r2 = ( v ) => Math.round( v * 1000 ) / 1000;
	return { mean: r2( lum.reduce( ( a, b ) => a + b, 0 ) / n ), p05: r2( q( 0.05 ) ), median: r2( q( 0.5 ) ), p95: r2( q( 0.95 ) ), clippedPct: r2( clipped / n * 100 ), crushedPct: r2( crushed / n * 100 ), meanSaturation: r2( sat / n ) };

}

/* ------------------------------------------------------------------ */
/* 9. Audit: warnings for the mistakes that make scenes look fake       */
/* ------------------------------------------------------------------ */
/**
 * Returns a list of { level: 'error'|'warn'|'info', rule, message, fix }.
 * These are warnings, not a score. It cannot see texture pixels or judge taste.
 * A clean audit does not mean the frame looks real: still look at a screenshot.
 */
export function auditRealism( scene, renderer, camera ) {

	const out = [];
	const add = ( level, rule, message, fix ) => out.push( { level, rule, message, fix } );
	const lum = ( c ) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

	if ( renderer.toneMapping === THREE.NoToneMapping ) add( 'error', 'tone-mapping', 'No tone mapping: highlights clip to flat white.', 'renderer.toneMapping = THREE.AgXToneMapping (or NeutralToneMapping for products).' );
	if ( renderer.outputColorSpace !== THREE.SRGBColorSpace ) add( 'error', 'output-color-space', 'Output colour space is not sRGB.', 'renderer.outputColorSpace = THREE.SRGBColorSpace.' );
	if ( renderer.getPixelRatio() > 2 ) add( 'warn', 'pixel-ratio', 'Pixel ratio above 2 costs a lot and is not visible.', 'renderer.setPixelRatio( Math.min( devicePixelRatio, 2 ) ).' );
	if ( ! scene.environment ) add( 'error', 'no-environment', 'No scene.environment: metals render dark and nothing has real reflections or sky fill.', 'Use envFromHDR(), envFromSky() or envStudio().' );

	const lights = { dir: [], amb: [], hemi: [], other: [] };
	const meshes = [];
	let flatMats = 0, sharpBoxes = 0, sameRough = new Map(), casting = 0, receiving = 0, midMetal = 0, tris = 0;
	const seenMat = new Set();
	scene.traverse( ( n ) => {

		if ( n.isDirectionalLight ) lights.dir.push( n );
		else if ( n.isAmbientLight ) lights.amb.push( n );
		else if ( n.isHemisphereLight ) lights.hemi.push( n );
		else if ( n.isLight ) lights.other.push( n );
		if ( ! n.isMesh || ! n.visible || n.parent?.name === 'ContactShadows' || n.material?.isShaderMaterial ) return;
		meshes.push( n );
		if ( n.castShadow ) casting ++;
		if ( n.receiveShadow ) receiving ++;
		const g = n.geometry;
		tris += ( g.index ? g.index.count : g.attributes.position?.count || 0 ) / 3 * ( n.isInstancedMesh ? n.count : 1 );
		if ( g.type === 'BoxGeometry' ) sharpBoxes ++;
		for ( const m of [].concat( n.material ) ) {

			if ( ! m || seenMat.has( m ) ) continue;
			seenMat.add( m );
			if ( m.isMeshBasicMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial ) flatMats ++;
			if ( m.isMeshStandardMaterial ) {

				if ( ! m.roughnessMap ) sameRough.set( m.roughness, ( sameRough.get( m.roughness ) || 0 ) + 1 );
				if ( ! m.metalnessMap && m.metalness > 0.1 && m.metalness < 0.9 ) midMetal ++;
				if ( m.metalness < 0.5 && ! m.map ) {

					const l = lum( m.color );
					if ( l < 0.02 ) add( 'warn', 'albedo-too-dark', `Material "${m.name || m.uuid.slice( 0, 6 )}" base colour is darker than charcoal (linear ${l.toFixed( 3 )}).`, 'Most non-metals sit above about 0.03 linear (sRGB 50): let shadow make things dark, not the paint. Ignore this for materials that really are this dark (charcoal, tyre rubber, dark liquids, holes).' );
					if ( l > 0.85 ) add( 'warn', 'albedo-too-bright', `Material "${m.name || m.uuid.slice( 0, 6 )}" base colour is brighter than fresh snow (linear ${l.toFixed( 3 )}).`, 'Keep non-metal base colour under about 0.8 linear (sRGB 230). White paint is about 0.75.' );

				}

				if ( m.map && m.map.colorSpace !== THREE.SRGBColorSpace ) add( 'error', 'color-map-not-srgb', `Colour map on "${m.name || m.uuid.slice( 0, 6 )}" is not tagged sRGB: it will look washed out.`, 'texture.colorSpace = THREE.SRGBColorSpace for map and emissiveMap only.' );
				for ( const k of [ 'roughnessMap', 'metalnessMap', 'normalMap', 'aoMap', 'bumpMap' ] ) if ( m[ k ] && m[ k ].colorSpace === THREE.SRGBColorSpace ) add( 'error', 'data-map-tagged-srgb', `${k} on "${m.name || m.uuid.slice( 0, 6 )}" is tagged sRGB: shading will be wrong.`, 'Data maps must keep the default NoColorSpace.' );

			}

		}

	} );

	if ( flatMats ) add( 'error', 'non-pbr-material', `${flatMats} material(s) are Basic, Lambert or Phong: they ignore environment light and roughness.`, 'Use MeshStandardMaterial, or MeshPhysicalMaterial for clearcoat, glass, fabric.' );
	if ( sharpBoxes ) add( 'warn', 'razor-edges', `${sharpBoxes} mesh(es) use BoxGeometry with mathematically sharp edges, so no edge catches a highlight.`, 'Use RoundedBoxGeometry (three/addons/geometries/RoundedBoxGeometry.js) with a radius sized to how the thing is made (see references/materials.md section 9), or bevel in the modelling tool. Ignore for meshes the camera never sees.' );
	if ( midMetal ) add( 'warn', 'metalness-in-between', `${midMetal} material(s) have metalness between 0.1 and 0.9 with no map.`, 'A surface is metal (1) or not (0). Painted, rusty or dirty metal is 0.' );
	const flatRough = [ ...sameRough.values() ].reduce( ( a, b ) => a + b, 0 );
	if ( flatRough >= 2 ) add( 'warn', 'uniform-roughness', `${flatRough} material(s) have a single roughness value and no roughnessMap: surfaces look like fresh plastic.`, 'Add a roughnessMap (makeSurfaceMaps or a scanned set). Variation in roughness is the main cue for a used, real surface.' );
	if ( scene.environment && ( lights.amb.length || lights.hemi.length ) ) add( 'warn', 'double-fill', 'AmbientLight or HemisphereLight used together with an environment map: shadows fill in and form goes flat.', 'Remove the ambient or hemisphere light. The environment is the fill. (r188: these lights now add specular too.)' );
	const shadowSuns = lights.dir.filter( ( l ) => l.castShadow );
	if ( lights.dir.length > 1 ) add( 'warn', 'many-suns', `${lights.dir.length} directional lights: outdoors there is one sun.`, 'Keep one key light. Use the environment or a large soft RectAreaLight for fill.' );
	if ( renderer.shadowMap.enabled === false || ( lights.dir.length && ! shadowSuns.length ) ) add( 'error', 'no-shadows', 'Shadows are off: objects cannot look grounded.', 'renderer.shadowMap.enabled = true, light.castShadow = true, and castShadow / receiveShadow on meshes.' );
	else if ( meshes.length && ( casting === 0 || receiving === 0 ) ) add( 'error', 'meshes-not-shadowing', 'No mesh casts or no mesh receives shadows.', 'Set castShadow and receiveShadow on meshes (traverse the loaded model).' );
	for ( const l of shadowSuns ) {

		const c = l.shadow.camera, texel = ( c.right - c.left ) / l.shadow.mapSize.x;
		if ( texel > 0.03 ) add( 'warn', 'shadow-too-coarse', `Sun shadow covers ${( c.right - c.left ).toFixed( 0 )} m with ${l.shadow.mapSize.x} px: one texel is ${( texel * 100 ).toFixed( 1 )} cm, so shadows look blocky or blurry.`, 'Shrink the shadow camera to the area the camera sees, raise mapSize, or use cascades (CSM / SunLight in r188).' );

	}

	if ( ! scene.getObjectByName( 'ContactShadows' ) && ! scene.userData.hasAO ) add( 'info', 'no-contact-occlusion', 'No contact shadows or ambient occlusion found: objects may look as if they float.', 'createContactShadows(), screen-space AO (WebGPU kit), or baked AO maps. Set scene.userData.hasAO = true if AO is baked.' );

	if ( camera?.isPerspectiveCamera ) {

		if ( camera.fov > 60 ) add( 'warn', 'wide-lens', `Camera fov is ${camera.fov.toFixed( 0 )} degrees (about a ${( 12 / Math.tan( THREE.MathUtils.degToRad( camera.fov / 2 ) ) ).toFixed( 0 )} mm lens): wide-angle distortion reads as a game or CG camera.`, 'camera.fov = focalLengthToFov( 35 ) for scenes, 50 to 85 for products, 18 to 28 for interiors with a level camera.' );
		if ( camera.far / camera.near > 1e5 ) add( 'warn', 'depth-precision', 'camera.far / camera.near is very large: expect flickering (z-fighting) on close surfaces.', 'Raise near or lower far. Aim for a ratio under 50,000.' );

	}

	if ( scene.fog && scene.background?.isColor && scene.fog.color.getHex() !== scene.background.getHex() ) add( 'warn', 'fog-colour-mismatch', 'Fog colour differs from background colour: the horizon will show a hard edge.', 'Match fog colour to the horizon colour of the sky.' );

	if ( meshes.length ) {

		const size = new THREE.Box3().setFromObject( scene.children.find( ( c ) => c.isMesh || c.isGroup ) || scene ).getSize( new THREE.Vector3() );
		const max = Math.max( size.x, size.y, size.z );
		if ( max < 0.05 || max > 20000 ) add( 'warn', 'scale-units', `Scene content measures about ${max.toPrecision( 2 )} units. Lighting, fog, shadow bias and depth of field assume 1 unit = 1 metre.`, 'Rescale the model so a door is about 2 m tall.' );

	}

	const info = renderer.info;
	add( 'info', 'budget', `Last frame: ${info.render.calls} draw calls, ${Math.round( info.render.triangles / 1000 )}k triangles drawn (${Math.round( tris / 1000 )}k in scene), ${info.memory.textures} textures, ${info.memory.geometries} geometries.`, 'Compare with TIERS[tier]. With a composer this shows only the last pass: set renderer.info.autoReset = false and call renderer.info.reset() once per frame for totals. Draw calls matter more than triangles: use InstancedMesh or BatchedMesh for repeats.' );
	return out;

}

/* ------------------------------------------------------------------ */
/* 10. App hygiene                                                      */
/* ------------------------------------------------------------------ */
/** Free GPU memory when a route or component unmounts. three.js never frees it for you. */
export function disposeScene( scene, renderer ) {

	scene.traverse( ( n ) => {

		n.geometry?.dispose?.();
		for ( const m of [].concat( n.material || [] ) ) {

			for ( const k in m ) if ( m[ k ]?.isTexture ) m[ k ].dispose();
			m.dispose?.();

		}

	} );
	scene.environment?.dispose?.();
	renderer?.setAnimationLoop( null );
	renderer?.dispose();

}

/** Render only when something changed, and stop when hidden. Returns invalidate(). */
export function renderOnDemand( renderer, renderFn ) {

	let dirty = true, visible = true;
	const io = new IntersectionObserver( ( [ e ] ) => {

		visible = e.isIntersecting;
		dirty = true;

	} );
	io.observe( renderer.domElement );
	document.addEventListener( 'visibilitychange', () => ( dirty = true ) );
	renderer.setAnimationLoop( () => {

		if ( ! dirty || ! visible || document.hidden ) return;
		dirty = false;
		renderFn();

	} );
	return () => ( dirty = true );

}
