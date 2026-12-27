/**
 * Planar reflection is adapted from three.js Reflector/Water (MIT, Copyright three.js authors). See THIRD_PARTY_NOTICES.md.
 * Element builders that pair with realism-kit.js. Tested with three r188, WebGLRenderer only.
 *   createOcean(o)  open sea to the horizon in ONE mesh (no second far plane to poke through troughs)
 *   createGrass(o)  clumped, curved, wind-blown blades for the area near the camera
 *   createSunRig(renderer, scene, o)  movable sun: sky, environment, sun, shadows, fog and exposure together
 * Both need scene.environment (envFromSky / envFromHDR) and one sun.
 */
import * as THREE from 'three';
import { MOODS, envFromSky, addSun, addHaze } from './realism-kit.js';

const G = 9.81;
function rng( seed ) { return () => ( ( seed = ( seed * 16807 ) % 2147483647 ) / 2147483647 ); }

/**
 * @param {number} [o.height=0.6]   significant wave height, metres. Breeze 0.3 to 1, rough 2 to 4.
 * @param {number} [o.length=14]    length of the dominant wave, metres.
 * @param {number} [o.windDeg=30]   direction the waves travel, degrees from +x toward +z.
 * @param {number} [o.foam=0.25]    0 to 1. Keep 0 for calm water.
 * @param {number} [o.segments=384] angular resolution. 256 for phones.
 * @param {boolean} [o.reflect=false] planar reflection of scene objects. Call mesh.renderReflection(renderer, scene, camera)
 *                                    every frame before rendering (after update). Costs a second scene render.
 * @param {number} [o.reflectScale=0.5] reflection resolution relative to the canvas.
 * @param {number} [o.reflectDistort=0.12] how strongly the waves break up the reflection.
 * @returns mesh with .update(time, camera) and .heightAt(x, z, time) for boats and buoys.
 */
