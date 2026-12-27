/**
 * realism-assets.js  (part of the makelifelike skill)
 *
 * Load real CC0 assets (see scripts/fetch_assets.py) with a procedural fallback, so a missing file
 * never leaves a black or broken scene. Tested with three r188 (WebGLRenderer).
 * Failures are reported with console.warn and `fallback: true` in the result. Check it.
 */
import * as THREE from 'three';
import { makeSurfaceMaps } from './realism-kit.js';

const DEG = Math.PI / 180;

/* ------------------------------------------------------------------ */
/* HDRI                                                                 */
/* ------------------------------------------------------------------ */

// Read an equirect DataTexture as linear float RGBA with row 0 = TOP of the sky.
function readEquirect( tex ) {

	const { data, width: w, height: h } = tex.image;
	const stride = Math.round( data.length / ( w * h ) );
	const half = tex.type === THREE.HalfFloatType;
	const out = new Float32Array( w * h * 4 );
	for ( let y = 0; y < h; y ++ ) {

		const row = tex.flipY ? y : h - 1 - y; // HDRLoader stores top-down (flipY), EXRLoader bottom-up
		for ( let x = 0; x < w; x ++ ) {

			const i = ( row * w + x ) * stride, o = ( y * w + x ) * 4;
			for ( let c = 0; c < 3; c ++ ) {

				const v = data[ i + Math.min( c, stride - 1 ) ];
				out[ o + c ] = half ? THREE.DataUtils.fromHalfFloat( v ) : v;

			}

			out[ o + 3 ] = 1;

		}

	}

	return { px: out, w, h };

}

// Same mapping as three's equirectUv(): u = atan(z, x) / 2pi + 0.5, v = asin(y) / pi + 0.5 (v = 1 is the top row).
function pixelDirection( x, y, w, h, target ) {

	const phi = ( ( x + 0.5 ) / w - 0.5 ) * 2 * Math.PI;
	const lat = ( 0.5 - ( y + 0.5 ) / h ) * Math.PI;
	return target.set( Math.cos( lat ) * Math.cos( phi ), Math.sin( lat ), Math.cos( lat ) * Math.sin( phi ) );

}

const lum = ( p, i ) => 0.2126 * p[ i ] + 0.7152 * p[ i + 1 ] + 0.0722 * p[ i + 2 ];

/**
 * Find the sun in the upper part of an equirect image and measure the light in it.
 * Returns { direction, irradiance (Color), contrast, found, pixels, excess } in the image's own frame.
 */
function findSun( img, radiusDeg = 4 ) {

	const { px, w, h } = img;
	// Brightest 3x3 neighbourhood (a single firefly pixel should not win). Rows below the horizon are ignored.
	let best = 0, bx = 0, by = 0, sum = 0, n = 0;
	for ( let y = 1; y < h * 0.52; y ++ ) for ( let x = 0; x < w; x ++ ) {

		let s = 0;
		for ( let dy = - 1; dy <= 1; dy ++ ) for ( let dx = - 1; dx <= 1; dx ++ ) s += lum( px, ( ( y + dy ) * w + ( x + dx + w ) % w ) * 4 );
		sum += lum( px, ( y * w + x ) * 4 );
		n ++;
		if ( s / 9 > best ) {

			best = s / 9;
			bx = x;
			by = y;

		}

	}

	const contrast = best / Math.max( sum / n, 1e-6 );
	const peak = pixelDirection( bx, by, w, h, new THREE.Vector3() );
	const cosR = Math.cos( radiusDeg * DEG ), cosRing = Math.cos( radiusDeg * 2 * DEG );
	const dir = new THREE.Vector3(), d = new THREE.Vector3(), inside = [], ring = [ 0, 0, 0, 0 ];
	const span = Math.ceil( radiusDeg * 2 / 180 * h ) + 1;
	for ( let y = Math.max( 0, by - span ); y <= Math.min( h - 1, by + span ); y ++ ) for ( let x = 0; x < w; x ++ ) {

		const c = pixelDirection( x, y, w, h, d ).dot( peak ), i = ( y * w + x ) * 4;
		if ( c >= cosR ) inside.push( [ i, x, y ] );
		else if ( c >= cosRing ) {

			ring[ 0 ] += px[ i ];
			ring[ 1 ] += px[ i + 1 ];
			ring[ 2 ] += px[ i + 2 ];
			ring[ 3 ] ++;

		}

	}

	// Light above the surrounding sky = the sun. irradiance = sum of radiance * solid angle.
	const bg = [ 0, 1, 2 ].map( ( c ) => ring[ c ] / Math.max( ring[ 3 ], 1 ) );
	const irradiance = new THREE.Color( 0, 0, 0 ), excess = [];
	for ( const [ i, x, y ] of inside ) {

		const e = [ 0, 1, 2 ].map( ( c ) => Math.max( 0, px[ i + c ] - bg[ c ] * 1.5 ) );
		const l = 0.2126 * e[ 0 ] + 0.7152 * e[ 1 ] + 0.0722 * e[ 2 ];
		if ( l <= 0 ) continue;
		const lat = ( 0.5 - ( y + 0.5 ) / h ) * Math.PI;
		const omega = ( 2 * Math.PI / w ) * ( Math.PI / h ) * Math.cos( lat );
		irradiance.r += e[ 0 ] * omega;
		irradiance.g += e[ 1 ] * omega;
		irradiance.b += e[ 2 ] * omega;
		dir.addScaledVector( pixelDirection( x, y, w, h, d ), l * l * omega ); // squared: follow the disc, not the glow
		excess.push( [ i, e ] );

	}

	const found = contrast > 8 && dir.lengthSq() > 0;
	return { direction: found ? dir.normalize() : peak, irradiance, contrast, found, excess };

}

