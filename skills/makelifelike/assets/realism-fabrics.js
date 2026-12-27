/**
 * realism-fabrics.js  (part of the makelifelike skill)
 *
 * Carpets with real pile, terry towels, curtains, cloth materials and chairs for three.js (r188).
 * Units are METRES, y up. Objects stand on y = 0 unless stated; chairs face +Z.
 * Needs realism-interiors.js beside it, and an environment map for silk, leather and metal.
 */
import * as THREE from 'three';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';
import { proceduralMaps, fabric, leather, softPlastic, wood, chrome, cushionGeometry, seamPiping, uvInMetres } from './realism-interiors.js';

const V3 = THREE.Vector3;
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const UP = new V3( 0, 1, 0 );

function rng( seed ) {

	let s = ( seed * 2654435761 ) >>> 0 || 1;
	return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };

}

function mesh( geo, mat, parent, x = 0, y = 0, z = 0 ) {

	const m = new THREE.Mesh( geo, mat );
	m.position.set( x, y, z ); m.castShadow = m.receiveShadow = true;
	if ( parent ) parent.add( m );
	return m;

}

/** Round (or flattened) bar from a to b, optionally tapered. */
function bar( a, b, r0, r1, mat, parent, seg = 16 ) {

	const A = new V3( ...a ), d = new V3( ...b ).sub( A ), len = d.length();
	const g = new THREE.CylinderGeometry( r1, r0, len, seg );
	uvInMetres( g, 6.283 * r0, len );
	const m = mesh( g, mat, parent );
	m.position.copy( A ).addScaledVector( d, 0.5 );
	m.quaternion.setFromUnitVectors( UP, d.normalize() );
	return m;

}

const tube = ( pts, r, mat, parent, closed = false ) => {

	const c = new THREE.CatmullRomCurve3( pts.map( ( p ) => new V3( ...p ) ), closed, 'centripetal' );
	return mesh( uvInMetres( new THREE.TubeGeometry( c, 80, r, 12, closed ), c.getLength(), 6.283 * r ), mat, parent );

};

const slab = ( w, h, d, radius, mat, parent, x, y, z ) =>
	mesh( cushionGeometry( { width: w, height: h, depth: d, radius, segments: 28, puff: 0, sag: 0, wrinkle: 0 } ), mat, parent, x, y, z );

/** Surface from fn(u, v, target), u,v in 0..1. */
function surface( fn, nu, nv, uw = 1, vh = 1 ) {

	const g = new THREE.PlaneGeometry( 1, 1, nu, nv ), p = g.attributes.position, uv = g.attributes.uv, t = new V3();
	for ( let i = 0; i < p.count; i ++ ) { fn( uv.getX( i ), uv.getY( i ), t ); p.setXYZ( i, t.x, t.y, t.z ); }
	g.computeVertexNormals();
	return uvInMetres( g, uw, vh );

}