export function createOcean( o = {} ) {
	const H = o.height ?? 0.6, Lp = o.length ?? 14, wind = THREE.MathUtils.degToRad( o.windDeg ?? 30 );
	const seg = o.segments ?? 384, far = o.far ?? 6000, rand = rng( o.seed ?? 7 );
	const N = 32, waves = [];
	let sum = 0;
	for ( let i = 0; i < N; i ++ ) {
		const L = Lp * 1.8 * Math.pow( 0.88, i ) * ( 0.9 + 0.2 * rand() );
		const x = L / Lp;
		const a = x * Math.exp( - 0.6 * Math.pow( Math.max( 0, x - 1 ) * 2, 2 ) ) * Math.pow( x, 0.15 ); // peak at Lp
		const spread = ( rand() - 0.5 ) * ( i < 8 ? 1.0 : 2.4 );
		waves.push( { L, a, dx: Math.cos( wind + spread ), dz: Math.sin( wind + spread ), k: 2 * Math.PI / L, ph: rand() * 6.283 } );
		sum += a * a;
	}
	// significant height = 4 x standard deviation of the surface
	const s = H / ( 4 * Math.sqrt( sum / 2 ) );
	for ( const w of waves ) { w.a *= s; w.w = Math.sqrt( G * w.k ); w.q = Math.min( 1, 0.8 / ( w.k * w.a * 8 ) ) * w.a; }

	// polar grid: dense at the centre, stretched to the horizon
	const rings = Math.round( seg * 0.9 ), r0 = 0.6, pos = [ 0, 0, 0 ], idx = [];
	const grow = Math.pow( far / r0, 1 / ( rings - 1 ) );
	for ( let i = 0; i < rings; i ++ ) {
		const r = r0 * Math.pow( grow, i );
		for ( let j = 0; j < seg; j ++ ) { const t = j / seg * Math.PI * 2; pos.push( Math.cos( t ) * r, 0, Math.sin( t ) * r ); }
	}
	for ( let j = 0; j < seg; j ++ ) idx.push( 0, 1 + ( j + 1 ) % seg, 1 + j );
	for ( let i = 0; i < rings - 1; i ++ ) for ( let j = 0; j < seg; j ++ ) {
		const a = 1 + i * seg + j, b = 1 + i * seg + ( j + 1 ) % seg, c = a + seg, d = b + seg;
		idx.push( a, b, c, b, d, c );
	}
	const geo = new THREE.BufferGeometry();
	geo.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) );
	geo.setAttribute( 'normal', new THREE.Float32BufferAttribute( pos.map( ( _, i ) => i % 3 === 1 ? 1 : 0 ), 3 ) );
	geo.setIndex( idx );

	const uniforms = {
		uTime: { value: 0 },
		uWaveA: { value: waves.map( w => new THREE.Vector4( w.dx, w.dz, w.k, w.w ) ) },
		uWaveB: { value: waves.map( w => new THREE.Vector3( w.a, w.q, w.ph ) ) },
		uFoam: { value: o.foam ?? 0.25 }, uHeight: { value: H },
		uCell: { value: 2 * Math.PI / seg }
	};
	const reflect = o.reflect === true;
	if ( reflect ) Object.assign( uniforms, {
		uReflMap: { value: null }, uReflMatrix: { value: new THREE.Matrix4() },
		uReflLevel: { value: 0 }, uReflDistort: { value: o.reflectDistort ?? 0.12 }
	} );
	const mat = new THREE.MeshPhysicalMaterial( {
		color: o.color ?? 0x06222b, // light coming back out of the water, dark on purpose
		roughness: o.roughness ?? 0.08, metalness: 0, ior: 1.333
	} );
	mat.onBeforeCompile = ( sh ) => {
		Object.assign( sh.uniforms, uniforms );
		const common = `
uniform float uTime, uFoam, uHeight, uCell;
uniform vec4 uWaveA[${N}]; uniform vec3 uWaveB[${N}];
varying vec2 vP0; varying vec3 vWp;`;
		sh.vertexShader = sh.vertexShader
			.replace( '#include <common>', '#include <common>' + common )
			.replace( '#include <begin_vertex>', `
vec3 base = ( modelMatrix * vec4( position, 1.0 ) ).xyz;
float spacing = max( length( position.xz ) * uCell, 0.05 );
vec3 d = vec3( 0.0 );
for ( int i = 0; i < ${N}; i ++ ) {
	vec4 A = uWaveA[ i ]; vec3 B = uWaveB[ i ];
	float keep = smoothstep( 3.0, 6.0, 6.2831853 / A.z / spacing ); // drop waves the grid cannot draw
	float th = A.z * dot( A.xy, base.xz ) - A.w * uTime + B.z;
	d += keep * vec3( A.x * B.y * cos( th ), B.x * sin( th ), A.y * B.y * cos( th ) );
}
vP0 = base.xz;
vec3 transformed = position + d;
vWp = base + d;` );
		sh.fragmentShader = sh.fragmentShader
			.replace( '#include <common>', '#include <common>' + common + `
float wHash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float wNoise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( wHash( i ), wHash( i + vec2( 1, 0 ) ), f.x ), mix( wHash( i + vec2( 0, 1 ) ), wHash( i + 1.0 ), f.x ), f.y ); }
vec3 wN; float wCrest; float wLost;
void waveSurface() {
	float px = max( length( fwidth( vP0 ) ), 0.001 ); // metres per pixel
	vec2 slope = vec2( 0.0 ); float squash = 0.0; wLost = 0.0;
	for ( int i = 0; i < ${N}; i ++ ) {
		vec4 A = uWaveA[ i ]; vec3 B = uWaveB[ i ];
		float keep = smoothstep( 1.5, 5.0, 6.2831853 / A.z / px );
		float th = A.z * dot( A.xy, vP0 ) - A.w * uTime + B.z;
		slope += keep * A.xy * A.z * B.x * cos( th );
		squash += keep * A.z * B.y * sin( th );
		wLost += ( 1.0 - keep ) * A.z * B.x;
	}
	// capillary ripples from drifting noise, faded before they alias
	for ( int i = 0; i < 2; i ++ ) {
		float f = i == 0 ? 1.7 : 5.3; float keep = 1.0 - smoothstep( 0.15, 0.6, px * f );
		vec2 q = vP0 * f + uTime * vec2( 0.9, 0.55 ) * ( i == 0 ? 1.0 : - 1.4 );
		float e = 0.15, n = wNoise( q );
		slope += keep * 0.09 * vec2( wNoise( q + vec2( e, 0 ) ) - n, wNoise( q + vec2( 0, e ) ) - n ) / e;
	}
	wCrest = squash;
	wN = normalize( vec3( - slope.x, 1.0, - slope.y ) );
}` )
			.replace( '#include <color_fragment>', `#include <color_fragment>
waveSurface();
float patchy = wNoise( vP0 * 1.3 ) * 0.6 + wNoise( vP0 * 4.7 ) * 0.4;
float foam = uFoam * smoothstep( 0.16, 0.4, wCrest ) * smoothstep( 0.4, 0.7, patchy ) * smoothstep( 0.0, 0.35, vWp.y / uHeight );
diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.75 ), foam );` )
			.replace( '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = clamp( roughnessFactor + wLost * 0.35 + foam * 0.7, 0.05, 0.5 ); // far waves become roughness` )
			.replace( '#include <normal_fragment_maps>', `normal = normalize( ( viewMatrix * vec4( wN, 0.0 ) ).xyz );` );
		if ( reflect ) sh.fragmentShader = sh.fragmentShader
			.replace( '#include <common>', '#include <common>\nuniform sampler2D uReflMap; uniform mat4 uReflMatrix; uniform float uReflLevel, uReflDistort;' )
			// swap the environment radiance for the mirrored objects; the material's own Fresnel then weights both
			.replace( '#include <lights_fragment_maps>', `#include <lights_fragment_maps>
{
	vec4 rp = uReflMatrix * vec4( vWp.x, uReflLevel, vWp.z, 1.0 );
	vec2 ruv = rp.xy / rp.w + ( mat3( viewMatrix ) * ( wN - vec3( 0.0, 1.0, 0.0 ) ) ).xy * uReflDistort;
	float smear = roughnessFactor * 0.12; // rough water stretches reflections vertically
	vec4 r = vec4( 0.0 );
	for ( int i = - 3; i <= 3; i ++ ) r += texture2D( uReflMap, ruv + vec2( 0.0, float( i ) / 3.0 * smear ) ) * ( 4.0 - abs( float( i ) ) ) / 16.0;
	radiance = radiance * ( 1.0 - r.a ) + r.rgb;
}` );
	};
	if ( reflect ) mat.customProgramCacheKey = () => 'ocean-reflect';

	const mesh = new THREE.Mesh( geo, mat );
	mesh.name = 'Ocean';
	mesh.frustumCulled = false;
	mesh.userData.noContactShadow = true;
	mesh.update = ( time, camera ) => {
		uniforms.uTime.value = time;
		if ( camera ) mesh.position.set( camera.position.x, mesh.position.y, camera.position.z );
	};
	if ( reflect ) {
		const rt = new THREE.WebGLRenderTarget( 1, 1, { type: THREE.HalfFloatType, samples: 4 } );
		uniforms.uReflMap.value = rt.texture;
		const mirror = new THREE.PerspectiveCamera(), size = new THREE.Vector2(), clear = new THREE.Color();
		const eye = new THREE.Vector3(), look = new THREE.Vector3(), up = new THREE.Vector3(), plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4();
		mesh.renderReflection = ( renderer, scene, camera ) => {
			const level = mesh.position.y;
			camera.updateMatrixWorld();
			eye.setFromMatrixPosition( camera.matrixWorld );
			if ( eye.y <= level ) return; // under water: keep the last image
			renderer.getDrawingBufferSize( size ).multiplyScalar( o.reflectScale ?? 0.5 ).floor();
			rt.setSize( Math.max( 1, size.x ), Math.max( 1, size.y ) );
			// camera mirrored in the water plane
			look.set( 0, 0, - 1 ).transformDirection( camera.matrixWorld ).add( eye );
			up.set( 0, 1, 0 ).transformDirection( camera.matrixWorld );
			mirror.position.set( eye.x, 2 * level - eye.y, eye.z );
			mirror.up.set( up.x, - up.y, up.z );
			mirror.lookAt( look.x, 2 * level - look.y, look.z );
			mirror.updateMatrixWorld();
			mirror.projectionMatrix.copy( camera.projectionMatrix );
			uniforms.uReflLevel.value = level;
			uniforms.uReflMatrix.value.set( 0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1 )
				.multiply( mirror.projectionMatrix ).multiply( mirror.matrixWorldInverse );
			// oblique near plane: nothing below the water gets into the mirror image
			plane.set( up.set( 0, 1, 0 ), - level + 0.01 ).applyMatrix4( mirror.matrixWorldInverse );
			clip.set( plane.normal.x, plane.normal.y, plane.normal.z, plane.constant );
			const e = mirror.projectionMatrix.elements;
			q.set( ( Math.sign( clip.x ) + e[ 8 ] ) / e[ 0 ], ( Math.sign( clip.y ) + e[ 9 ] ) / e[ 5 ], - 1, ( 1 + e[ 10 ] ) / e[ 14 ] );
			clip.multiplyScalar( 2 / clip.dot( q ) );
			e[ 2 ] = clip.x; e[ 6 ] = clip.y; e[ 10 ] = clip.z + 1; e[ 14 ] = clip.w;
			mirror.projectionMatrixInverse.copy( mirror.projectionMatrix ).invert();
			// sky and background stay out (the environment already reflects them), so alpha marks real objects
			const hidden = [];
			scene.traverse( ( n ) => {
				if ( n.visible && ( n === mesh || n.name === 'Sky' || n.name === 'SkyDome' || n.name === 'ContactShadows' || n.userData.noReflection ) ) { n.visible = false; hidden.push( n ); }
			} );
			const bg = scene.background, target = renderer.getRenderTarget(), alpha = renderer.getClearAlpha();
			renderer.getClearColor( clear );
			scene.background = null;
			renderer.setClearColor( 0x000000, 0 );
			renderer.setRenderTarget( rt );
			renderer.clear();
			renderer.render( scene, mirror );
			renderer.setRenderTarget( target );
			renderer.setClearColor( clear, alpha );
			scene.background = bg;
			for ( const n of hidden ) n.visible = true;
		};
		mesh.disposeReflection = () => rt.dispose();
	}
	mesh.heightAt = ( x, z, time ) => {
		let px = x, pz = z, y = 0;
		for ( let it = 0; it < 4; it ++ ) { // undo the sideways motion of the surface points
			let dx = 0, dz = 0; y = 0;
			for ( const w of waves ) {
				const th = w.k * ( w.dx * px + w.dz * pz ) - w.w * time + w.ph;
				dx += w.dx * w.q * Math.cos( th ); dz += w.dz * w.q * Math.cos( th ); y += w.a * Math.sin( th );
			}
			px = x - dx; pz = z - dz;
		}
		return y + mesh.position.y;
	};
	return mesh;
}