// Clear blue sky with a sun, as the fallback. Linear radiance.
function proceduralSky( elevationDeg, azimuthDeg ) {

	const w = 512, h = 256, data = new Float32Array( w * h * 4 ), d = new THREE.Vector3();
	const sun = new THREE.Vector3().setFromSphericalCoords( 1, ( 90 - elevationDeg ) * DEG, azimuthDeg * DEG );
	const disc = 1.5 * DEG, discE = 3, discL = discE / ( 2 * Math.PI * ( 1 - Math.cos( disc ) ) );
	for ( let y = 0; y < h; y ++ ) for ( let x = 0; x < w; x ++ ) {

		pixelDirection( x, y, w, h, d );
		const t = Math.pow( Math.max( d.y, 0 ), 0.5 ), i = ( y * w + x ) * 4;
		let c = d.y >= 0 ? [ 0.75 - 0.6 * t, 0.82 - 0.5 * t, 0.9 - 0.15 * t ] : [ 0.18, 0.16, 0.13 ];
		if ( d.angleTo( sun ) < disc ) c = c.map( ( v ) => v + discL );
		data.set( [ c[ 0 ], c[ 1 ], c[ 2 ], 1 ], i );

	}

	const tex = new THREE.DataTexture( data, w, h, THREE.RGBAFormat, THREE.FloatType );
	tex.flipY = true;
	tex.magFilter = tex.minFilter = THREE.LinearFilter;
	tex.needsUpdate = true;
	return tex;

}

/**
 * HDRI as environment AND background, plus a DirectionalLight that matches the sun in the image.
 * By default the sun is painted out of the lighting copy, so it is not counted twice (the visible sky keeps it).
 * If the image has no clear sun (overcast, studio), sun is null and the HDRI alone lights the scene.
 *
 * @param {object} [o]
 * @param {number} [o.rotationY=0]       Turn sky and sun together (radians).
 * @param {number} [o.intensity=1]       Scales environment, background and sun together.
 * @param {boolean} [o.background=true]
 * @param {boolean} [o.sun=true]         false: environment only.
 * @param {number} [o.maxSunIntensity=20]
 * @param {number} [o.shadowRadius=10]   Metres around o.target that receive shadows. Keep it small.
 * @param {THREE.Vector3} [o.target]
 * @param {number} [o.shadowMapSize=2048]
 * @param {number} [o.fallbackElevation=35]
 * @param {number} [o.fallbackAzimuth=135]
 * @returns {Promise<{texture, environment, sun, sunDirection, contrast, fallback, error}>}
 *          Set renderer.shadowMap.enabled = true yourself, and pick the exposure.
 */