/* ------------------------------------------------------------------ */
/* Cloth materials                                                      */
/* ------------------------------------------------------------------ */
/** type: 'cotton' | 'linen' | 'silk' | 'satin' | 'denim' | 'velvet' | 'leather' | 'wool' */
export function clothMaterial( type = 'cotton', { color } = {} ) {

	const light = ( c, k ) => new THREE.Color( c ).lerp( new THREE.Color( 1, 1, 1 ), k );
	const phys = ( p ) => new THREE.MeshPhysicalMaterial( { side: THREE.DoubleSide, ...p } );
	if ( type === 'leather' ) { const m = leather( { color: color ?? 0x7a4526, tile: 0.14, roughness: 0.4 } ); m.side = THREE.DoubleSide; return m; }
	if ( type === 'cotton' ) return fabric( { color: color ?? 0xd8d2c4, tile: 0.07, sheen: 0.35, slub: 0.1 } );
	if ( type === 'linen' ) return fabric( { color: color ?? 0xbfae8e, tile: 0.11, sheen: 0.3, slub: 0.45 } );
	if ( type === 'wool' ) return fabric( { color: color ?? 0x6e6a66, tile: 0.2, threads: 40, sheen: 0.9, slub: 0.35 } );
	if ( type === 'velvet' ) {

		// dark face, bright grazing rim: the pile shows its sides where the surface turns away
		const c = color ?? 0x6d1030;
		const maps = proceduralMaps( { color: c, repeat: [ 8, 8 ], bump: 0.7, fn: ( u, v ) => {

			const n = Math.sin( u * 6.283 * 3 + 2 * Math.sin( v * 6.283 * 2 ) ) * Math.sin( v * 6.283 * 4 + Math.sin( u * 6.283 * 3 ) );
			return [ ( Math.sin( u * 2011 ) * Math.sin( v * 1777 ) ) * 0.5, 0.72 + 0.14 * n, 0.95 ];

		} } );
		return phys( { ...maps, roughness: 1, specularIntensity: 0.05, sheen: 1, sheenColor: light( c, 0.3 ), sheenRoughness: 0.28 } );

	}

	if ( type === 'silk' || type === 'satin' ) {

		const c = color ?? 0x1f7a78;
		const maps = proceduralMaps( { color: c, repeat: [ 12, 12 ], bump: 0.35, fn: ( u, v ) =>
			[ Math.sin( u * 6.283 * 128 ), 0.97 + 0.03 * Math.sin( v * 6.283 * 160 ), 0.9 + 0.1 * Math.sin( u * 6.283 * 7 ) ] } );
		return phys( { ...maps, roughness: type === 'silk' ? 0.34 : 0.24, anisotropy: 0.75, sheen: 0.5, sheenColor: light( c, 0.55 ), sheenRoughness: 0.25 } );

	}

	// denim: 3/1 twill, indigo warp over pale weft, streaky yarns
	const base = new THREE.Color( color ?? 0x1b3358 ).getHex( THREE.SRGBColorSpace ), n = 64;
	const rgb = [ base >> 16 & 255, base >> 8 & 255, base & 255 ], weft = [ 128, 140, 158 ];
	const maps = proceduralMaps( { size: 512, repeat: [ 12, 12 ], bump: 2.4, fn: ( u, v ) => {

		const x = Math.floor( u * n ), y = Math.floor( v * n ), isWeft = ( x + y ) % 4 === 0;
		const fx = u * n - x, fy = v * n - y, h = Math.sin( fx * Math.PI ) * ( isWeft ? 0.5 : 1 );
		const slub = 0.86 + 0.28 * Math.abs( Math.sin( x * 12.9898 ) * 43758.5453 % 1 ) + 0.08 * Math.sin( y * 1.7 + x * 5.1 );
		const k = slub * ( 0.8 + 0.2 * Math.sin( fy * Math.PI ) * Math.sin( fx * Math.PI ) );
		const c = isWeft ? weft : rgb;
		return [ h, 1, 0.92, [ c[ 0 ] * k, c[ 1 ] * k, c[ 2 ] * k ] ];

	} } );
	return phys( { ...maps, roughness: 1, specularIntensity: 0.25, sheen: 0.35, sheenColor: new THREE.Color( 0x8ea3c4 ), sheenRoughness: 0.6 } );

}

/* ------------------------------------------------------------------ */
/* Carpet and rug                                                       */
/* ------------------------------------------------------------------ */
// A tuft of tapered, bent yarn strands, 1 unit tall.
function tuftGeometry( strands, radius, spread, seed ) {

	const R = rng( seed ), pos = [], nor = [], idx = [];
	for ( let s = 0; s < strands; s ++ ) {

		const bx = ( R() - 0.5 ) * spread, bz = ( R() - 0.5 ) * spread, lx = ( R() - 0.5 ) * spread * 2.2, lz = ( R() - 0.5 ) * spread * 2.2, h = 0.75 + 0.35 * R();
		const o = pos.length / 3;
		for ( let j = 0; j <= 2; j ++ ) for ( let i = 0; i < 3; i ++ ) {

			const t = j / 2, a = i / 3 * 6.283, r = radius * ( 1 - 0.45 * t * t );
			pos.push( bx + lx * t * t + Math.cos( a ) * r, t * h, bz + lz * t * t + Math.sin( a ) * r );
			nor.push( Math.cos( a ) * 0.8, 0.6, Math.sin( a ) * 0.8 );

		}

		for ( let j = 0; j < 2; j ++ ) for ( let i = 0; i < 3; i ++ ) {

			const a = o + j * 3 + i, b = o + j * 3 + ( i + 1 ) % 3;
			idx.push( a, a + 3, b, b, a + 3, b + 3 );

		}

	}

	const g = new THREE.BufferGeometry();
	g.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) );
	g.setAttribute( 'normal', new THREE.Float32BufferAttribute( nor, 3 ) );
	g.setIndex( idx );
	return g;

}