/**
 * @param {number} [o.size=16]     side of the square patch, metres
 * @param {number} [o.density=250] blades per square metre (90 for phones)
 * @param {number} [o.height=0.12] mean blade height, metres
 * @param {Function} [o.groundAt]  (x, z) => y
 */
export function createGrass( o = {} ) {
	const size = o.size ?? 16, H = o.height ?? 0.12, rand = rng( o.seed ?? 11 );
	const count = Math.round( size * size * ( o.density ?? 250 ) ), segs = 4, W = o.width ?? 0.006;
	const pos = [], idx = [];
	for ( let i = 0; i <= segs; i ++ ) {
		const t = i / segs, w = W * ( 1 - 0.85 * t ) / 2, bend = 0.35 * t * t;
		pos.push( - w, t, bend, w, t, bend );
		if ( i < segs ) { const a = i * 2; idx.push( a, a + 1, a + 2, a + 1, a + 3, a + 2 ); }
	}
	const geo = new THREE.BufferGeometry();
	geo.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) );
	geo.setIndex( idx );
	geo.computeVertexNormals();
	// normals leaning upward make a field shade like a field, not like thousands of vertical cards
	const n = geo.attributes.normal;
	for ( let i = 0; i < n.count; i ++ ) { const v = new THREE.Vector3().fromBufferAttribute( n, i ).add( new THREE.Vector3( 0, 1.5, 0 ) ).normalize(); n.setXYZ( i, v.x, v.y, v.z ); }

	const uniforms = { uTime: { value: 0 }, uWind: { value: o.wind ?? 0.25 } };
	const mat = new THREE.MeshStandardMaterial( { side: THREE.DoubleSide, roughness: 0.65 } );
	mat.onBeforeCompile = ( sh ) => {
		Object.assign( sh.uniforms, uniforms );
		sh.vertexShader = sh.vertexShader
			.replace( '#include <common>', '#include <common>\nuniform float uTime, uWind; varying float vT;' )
			.replace( '#include <begin_vertex>', `#include <begin_vertex>
vT = position.y;
vec2 root = instanceMatrix[ 3 ].xz;
float gust = sin( dot( root, vec2( 0.45, 0.3 ) ) - uTime * 1.6 ) * 0.6 + sin( dot( root, vec2( - 1.3, 2.1 ) ) - uTime * 3.7 ) * 0.4;
transformed.z += ( 0.5 + 0.5 * gust ) * uWind * position.y * position.y;` );
		sh.fragmentShader = sh.fragmentShader
			.replace( '#include <common>', '#include <common>\nvarying float vT;' )
			.replace( '#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix( 0.35, 1.25, vT ); // darker at the root' );
		// keep the upward normal on both faces
		sh.fragmentShader = sh.fragmentShader.replace( '#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal *= faceDirection;' );
	};

	const mesh = new THREE.InstancedMesh( geo, mat, count );
	mesh.name = 'Grass';
	const dummy = new THREE.Object3D(), col = new THREE.Color();
	const clumps = Array.from( { length: Math.round( size * size * 8 ) }, () => [ ( rand() - 0.5 ) * size, ( rand() - 0.5 ) * size, 0.6 + 0.8 * rand(), rand() ] );
	for ( let i = 0; i < count; i ++ ) {
		const c = clumps[ Math.floor( rand() * clumps.length ) ], a = rand() * 6.283, r = Math.pow( rand(), 0.6 ) * 0.28;
		const x = c[ 0 ] + Math.cos( a ) * r, z = c[ 1 ] + Math.sin( a ) * r;
		dummy.position.set( x, o.groundAt ? o.groundAt( x, z ) : 0, z );
		dummy.rotation.set( ( rand() - 0.5 ) * 0.5, rand() * 6.283, ( rand() - 0.5 ) * 0.5 );
		const h = H * c[ 2 ] * ( 0.6 + 0.8 * rand() );
		dummy.scale.set( 0.7 + 0.8 * rand(), h, h );
		dummy.updateMatrix();
		mesh.setMatrixAt( i, dummy.matrix );
		const dry = rand() < 0.08 + 0.12 * c[ 3 ];
		if ( dry ) col.setHSL( 0.12, 0.4, 0.30 + 0.1 * rand() );
		else col.setHSL( 0.21 + 0.05 * c[ 3 ], 0.45 + 0.15 * rand(), 0.17 + 0.08 * rand() );
		mesh.setColorAt( i, col );
	}
	mesh.receiveShadow = true;
	mesh.userData.noContactShadow = true;
	mesh.update = ( time ) => { uniforms.uTime.value = time; };
	return mesh;
}