export async function loadHDRI( scene, url, o = {} ) {

	let tex = null, error = null;
	try {

		const exr = /\.exr(\?|#|$)/i.test( url );
		const Loader = o.Loader || ( exr
			? ( await import( 'three/addons/loaders/EXRLoader.js' ) ).EXRLoader
			: ( await import( 'three/addons/loaders/HDRLoader.js' ) ).HDRLoader );
		tex = await new Loader().loadAsync( url );

	} catch ( e ) {

		error = e;
		console.warn( 'loadHDRI: using procedural sky, could not load ' + url + ': ' + e.message );
		tex = proceduralSky( o.fallbackElevation ?? 35, o.fallbackAzimuth ?? 135 );

	}

	tex.mapping = THREE.EquirectangularReflectionMapping;
	const img = readEquirect( tex );
	const s = o.sun === false ? null : findSun( img );
	const k = o.intensity ?? 1;
	const rot = o.rotationY ?? 0;

	let environment = tex, sun = null, direction = null;
	if ( s && s.found ) {

		// A rotation of the environment by +rot around Y turns what is seen the same way.
		direction = s.direction.clone().applyAxisAngle( new THREE.Vector3( 0, 1, 0 ), rot );
		const E = s.irradiance, peak = Math.max( E.r, E.g, E.b ), max = o.maxSunIntensity ?? 20;
		const power = Math.min( peak, max );
		if ( peak > 0.05 ) {

			const color = E.clone().multiplyScalar( 1 / peak );
			sun = new THREE.DirectionalLight( color, power * k );
			sun.name = 'HDRI sun';
			const target = o.target || new THREE.Vector3(), r = o.shadowRadius ?? 10;
			sun.position.copy( target ).addScaledVector( direction, r * 2 );
			sun.target.position.copy( target );
			sun.castShadow = true;
			const size = o.shadowMapSize ?? 2048, cam = sun.shadow.camera;
			cam.left = cam.bottom = - r;
			cam.right = cam.top = r;
			cam.near = 0.1;
			cam.far = r * 4;
			cam.updateProjectionMatrix();
			sun.shadow.mapSize.set( size, size );
			sun.shadow.bias = - 0.0001;
			sun.shadow.normalBias = 2 * r / size * 1.5;
			sun.shadow.radius = 2.5;
			scene.add( sun, sun.target );

			// Lighting copy without the sun (only the share the DirectionalLight carries).
			const data = img.px.slice(), share = power / peak;
			for ( const [ i, e ] of s.excess ) for ( let c = 0; c < 3; c ++ ) data[ i + c ] -= e[ c ] * share;
			environment = new THREE.DataTexture( data, img.w, img.h, THREE.RGBAFormat, THREE.FloatType );
			environment.flipY = true;
			environment.magFilter = environment.minFilter = THREE.LinearFilter;
			environment.mapping = THREE.EquirectangularReflectionMapping;
			environment.needsUpdate = true;

		}

	}

	scene.environment = environment;
	scene.environmentIntensity = k;
	scene.environmentRotation.set( 0, rot, 0 );
	if ( o.background !== false ) {

		scene.background = tex;
		scene.backgroundIntensity = k;
		scene.backgroundRotation.set( 0, rot, 0 );

	}

	return { texture: tex, environment, sun, sunDirection: direction, contrast: s ? s.contrast : 0, fallback: !! error, error };

}

/* ------------------------------------------------------------------ */
/* PBR texture sets                                                     */
/* ------------------------------------------------------------------ */

// Average world metres covered by one U unit and one V unit of a mesh's UVs. spread > 0 means faces disagree.
function metresPerUV( mesh ) {

	const g = mesh.geometry, pos = g.attributes.position, uv = g.attributes.uv, idx = g.index;
	if ( ! uv ) return null;
	mesh.updateWorldMatrix( true, false );
	const P = [ new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3() ], T = [ new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2() ];
	const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), du = new THREE.Vector3(), dv = new THREE.Vector3(), tris = [];
	const n = idx ? idx.count : pos.count;
	for ( let t = 0; t + 2 < n; t += 3 ) {

		for ( let k = 0; k < 3; k ++ ) {

			const i = idx ? idx.getX( t + k ) : t + k;
			P[ k ].fromBufferAttribute( pos, i ).applyMatrix4( mesh.matrixWorld );
			T[ k ].fromBufferAttribute( uv, i );

		}

		e1.subVectors( P[ 1 ], P[ 0 ] );
		e2.subVectors( P[ 2 ], P[ 0 ] );
		const a = T[ 1 ].x - T[ 0 ].x, b = T[ 1 ].y - T[ 0 ].y, c = T[ 2 ].x - T[ 0 ].x, d = T[ 2 ].y - T[ 0 ].y, det = a * d - b * c;
		if ( Math.abs( det ) < 1e-10 ) continue;
		du.copy( e1 ).multiplyScalar( d ).addScaledVector( e2, - b ).divideScalar( det );
		dv.copy( e2 ).multiplyScalar( a ).addScaledVector( e1, - c ).divideScalar( det );
		tris.push( [ du.length(), dv.length(), e1.cross( e2 ).length() ] );

	}

	const area = tris.reduce( ( s, t ) => s + t[ 2 ], 0 );
	if ( ! area ) return null;
	const u = tris.reduce( ( s, t ) => s + t[ 0 ] * t[ 2 ], 0 ) / area, v = tris.reduce( ( s, t ) => s + t[ 1 ] * t[ 2 ], 0 ) / area;
	const spread = tris.reduce( ( s, t ) => s + ( Math.abs( t[ 0 ] - u ) / u + Math.abs( t[ 1 ] - v ) / v ) * t[ 2 ], 0 ) / area / 2;
	return { u, v, spread };

}