/** Persian-style border and medallion. x,z in -1..1. Returns a hex colour. */
export function rugPattern( x, z, [ field, border, accent, cream ] = [ 0x7c2420, 0x1d2b48, 0xb98a3c, 0xd9cbb0 ] ) {

	const e = Math.max( Math.abs( x ), Math.abs( z ) );
	if ( e > 0.93 ) return border;
	if ( e > 0.88 ) return cream;
	if ( e > 0.72 ) return Math.sin( x * 26 ) * Math.sin( z * 26 ) > 0.25 ? accent : border;
	if ( e > 0.68 ) return cream;
	const d = Math.abs( x ) * 1.5 + Math.abs( z ) * 1.9;
	if ( d < 0.22 ) return cream;
	if ( d < 0.42 ) return border;
	if ( d < 0.8 ) return Math.cos( Math.atan2( z, x ) * 8 ) > d * 1.6 - 1 ? accent : field;
	if ( d > 1.62 ) return border;
	return Math.sin( x * 34 ) * Math.sin( z * 30 ) > 0.72 ? cream : field;

}

/**
 * Pile rug. pattern(x, z) gets -1..1 coordinates and returns a colour; spacing = tuft pitch.
 * fringe = tassel length on the two width ends (0 for wall-to-wall carpet). Sits on y = 0.
 */
export function rug( { width = 1.6, depth = 1.1, pileHeight = 0.014, spacing = 0.0065, pattern = rugPattern, fringe = 0.06, seed = 1 } = {} ) {

	const g = new THREE.Group(), R = rng( seed );
	const nx = Math.round( width / spacing ), nz = Math.round( depth / spacing );
	const back = new THREE.MeshStandardMaterial( { color: 0x3a2a22, roughness: 1 } );
	slab( width, 0.006, depth, 0.003, back, g, 0, 0.003, 0 );
	const mat = new THREE.MeshPhysicalMaterial( { roughness: 1, specularIntensity: 0.1, sheen: 0.4, sheenColor: new THREE.Color( 0x6a5a50 ), sheenRoughness: 0.5 } );
	const pile = new THREE.InstancedMesh( tuftGeometry( 6, 0.16, 0.85, seed ), mat, nx * nz ); // unit tuft, scaled per instance
	const o = new THREE.Object3D(), c = new THREE.Color();
	let i = 0;
	for ( let j = 0; j < nz; j ++ ) for ( let k = 0; k < nx; k ++, i ++ ) {

		const x = ( k + 0.5 ) / nx * width - width / 2 + ( R() - 0.5 ) * spacing * 0.6;
		const z = ( j + 0.5 ) / nz * depth - depth / 2 + ( R() - 0.5 ) * spacing * 0.6;
		// brushed direction changes slowly, so the pile shades in patches
		const lean = Math.sin( x * 5.3 + Math.sin( z * 4.1 ) * 2 );
		o.position.set( x, 0.005, z );
		o.rotation.set( 0.22 * lean + ( R() - 0.5 ) * 0.35, 0, 0.16 * Math.cos( z * 6 + x * 2 ) + ( R() - 0.5 ) * 0.35, 'XZY' );
		o.scale.set( spacing * 1.25, pileHeight * ( 0.85 + 0.3 * R() ), spacing * 1.25 );
		o.updateMatrix(); pile.setMatrixAt( i, o.matrix );
		pile.setColorAt( i, c.set( pattern( x / width * 2, z / depth * 2 ) ).multiplyScalar( 0.85 + 0.3 * R() + 0.08 * lean ) );

	}

	pile.receiveShadow = true;
	g.add( pile );
	if ( fringe > 0 ) {

		const cord = new THREE.MeshStandardMaterial( { color: 0xd8ccb0, roughness: 0.95 } );
		for ( const s of [ - 1, 1 ] ) for ( let z = - depth / 2 + 0.008; z < depth / 2; z += 0.011 ) {

			const x = s * width / 2, L = fringe * ( 0.75 + 0.4 * R() ), dz = ( R() - 0.5 ) * 0.025;
			tube( [ [ x, 0.006, z ], [ x + s * L * 0.4, 0.004, z + dz * 0.3 ], [ x + s * L, 0.002, z + dz ] ], 0.0018, cord, g );

		}

	}

	return g;

}