/**
 * A sun you can move. Wraps envFromSky() + addSun() + addHaze() and frees the previous sky, environment and shadow map.
 * Options are plain values. Light settings are blended from MOODS by elevation unless o.mood pins one preset.
 * @param {string} [o.mood]            e.g. 'overcast': keep that preset and only move the sun.
 * @param {{min:number[],max:number[]}} [o.fit]  box in metres that needs sharp shadows.
 * @param {'low'|'medium'|'high'} [o.tier='medium']
 * @param {number} [o.softness]        shadow softness in texels.
 * @param {boolean} [o.fog=true]       haze matched to the horizon colour of the sky.
 * @param {number} [o.visibilityKm]    haze distance; default comes from the preset.
 * @param {number} [o.exposureBias=1]  multiplies the preset exposure.
 * @returns { setSun(elevationDeg, azimuthDeg) -> Promise, sun, env, dispose() }
 */
export function createSunRig( renderer, scene, o = {} ) {
	const anchors = [ MOODS[ 'blue-hour' ], MOODS[ 'golden-hour' ], MOODS.afternoon, MOODS[ 'noon-clear' ] ];
	const moodAt = ( el ) => {
		if ( o.mood ) return { ...MOODS[ o.mood ] };
		let i = 0;
		while ( i < anchors.length - 2 && el > anchors[ i + 1 ].elevation ) i ++;
		const a = anchors[ i ], b = anchors[ i + 1 ], t = THREE.MathUtils.clamp( ( el - a.elevation ) / ( b.elevation - a.elevation ), 0, 1 );
		const m = {};
		for ( const k in b ) if ( typeof b[ k ] === 'number' ) m[ k ] = THREE.MathUtils.lerp( a[ k ] ?? b[ k ], b[ k ], t );
		if ( el < 0 ) m.gradient = anchors[ 0 ].gradient;
		return m;
	};

	// average sky colour just above the horizon, away from the sun, in scene-linear units
	const horizonColor = ( sky, azimuthDeg ) => {
		const rt = new THREE.WebGLRenderTarget( 8, 8, { type: THREE.HalfFloatType } );
		const cam = new THREE.PerspectiveCamera( 4, 1, 1, 30000 ), buf = new Uint16Array( 8 * 8 * 4 ), sum = [ 0, 0, 0 ];
		const prev = renderer.getRenderTarget();
		renderer.setRenderTarget( rt );
		for ( const off of [ 90, 180, 270 ] ) {
			const a = THREE.MathUtils.degToRad( azimuthDeg + off );
			cam.lookAt( Math.sin( a ), 0.05, Math.cos( a ) );
			renderer.render( sky, cam );
			renderer.readRenderTargetPixels( rt, 0, 0, 8, 8, buf );
			for ( let i = 0; i < 64; i ++ ) for ( let c = 0; c < 3; c ++ ) sum[ c ] += THREE.DataUtils.fromHalfFloat( buf[ i * 4 + c ] ) / 192;
		}
		renderer.setRenderTarget( prev );
		rt.dispose();
		return new THREE.Color( sum[ 0 ], sum[ 1 ], sum[ 2 ] );
	};

	const rig = { sun: null, env: null };
	const release = ( env, sun ) => {
		if ( env ) {
			scene.remove( env.sky );
			env.sky.material.map?.dispose();
			if ( env.sky.isSky && env.sky.dispose ) env.sky.dispose(); // also frees r188's cloud noise target
			else { env.sky.geometry.dispose(); env.sky.material.dispose(); }
			env.target.dispose();
		}
		if ( sun ) { scene.remove( sun, sun.target ); sun.dispose(); }
	};
	const apply = async ( elevation, azimuth ) => {
		const m = moodAt( elevation ), oldEnv = rig.env, oldSun = rig.sun;
		const env = await envFromSky( renderer, scene, { ...m, mood: o.mood, elevation, azimuth } );
		renderer.toneMappingExposure = m.exposure * ( o.exposureBias ?? 1 );
		release( oldEnv, oldSun );
		rig.env = env;
		rig.sun = addSun( scene, {
			direction: env.direction, kelvin: m.sunKelvin, whiteBalance: m.whiteBalance,
			intensity: m.sun * THREE.MathUtils.smoothstep( elevation, - 1, 4 ), // the disc dims as it meets the horizon
			balanceWith: env, tier: o.tier, softness: o.softness,
			fit: o.fit && new THREE.Box3( new THREE.Vector3( ...o.fit.min ), new THREE.Vector3( ...o.fit.max ) )
		} );
		if ( o.fog !== false ) addHaze( scene, { visibilityKm: o.visibilityKm ?? m.visibilityKm, color: horizonColor( env.sky, azimuth ) } );
	};

	let queue = Promise.resolve();
	rig.setSun = ( elevationDeg, azimuthDeg ) => ( queue = queue.catch( () => {} ).then( () => apply( elevationDeg, azimuthDeg ) ) );
	rig.dispose = () => {
		release( rig.env, rig.sun );
		rig.env = rig.sun = null;
		scene.environment = null;
		if ( o.fog !== false ) scene.fog = null;
	};
	return rig;
}