// Replace UVs by a box projection in world metres (flat-faced things: walls, floors, crates).
function boxUVs( mesh ) {

	mesh.updateWorldMatrix( true, false );
	const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
	const pos = g.attributes.position, uv = new Float32Array( pos.count * 2 );
	const p = [ new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3() ], n = new THREE.Vector3(), e = new THREE.Vector3();
	for ( let t = 0; t + 2 < pos.count; t += 3 ) {

		p.forEach( ( v, k ) => v.fromBufferAttribute( pos, t + k ).applyMatrix4( mesh.matrixWorld ) );
		n.subVectors( p[ 1 ], p[ 0 ] ).cross( e.subVectors( p[ 2 ], p[ 0 ] ) );
		const ax = Math.abs( n.x ), ay = Math.abs( n.y ), az = Math.abs( n.z );
		p.forEach( ( v, k ) => uv.set( ax >= ay && ax >= az ? [ - v.z * Math.sign( n.x ), v.y ]
			: ay >= az ? [ v.x, - v.z * Math.sign( n.y ) ] : [ v.x * Math.sign( n.z ), v.y ], ( t + k ) * 2 ) );

	}

	g.setAttribute( 'uv', new THREE.BufferAttribute( uv, 2 ) );
	mesh.geometry = g;

}

/**
 * Put a CC0 texture set on a MeshStandardMaterial or MeshPhysicalMaterial at its real size.
 *
 * @param {THREE.Material} material
 * @param {object} files  URLs: { color, normal | normalDX, roughness, ao, metalness, arm, displacement }.
 *                        The "files" object of a manifest.json entry works with o.baseUrl.
 * @param {object} [o]
 * @param {number|number[]} [o.metresPerTile=1]  Real size of one texture tile (manifest dimensions_m).
 * @param {THREE.Mesh} [o.mesh]   Measures the mesh's UVs and sets the repeat so a tile has that size.
 *                                Without it, the UVs are assumed to be in metres already.
 * @param {boolean} [o.boxUV]     Give o.mesh new box-projected UVs. Use for boxes, whose faces differ in size.
 * @param {string} [o.baseUrl='']
 * @param {number} [o.anisotropy=8]
 * @param {boolean} [o.displacement=false]
 * @param {object} [o.fallback]   Options for makeSurfaceMaps() if the colour map cannot be loaded.
 * @returns {Promise<{material, repeat, loaded, missing, fallback}>}
 */