/* ------------------------------------------------------------------ */
/* Terry towel                                                          */
/* ------------------------------------------------------------------ */
/** Instanced terry loops over any geometry. skip(point) returns true where the weave is flat. */
export function terryLoops( geometry, material, { density = 90000, size = 0.0028, both = false, skip, seed = 2 } = {} ) {

	const sampler = new MeshSurfaceSampler( new THREE.Mesh( geometry ) ).setRandomGenerator( rng( seed + 7 ) ).build();
	const p = geometry.attributes.position, ix = geometry.index, a = new V3(), b = new V3(), c = new V3();
	let area = 0;
	for ( let i = 0; i < ( ix ? ix.count : p.count ); i += 3 ) {

		a.fromBufferAttribute( p, ix ? ix.getX( i ) : i ); b.fromBufferAttribute( p, ix ? ix.getX( i + 1 ) : i + 1 ); c.fromBufferAttribute( p, ix ? ix.getX( i + 2 ) : i + 2 );
		area += b.sub( a ).cross( c.sub( a ) ).length() / 2;

	}

	const n = Math.round( area * density * ( both ? 2 : 1 ) ), R = rng( seed );
	const loop = new THREE.TorusGeometry( size, size * 0.34, 4, 6, Math.PI );
	const m = new THREE.InstancedMesh( loop, material, n ), o = new THREE.Object3D(), q = new THREE.Quaternion(), pos = new V3(), nor = new V3(), Z = new V3( 0, 0, 1 );
	let used = 0;
	for ( let i = 0; i < n; i ++ ) {

		sampler.sample( pos, nor );
		if ( skip && skip( pos ) ) continue;
		if ( both && i % 2 ) nor.negate();
		// loop plane contains the normal
		o.quaternion.setFromUnitVectors( UP, nor ).multiply( q.setFromAxisAngle( UP, R() * 6.283 ) ).multiply( q.setFromAxisAngle( Z, ( R() - 0.5 ) * 0.8 ) );
		o.position.copy( pos ); o.scale.set( 1, 0.8 + 0.8 * R(), 1 ); o.updateMatrix();
		m.setMatrixAt( used ++, o.matrix );

	}

	m.count = used; m.receiveShadow = true; // no loop self-shadow: at map resolution it only reads as grey speckle
	return m;

}

const terry = ( color ) => new THREE.MeshPhysicalMaterial( { color, roughness: 1, specularIntensity: 0.1, sheen: 0.7, sheenColor: new THREE.Color( color ).lerp( new THREE.Color( 1, 1, 1 ), 0.4 ), sheenRoughness: 0.5, side: THREE.DoubleSide } );

/**
 * Towel pulled through a wall ring, both ends hanging. Origin = ring centre, wall behind at z = -0.07.
 */
export function towelOnRing( { width = 0.34, front = 0.5, back = 0.4, color = 0xe9e4da, ringRadius = 0.085, metal } = {} ) {

	const g = new THREE.Group(), steel = metal || chrome( {} ), mat = terry( color );
	mesh( new THREE.TorusGeometry( ringRadius, 0.006, 16, 72 ), steel, g );
	bar( [ 0, ringRadius, 0 ], [ 0, ringRadius, - 0.07 ], 0.007, 0.007, steel, g );
	const plate = mesh( new THREE.CylinderGeometry( 0.028, 0.028, 0.012, 40 ), steel, g, 0, ringRadius, - 0.064 );
	plate.rotation.x = Math.PI / 2;

	const flap = ( side, len ) => ( u, v, t ) => {

		const d = v * len, s = u * 2 - 1;                  // d: distance down from the fold
		const open = smoothstep( d, 0, 0.3 );
		const half = lerp( ringRadius * 0.7, width / 2, open );
		const x = s * half * ( 1 + 0.025 * Math.sin( d * 23 + side ) );
		// gathered pleats: deep at the ring, relaxing downward
		const pleat = Math.sin( s * 7.6 + side * 1.3 + 0.5 * Math.sin( d * 9 ) ) * lerp( 0.02, 0.011, open );
		const over = Math.sin( clamp( d / 0.04, 0, 1 ) * Math.PI / 2 ); // rounded fold on the ring
		const y = - ringRadius + 0.022 - d + ( s * s ) * ringRadius * 0.55 * ( 1 - open ) - 0.02 * ( 1 - over );
		t.set( x, y, side * ( over * ( 0.022 + 0.008 * open ) + pleat * over ) );

	};

	for ( const [ side, len ] of [[ 1, front ], [ - 1, back ]] ) {

		const geo = surface( flap( side, len ), 80, 110, width, len );
		if ( side < 0 ) { const ix = geo.index.array; for ( let i = 0; i < ix.length; i += 3 ) { const k = ix[ i ]; ix[ i ] = ix[ i + 1 ]; ix[ i + 1 ] = k; } geo.computeVertexNormals(); }
		// surface() runs v upward, so make the normals face away from the wall side of each flap
		const n = geo.attributes.normal; let sum = 0;
		for ( let i = 0; i < n.count; i ++ ) sum += n.getZ( i );
		if ( sum * side < 0 ) for ( let i = 0; i < n.count; i ++ ) n.setXYZ( i, - n.getX( i ), - n.getY( i ), - n.getZ( i ) );
		mesh( geo, mat, g );
		const bottom = - ringRadius + 0.022 - len; // flat woven dobby band above the hem
		g.add( terryLoops( geo, mat, { seed: 3 + side, skip: ( p ) => p.y > bottom + 0.045 && p.y < bottom + 0.085 } ) );
		for ( const d of [ 0.996, 1 - 0.043 / len, 1 - 0.087 / len ] ) {

			const pts = [];
			for ( let i = 0; i <= 40; i ++ ) { const t = new V3(); flap( side, len )( i / 40, d, t ); pts.push( [ t.x, t.y, t.z + side * 0.001 ] ); }
			tube( pts, d > 0.99 ? 0.0042 : 0.0024, mat, g );

		}

	}

	return g;

}