export async function applyPBRSet( material, files = {}, o = {} ) {

	const size = [].concat( o.metresPerTile ?? 1 );
	const tileU = size[ 0 ], tileV = size[ 1 ] ?? size[ 0 ];
	let su = 1, sv = 1;
	if ( o.mesh && o.boxUV ) boxUVs( o.mesh );
	else if ( o.mesh ) {

		const m = metresPerUV( o.mesh );
		if ( m ) {

			su = m.u;
			sv = m.v;
			if ( m.spread > 0.25 ) console.warn( 'applyPBRSet: the faces of this mesh have different UV scales. Pass boxUV: true.' );

		}

	}

	const repeat = new THREE.Vector2( su / tileU, sv / tileV );
	const loader = new THREE.TextureLoader(), loaded = [], missing = [], maps = {};
	await Promise.all( Object.entries( files ).map( async ( [ role, url ] ) => {

		if ( ! [ 'color', 'normal', 'normalDX', 'roughness', 'ao', 'metalness', 'arm', 'displacement' ].includes( role ) ) return;
		if ( role === 'displacement' && ! o.displacement ) return;
		try {

			maps[ role ] = await loader.loadAsync( ( o.baseUrl || '' ) + url );
			loaded.push( role );

		} catch ( e ) {

			missing.push( role );
			console.warn( 'applyPBRSet: could not load ' + role + ' from ' + url );

		}

	} ) );

	const fallback = ! maps.color;
	let set;
	if ( fallback ) {

		console.warn( 'applyPBRSet: no colour map, using procedural surface' );
		const p = makeSurfaceMaps( o.fallback || {} );
		set = { map: p.map, roughnessMap: p.roughnessMap, bumpMap: p.bumpMap, normalMap: null, aoMap: null, metalnessMap: null };

	} else {

		set = {
			map: maps.color,
			normalMap: maps.normal || maps.normalDX || null,
			roughnessMap: maps.roughness || maps.arm || null,
			aoMap: maps.ao || maps.arm || null,
			metalnessMap: maps.metalness || maps.arm || null,
			bumpMap: null
		};
		if ( maps.displacement ) set.displacementMap = maps.displacement;

	}

	for ( const [ slot, t ] of Object.entries( set ) ) {

		if ( t ) {

			// Colour is sRGB. Everything else is data.
			t.colorSpace = slot === 'map' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
			t.wrapS = t.wrapT = THREE.RepeatWrapping;
			t.repeat.copy( repeat );
			t.anisotropy = o.anisotropy ?? 8;
			t.needsUpdate = true;

		}

		material[ slot ] = t;

	}

	material.color.set( 0xffffff );
	material.roughness = set.roughnessMap ? 1 : 0.7;
	material.metalness = set.metalnessMap ? 1 : 0;
	if ( set.normalMap ) material.normalScale.set( 1, maps.normal ? 1 : - 1 ); // DirectX normals have green flipped
	if ( fallback ) material.bumpScale = 0.6;
	material.needsUpdate = true;
	return { material, repeat, loaded, missing, fallback };

}

/* ------------------------------------------------------------------ */
/* Models                                                               */
/* ------------------------------------------------------------------ */

/**
 * Load a glTF/GLB, scale it to a real height, stand it on y = 0 centred on x and z, and enable shadows.
 * Returns a Group to position; do not move its children. On failure it holds a plain grey block of that height.
 *
 * @param {string} url
 * @param {object} [o]
 * @param {number} [o.heightMetres]  Real height. Omitted: keep the file's size (glTF units are metres).
 * @param {object} [o.loader]        A configured GLTFLoader (for Draco, Meshopt or KTX2 files).
 * @returns {Promise<{object, size, scale, animations, fallback, error}>}
 */
export async function loadModel( url, o = {} ) {

	let model, animations = [], error = null;
	try {

		const loader = o.loader || new ( await import( 'three/addons/loaders/GLTFLoader.js' ) ).GLTFLoader();
		const gltf = await loader.loadAsync( url );
		model = gltf.scene;
		animations = gltf.animations;

	} catch ( e ) {

		error = e;
		console.warn( 'loadModel: using a placeholder, could not load ' + url + ': ' + e.message );
		const h = o.heightMetres ?? 1;
		model = new THREE.Mesh( new THREE.BoxGeometry( h * 0.5, h, h * 0.5 ), new THREE.MeshStandardMaterial( { color: 0x808080, roughness: 0.7 } ) );

	}

	model.updateMatrixWorld( true );
	const box = new THREE.Box3().setFromObject( model, true );
	const native = box.getSize( new THREE.Vector3() );
	const scale = o.heightMetres && native.y > 0 ? o.heightMetres / native.y : 1;
	const centre = box.getCenter( new THREE.Vector3() );
	const inner = new THREE.Group(), object = new THREE.Group();
	inner.add( model );
	inner.scale.setScalar( scale );
	inner.position.set( - centre.x * scale, - box.min.y * scale, - centre.z * scale );
	object.add( inner );
	object.traverse( ( m ) => {

		if ( m.isMesh ) m.castShadow = m.receiveShadow = true;

	} );

	return { object, size: native.multiplyScalar( scale ), scale, animations, fallback: !! error, error };

}