/** Stack of folded towels. Rounded folds face +Z. */
export function towelStack( { colors = [ 0xe9e4da, 0x5f7f86, 0xc9826a ], width = 0.32, depth = 0.22, thickness = 0.052 } = {} ) {

	const g = new THREE.Group();
	colors.forEach( ( color, i ) => {

		const mat = terry( color ), t = new THREE.Group();
		for ( const s of [ - 1, 1 ] ) {

			const geo = cushionGeometry( { width, height: thickness * 0.52, depth, radius: thickness * 0.25, puff: 0.004, sag: 0.003, wrinkle: 0.0012, seed: i * 3 + s + 2, segments: 44 } );
			const m = mesh( geo, mat, t, 0, s * thickness * 0.23, 0 );
			const l = terryLoops( geo, mat, { size: 0.0024, seed: i * 5 + s } );
			l.position.copy( m.position ); t.add( l );

		}

		const fold = mesh( new THREE.CylinderGeometry( thickness * 0.46, thickness * 0.46, width - 0.012, 32, 8 ), mat, t, 0, 0, depth / 2 - thickness * 0.4 );
		fold.rotation.z = Math.PI / 2;
		const fl = terryLoops( fold.geometry, mat, { size: 0.0024, seed: i + 40 } );
		fl.position.copy( fold.position ); fl.rotation.copy( fold.rotation ); t.add( fl );
		t.position.set( ( i % 2 - 0.5 ) * 0.008, thickness * ( i + 0.5 ) * 0.98, 0 );
		t.rotation.y = ( i - 1 ) * 0.035;
		g.add( t );

	} );
	return g;

}

/* ------------------------------------------------------------------ */
/* Curtain                                                              */
/* ------------------------------------------------------------------ */
/**
 * Pleated curtain on a rod with rings. Hem 1.5 cm above y = 0. gather = cloth width / hung width.
 * glow (0..1) fakes light coming through thin cloth.
 */
export function curtain( { width = 0.9, height = 2.1, folds = 7, gather = 2, color = 0xb7653f, material, glow = 0, tieBack = false, seed = 4 } = {} ) {

	const g = new THREE.Group(), R = rng( seed ), metal = chrome( { color: 0xb59a62, roughness: 0.25 } );
	const mat = material || fabric( { color, tile: 0.09, sheen: 0.5, slub: 0.3 } );
	if ( glow ) { mat.emissive = new THREE.Color( color ); mat.emissiveMap = mat.map; mat.emissiveIntensity = glow; }
	const phase = Array.from( { length: folds * 2 + 2 }, () => R() - 0.5 );
	const amp = width / folds * 0.4 * Math.sqrt( Math.max( 0, gather - 1 ) );
	const at = ( u, v, t ) => { // v = 0 hem, 1 header

		const k = u * folds, i = Math.floor( k * 2 ), loose = 1 - v;
		const j = lerp( phase[ i ] ?? 0, phase[ i + 1 ] ?? 0, k * 2 - i );
		const a = k * Math.PI * 2 + j * 2.2 * loose;
		const tie = tieBack ? Math.exp( - ( ( ( v - 0.4 ) / 0.17 ) ** 2 ) ) : 0;
		const x = ( u - 0.5 ) * width * ( 1 + 0.05 * loose * loose ) + j * 0.05 * loose;
		t.set( lerp( x, - width * 0.3 + ( u - 0.5 ) * width * 0.28, tie ), 0.015 + v * ( height - 0.015 ),
			Math.sin( a ) * amp * ( 0.75 + 0.35 * loose + j * loose ) + 0.012 * Math.sin( a * 2.3 + v * 7 ) * loose );

	};

	mesh( surface( at, folds * 32, 100, width * gather, height ), mat, g );
	const rodY = height + 0.04;
	bar( [ - width / 2 - 0.08, rodY, 0 ], [ width / 2 + 0.08, rodY, 0 ], 0.012, 0.012, metal, g );
	for ( const s of [ - 1, 1 ] ) mesh( new THREE.SphereGeometry( 0.028, 24, 16 ), metal, g, s * ( width / 2 + 0.09 ), rodY, 0 );
	for ( let i = 0; i <= folds; i ++ ) {

		const x = ( i / folds - 0.5 ) * width * 0.98;
		mesh( new THREE.TorusGeometry( 0.024, 0.0035, 10, 32 ), metal, g, x, rodY - 0.01, 0 ).rotation.y = Math.PI / 2;

	}

	return g;

}

/* ------------------------------------------------------------------ */
/* Chairs: seat about 0.45 m, front faces +Z                            */
/* ------------------------------------------------------------------ */
export function diningChair( { material } = {} ) {

	const g = new THREE.Group(), w = material || wood( { color: 0x8a5a34, tile: 0.6 } );
	for ( const s of [ - 1, 1 ] ) {

		bar( [ s * 0.19, 0, 0.19 ], [ s * 0.19, 0.435, 0.19 ], 0.015, 0.023, w, g );
		tube( [ [ s * 0.19, 0.012, - 0.23 ], [ s * 0.188, 0.25, - 0.19 ], [ s * 0.185, 0.46, - 0.185 ], [ s * 0.182, 0.7, - 0.215 ], [ s * 0.18, 0.9, - 0.255 ] ], 0.019, w, g );
		slab( 0.022, 0.05, 0.37, 0.004, w, g, s * 0.19, 0.405, 0 );
		bar( [ s * 0.19, 0.16, 0.19 ], [ s * 0.189, 0.16, - 0.21 ], 0.009, 0.009, w, g );

	}

	for ( const z of [ - 0.185, 0.19 ] ) slab( 0.36, 0.05, 0.022, 0.004, w, g, 0, 0.405, z );
	slab( 0.44, 0.028, 0.43, 0.012, w, g, 0, 0.445, 0.008 );
	const rail = ( y, h, z ) => {

		const geo = cushionGeometry( { width: 0.39, height: h, depth: 0.02, radius: 0.007, segments: 28, puff: 0, sag: 0, wrinkle: 0 } ), p = geo.attributes.position;
		for ( let i = 0; i < p.count; i ++ ) p.setZ( i, p.getZ( i ) - 0.03 * ( 1 - ( p.getX( i ) / 0.195 ) ** 2 ) );
		geo.computeVertexNormals(); mesh( geo, w, g, 0, y, z );

	};

	rail( 0.865, 0.085, - 0.245 ); rail( 0.58, 0.04, - 0.195 );
	for ( const x of [ - 0.075, 0, 0.075 ] ) tube( [ [ x, 0.59, - 0.222 ], [ x, 0.71, - 0.244 ], [ x, 0.83, - 0.272 ] ], 0.011, w, g );
	return g;

}

/** One-piece moulded plastic chair with arms. */
export function plasticChair( { color = 0xe8e6df } = {} ) {

	const g = new THREE.Group(), m = softPlastic( { color, roughness: 0.34 } );
	m.clearcoat = 0.3; m.clearcoatRoughness = 0.3; m.side = THREE.DoubleSide;
	for ( const sx of [ - 1, 1 ] ) for ( const sz of [ - 1, 1 ] ) {

		const leg = bar( [ sx * 0.255, 0, sz * 0.245 ], [ sx * 0.205, 0.43, sz * 0.19 ], 0.017, 0.033, m, g, 5 );
		leg.scale.z = 0.62;

	}

	slab( 0.45, 0.026, 0.43, 0.012, m, g, 0, 0.435, 0 );
	tube( [ [ - 0.21, 0.447, - 0.19 ], [ - 0.225, 0.447, 0.17 ], [ - 0.16, 0.44, 0.222 ], [ 0.16, 0.44, 0.222 ], [ 0.225, 0.447, 0.17 ], [ 0.21, 0.447, - 0.19 ] ], 0.014, m, g );
	// back: one sheet with slots, bent round the sitter and leaned
	const shape = new THREE.Shape();
	shape.moveTo( - 0.2, 0 ); shape.lineTo( 0.2, 0 ); shape.lineTo( 0.215, 0.29 ); shape.quadraticCurveTo( 0.21, 0.4, 0, 0.405 ); shape.quadraticCurveTo( - 0.21, 0.4, - 0.215, 0.29 ); shape.closePath();
	for ( let i = - 2; i <= 2; i ++ ) {

		const h = new THREE.Path(), x = i * 0.072, top = 0.31 - i * i * 0.008;
		h.moveTo( x - 0.017, 0.09 ); h.lineTo( x - 0.017, top ); h.absarc( x, top, 0.017, Math.PI, 0, true ); h.lineTo( x + 0.017, 0.09 ); h.absarc( x, 0.09, 0.017, 0, Math.PI, true );
		shape.holes.push( h );

	}

	let geo = new THREE.ExtrudeGeometry( shape, { depth: 0.008, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 3, curveSegments: 20 } );
	geo = subdivideX( geo, 0.03 );
	const p = geo.attributes.position;
	for ( let i = 0; i < p.count; i ++ ) {

		const x = p.getX( i ), y = p.getY( i );
		p.setXYZ( i, x, y + 0.445, p.getZ( i ) - 0.19 - 0.25 * y + 1.5 * x * x );

	}

	geo.computeVertexNormals(); mesh( geo, m, g );
	for ( const s of [ - 1, 1 ] ) tube( [ [ s * 0.195, 0.67, - 0.19 ], [ s * 0.262, 0.655, - 0.08 ], [ s * 0.265, 0.645, 0.13 ], [ s * 0.245, 0.6, 0.2 ], [ s * 0.222, 0.43, 0.205 ] ], 0.022, m, g );
	return g;

}

// split long triangles so that a flat shape can be bent
function subdivideX( geo, max ) {

	const src = geo.index ? geo.toNonIndexed() : geo, p = src.attributes.position, uv = src.attributes.uv, P = [], U = [];
	const split = ( t ) => {

		let worst = - 1, len = max;
		for ( let i = 0; i < 3; i ++ ) { const d = Math.abs( t[ i ][ 0 ] - t[ ( i + 1 ) % 3 ][ 0 ] ); if ( d > len ) { len = d; worst = i; } }
		if ( worst < 0 ) { for ( const q of t ) { P.push( q[ 0 ], q[ 1 ], q[ 2 ] ); U.push( q[ 3 ], q[ 4 ] ); } return; }
		const a = t[ worst ], b = t[ ( worst + 1 ) % 3 ], c = t[ ( worst + 2 ) % 3 ], m = a.map( ( v, i ) => ( v + b[ i ] ) / 2 );
		split( [ a, m, c ] ); split( [ m, b, c ] );

	};

	for ( let i = 0; i < p.count; i += 3 ) split( [ 0, 1, 2 ].map( ( k ) => [ p.getX( i + k ), p.getY( i + k ), p.getZ( i + k ), uv.getX( i + k ), uv.getY( i + k ) ] ) );
	const g = new THREE.BufferGeometry();
	g.setAttribute( 'position', new THREE.Float32BufferAttribute( P, 3 ) );
	g.setAttribute( 'uv', new THREE.Float32BufferAttribute( U, 2 ) );
	return g;

}

export function officeChair( { color = 0x23262b, material } = {} ) {

	const g = new THREE.Group(), cloth = material || fabric( { color, tile: 0.06, sheen: 0.5 } );
	const black = softPlastic( { color: 0x17181a, roughness: 0.4 } ), steel = chrome( { roughness: 0.18 } );
	for ( let i = 0; i < 5; i ++ ) {

		const a = i / 5 * 6.283 + 0.3, x = Math.sin( a ) * 0.31, z = Math.cos( a ) * 0.31;
		bar( [ 0, 0.11, 0 ], [ x, 0.075, z ], 0.03, 0.017, black, g );
		bar( [ x, 0.08, z ], [ x, 0.045, z ], 0.009, 0.009, steel, g );
		for ( const s of [ - 1, 1 ] ) {

			const wx = Math.cos( a ) * 0.017 * s, wz = - Math.sin( a ) * 0.017 * s;
			bar( [ x + wx * 0.45, 0.03, z + wz * 0.45 ], [ x + wx * 1.45, 0.03, z + wz * 1.45 ], 0.03, 0.03, black, g, 24 );

		}

	}

	bar( [ 0, 0.1, 0 ], [ 0, 0.27, 0 ], 0.036, 0.036, black, g );
	bar( [ 0, 0.26, 0 ], [ 0, 0.42, 0 ], 0.024, 0.024, steel, g );
	slab( 0.22, 0.045, 0.24, 0.012, black, g, 0, 0.425, 0 );
	const seat = { width: 0.48, height: 0.08, depth: 0.47, radius: 0.038, puff: 0.012, sag: 0.012 };
	mesh( cushionGeometry( seat ), cloth, g, 0, 0.485, 0.01 );
	mesh( seamPiping( seat, { face: 'top' } ), cloth, g, 0, 0.485, 0.01 );
	const back = cushionGeometry( { width: 0.43, height: 0.52, depth: 0.065, radius: 0.03, puff: 0.006, sag: 0, segments: 44 } ), p = back.attributes.position;
	for ( let i = 0; i < p.count; i ++ ) {

		const x = p.getX( i ), y = p.getY( i );
		p.setXYZ( i, x * ( 1 - 0.18 * smoothstep( y, 0.05, 0.3 ) ), y, p.getZ( i ) + 1.3 * x * x + 0.025 * Math.exp( - ( ( ( y + 0.12 ) / 0.08 ) ** 2 ) ) );

	}

	back.computeVertexNormals();
	mesh( back, cloth, g, 0, 0.86, - 0.25 ).rotation.x = - 0.1;
	tube( [ [ 0, 0.43, - 0.1 ], [ 0, 0.45, - 0.27 ], [ 0, 0.58, - 0.29 ], [ 0, 0.76, - 0.29 ] ], 0.022, black, g );
	for ( const s of [ - 1, 1 ] ) {

		tube( [ [ s * 0.1, 0.43, 0 ], [ s * 0.27, 0.44, - 0.01 ], [ s * 0.285, 0.55, - 0.02 ], [ s * 0.285, 0.66, - 0.02 ] ], 0.017, black, g );
		slab( 0.065, 0.032, 0.26, 0.014, black, g, s * 0.285, 0.675, 0 );

	}

	return g;

}

export function armchair( { material, color = 0x56705f } = {} ) {

	const g = new THREE.Group(), m = material || fabric( { color, tile: 0.1, sheen: 0.8, slub: 0.3 } ), w = wood( { color: 0x4a2f1d, tile: 0.5 } );
	const cushion = ( o, x, y, z, rx = 0, pipe = [ 'top' ] ) => {

		const c = new THREE.Group();
		mesh( cushionGeometry( o ), m, c );
		for ( const face of pipe ) mesh( seamPiping( o, { face, thickness: 0.005 } ), m, c );
		c.position.set( x, y, z ); c.rotation.x = rx; g.add( c );

	};

	for ( const x of [ - 0.33, 0.33 ] ) for ( const z of [ - 0.3, 0.3 ] ) bar( [ x * 1.04, 0, z * 1.04 ], [ x, 0.12, z ], 0.016, 0.028, w, g );
	cushion( { width: 0.78, height: 0.19, depth: 0.74, radius: 0.04, puff: 0.006, sag: 0 }, 0, 0.21, 0 );
	cushion( { width: 0.51, height: 0.15, depth: 0.6, radius: 0.055, puff: 0.028, sag: 0.02, wrinkle: 0.003, seed: 5 }, 0, 0.375, 0.08, 0, [ 'top', 'bottom' ] );
	cushion( { width: 0.54, height: 0.56, depth: 0.17, radius: 0.07, puff: 0.035, sag: 0, wrinkle: 0.003, seed: 8 }, 0, 0.66, - 0.25, - 0.16, [ 'front' ] );
	cushion( { width: 0.8, height: 0.6, depth: 0.11, radius: 0.05, puff: 0.008, sag: 0 }, 0, 0.58, - 0.36, - 0.12, [ 'front' ] );
	for ( const s of [ - 1, 1 ] ) cushion( { width: 0.15, height: 0.34, depth: 0.74, radius: 0.07, puff: 0.014, sag: 0.006, seed: 3 + s }, s * 0.335, 0.45, 0.005 );
	return g;

}

export function stool( { height = 0.46, material } = {} ) {

	const g = new THREE.Group(), w = material || wood( { color: 0xa9743f, tile: 0.4 } );
	const top = new THREE.LatheGeometry( [[ 0, - 0.02 ], [ 0.15, - 0.02 ], [ 0.165, - 0.008 ], [ 0.165, 0.008 ], [ 0.155, 0.018 ], [ 0.08, 0.014 ], [ 0, 0.012 ]].map( ( p ) => new THREE.Vector2( ...p ) ), 64 );
	mesh( uvInMetres( top, 1, 0.3 ), w, g, 0, height - 0.018, 0 );
	const foot = ( i, y ) => { const a = i * Math.PI / 2 + Math.PI / 4, r = lerp( 0.19, 0.105, y / height ); return [ Math.sin( a ) * r, y, Math.cos( a ) * r ]; };
	for ( let i = 0; i < 4; i ++ ) {

		bar( foot( i, 0 ), foot( i, height - 0.035 ), 0.017, 0.021, w, g );
		const y = i % 2 ? 0.12 : 0.17;
		bar( foot( i, y ), foot( i + 1, y ), 0.01, 0.01, w, g );

	}

	return g;

}
