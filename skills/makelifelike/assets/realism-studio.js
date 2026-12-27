/**
 * realism-studio.js  (part of the makelifelike skill) — three.js r188, WebGLRenderer. Metres.
 *
 * Soft furnishings that behave like cloth, a window that looks onto something, and a
 * progressive "offline" render for stills.
 *
 *   drapeCloth(o)      -> BufferGeometry   settled verlet cloth (duvet, throw, tablecloth)
 *   pillowGeometry(w,d,h,o) -> BufferGeometry   lies flat, centred, y up
 *   windowView(o)      -> Group            backdrop; put it just outside the opening, facing +Z
 *   await accumulate(renderer, scene, camera, { samples, lights })
 */
import * as THREE from 'three';

const V3 = THREE.Vector3;
const { clamp, lerp, smoothstep } = THREE.MathUtils;

function rng( seed ) {

	let s = ( seed * 2654435761 ) >>> 0 || 1;
	return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };

}

function noise2( x, y, s = 0 ) {

	const h = ( a, b ) => { let n = Math.imul( a, 374761393 ) ^ Math.imul( b, 668265263 ) ^ Math.imul( s + 1, 1442695041 ); n = Math.imul( n ^ ( n >>> 13 ), 1274126177 ); return ( ( n ^ ( n >>> 16 ) ) >>> 0 ) / 4294967296; };
	const xi = Math.floor( x ), yi = Math.floor( y ), xf = x - xi, yf = y - yi;
	const u = xf * xf * ( 3 - 2 * xf ), v = yf * yf * ( 3 - 2 * yf );
	return lerp( lerp( h( xi, yi ), h( xi + 1, yi ), u ), lerp( h( xi, yi + 1 ), h( xi + 1, yi + 1 ), u ), v ) * 2 - 1;

}

// Spatial hash of points stored in a Float array (x,y,z per point).
function hashPoints( P, n, cell ) {

	const map = new Map();
	const key = ( x, y, z ) => ( ( x + 512 ) * 1048576 ) + ( ( y + 512 ) * 1024 ) + ( z + 512 );
	for ( let i = 0; i < n; i ++ ) {

		const k = key( Math.floor( P[ i * 3 ] / cell ), Math.floor( P[ i * 3 + 1 ] / cell ), Math.floor( P[ i * 3 + 2 ] / cell ) );
		let a = map.get( k ); if ( ! a ) map.set( k, a = [] ); a.push( i );

	}

	return ( x, y, z, fn ) => {

		const cx = Math.floor( x / cell ), cy = Math.floor( y / cell ), cz = Math.floor( z / cell );
		for ( let i = - 1; i <= 1; i ++ ) for ( let j = - 1; j <= 1; j ++ ) for ( let k = - 1; k <= 1; k ++ ) {

			const a = map.get( key( cx + i, cy + j, cz + k ) );
			if ( a ) for ( const q of a ) fn( q );

		}

	};

}

/* ------------------------------------------------------------------ */
/* Cloth                                                                */
/* ------------------------------------------------------------------ */
/**
 * A sheet of width (X) x depth (Z) dropped from above and left to settle.
 *
 *   segments   grid cells along the longer side (spacing = max(width,depth)/segments)
 *   colliders  Box3[] in world space. Edges are rounded by edgeRadius.
 *   over       geometries returned by earlier drapeCloth/pillowGeometry calls (already in world
 *              space) that this cloth must lie on top of, e.g. the duvet under a throw.
 *   floorY     floor height
 *   pins       [{u, v, position?: Vector3}]  u,v in 0..1 across the sheet
 *   thickness  real thickness. The result is a closed slab, so duvets have a visible edge.
 *   center     [x, z] of the sheet; dropHeight = start height (default: just above the colliders)
 *   rumple     metres of initial disorder; this is what leaves wrinkles. 0 = freshly made
 *   bend       0..1 bending stiffness (linen 0.05, duvet 0.3, blanket 0.15)
 *   loft       metres of soft filling unevenness added to the outer face (duvets)
 *   creases    metres of fine pulled-fabric creases laid over the settled shape
 *
 * The geometry is in world space, UVs in metres. userData.topCount = outer-face vertex count.
 */
export function drapeCloth( {
	width = 1.8, depth = 2, segments = 90, colliders = [], over = [], floorY = 0, pins = [], thickness = 0.01,
	center = [ 0, 0 ], rotation = 0, dropHeight, rumple = 0.025, bend = 0.12, loft = 0, edgeRadius = 0.05,
	creases = 0.006, steps = 420, iterations = 10, friction = 0.6, selfCollide = true, seed = 1
} = {} ) {

	const sp = Math.max( width, depth ) / segments;
	const nx = Math.max( 2, Math.round( width / sp ) ) + 1, nz = Math.max( 2, Math.round( depth / sp ) ) + 1, n = nx * nz;
	const dx = width / ( nx - 1 ), dz = depth / ( nz - 1 );
	const P = new Float64Array( n * 3 ), Q = new Float64Array( n * 3 ), w = new Float64Array( n ).fill( 1 );
	const top = dropHeight ?? Math.max( floorY, ...colliders.map( ( b ) => b.max.y ) ) + 0.1;
	const cr = Math.cos( rotation ), sr = Math.sin( rotation ), rand = rng( seed );
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		const k = j * nx + i, x = i * dx - width / 2, z = j * dz - depth / 2;
		// pushed-together start: excess material has to go somewhere, so it folds
		const xx = x + rumple * 1.6 * noise2( x * 4.3, z * 4.3, seed ), zz = z + rumple * 1.6 * noise2( x * 4.3, z * 4.3, seed + 1 );
		P[ k * 3 ] = center[ 0 ] + xx * cr + zz * sr;
		P[ k * 3 + 2 ] = center[ 1 ] - xx * sr + zz * cr;
		P[ k * 3 + 1 ] = top + rumple * ( 1.5 * noise2( x * 6, z * 6, seed + 2 ) + 0.5 * noise2( x * 17, z * 17, seed + 3 ) ) + ( rand() - 0.5 ) * 0.002;

	}

	for ( const pin of pins ) {

		const k = Math.round( pin.v * ( nz - 1 ) ) * nx + Math.round( pin.u * ( nx - 1 ) );
		if ( pin.position ) pin.position.toArray( P, k * 3 );
		w[ k ] = 0;

	}

	Q.set( P );

	const C = []; // [a, b, rest, stiffness]
	const link = ( i, j, di, dj, k ) => {

		const ii = i + di, jj = j + dj;
		if ( ii < 0 || ii >= nx || jj < 0 || jj >= nz ) return;
		// patches with slightly more material than the space they cover: they buckle into creases
		const mx = ( i + di / 2 ) * dx, mz = ( j + dj / 2 ) * dz;
		const extra = 1 + rumple * 4.5 * Math.max( 0, noise2( mx * 4.5 + mz * 2, mz * 2.6 - mx, seed + 5 ) );
		C.push( j * nx + i, jj * nx + ii, Math.hypot( di * dx, dj * dz ) * extra, k );

	};

	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		link( i, j, 1, 0, 1 ); link( i, j, 0, 1, 1 );
		link( i, j, 1, 1, 0.35 ); link( i, j, - 1, 1, 0.35 );
		link( i, j, 2, 0, bend ); link( i, j, 0, 2, bend );
		link( i, j, 4, 0, bend * 0.5 ); link( i, j, 0, 4, bend * 0.5 );

	}

	const radius = thickness / 2 + 0.003;

	// static cloth/pillows underneath
	const under = [], underN = [];
	for ( const g of over ) {

		const p = g.attributes.position, m = g.attributes.normal, c = g.userData.topCount ?? p.count;
		for ( let i = 0; i < c; i ++ ) { under.push( p.getX( i ), p.getY( i ), p.getZ( i ) ); underN.push( m.getX( i ), m.getY( i ), m.getZ( i ) ); }

	}

	const nearUnder = under.length ? hashPoints( under, under.length / 3, 0.05 ) : null;

	const boxes = colliders.map( ( b ) => {

		const r = Math.min( edgeRadius, ( b.max.x - b.min.x ) / 2, ( b.max.y - b.min.y ) / 2, ( b.max.z - b.min.z ) / 2 );
		return { r, lo: [ b.min.x + r, b.min.y + r, b.min.z + r ], hi: [ b.max.x - r, b.max.y - r, b.max.z - r ] };

	} );

	// push a point out of every rounded box and the floor; true if it touched
	const pt = [ 0, 0, 0 ];
	const collide = () => {

		let hit = false;
		for ( const { r, lo, hi } of boxes ) {

			const need = r + radius;
			const qx = clamp( pt[ 0 ], lo[ 0 ], hi[ 0 ] ), qy = clamp( pt[ 1 ], lo[ 1 ], hi[ 1 ] ), qz = clamp( pt[ 2 ], lo[ 2 ], hi[ 2 ] );
			const ax = pt[ 0 ] - qx, ay = pt[ 1 ] - qy, az = pt[ 2 ] - qz, d = Math.hypot( ax, ay, az );
			if ( d >= need ) continue;
			hit = true;
			if ( d > 1e-9 ) { const s = need / d; pt[ 0 ] = qx + ax * s; pt[ 1 ] = qy + ay * s; pt[ 2 ] = qz + az * s; continue; }
			// deep inside: leave by the nearest side or the top (never the bottom)
			const exits = [[ pt[ 0 ] - lo[ 0 ], 0, lo[ 0 ] - need ], [ hi[ 0 ] - pt[ 0 ], 0, hi[ 0 ] + need ], [ hi[ 1 ] - pt[ 1 ], 1, hi[ 1 ] + need ], [ pt[ 2 ] - lo[ 2 ], 2, lo[ 2 ] - need ], [ hi[ 2 ] - pt[ 2 ], 2, hi[ 2 ] + need ]];
			const e = exits.reduce( ( a, b ) => b[ 0 ] < a[ 0 ] ? b : a );
			pt[ e[ 1 ] ] = e[ 2 ];

		}

		if ( pt[ 1 ] < floorY + radius ) { pt[ 1 ] = floorY + radius; hit = true; }
		if ( nearUnder ) {

			let best = - 1, bd = 0.0016;
			nearUnder( pt[ 0 ], pt[ 1 ], pt[ 2 ], ( q ) => {

				const d = ( pt[ 0 ] - under[ q * 3 ] ) ** 2 + ( pt[ 1 ] - under[ q * 3 + 1 ] ) ** 2 + ( pt[ 2 ] - under[ q * 3 + 2 ] ) ** 2;
				if ( d < bd ) { bd = d; best = q; }

			} );
			if ( best >= 0 ) {

				const o = best * 3, mx = underN[ o ], my = underN[ o + 1 ], mz = underN[ o + 2 ];
				const h = ( pt[ 0 ] - under[ o ] ) * mx + ( pt[ 1 ] - under[ o + 1 ] ) * my + ( pt[ 2 ] - under[ o + 2 ] ) * mz;
				const need = radius + 0.004;
				if ( h < need ) { pt[ 0 ] += mx * ( need - h ); pt[ 1 ] += my * ( need - h ); pt[ 2 ] += mz * ( need - h ); hit = true; }

			}

		}

		return hit;

	};

	const contacts = ( grip ) => {

		for ( let k = 0; k < n; k ++ ) {

			if ( ! w[ k ] ) continue;
			const o = k * 3;
			pt[ 0 ] = P[ o ]; pt[ 1 ] = P[ o + 1 ]; pt[ 2 ] = P[ o + 2 ];
			if ( ! collide() ) continue;
			for ( let a = 0; a < 3; a ++ ) { P[ o + a ] = pt[ a ]; if ( grip ) Q[ o + a ] += ( pt[ a ] - Q[ o + a ] ) * grip; }

		}

	};

	const selfDist = Math.max( thickness, Math.min( dx, dz ) * 0.85 );
	const separate = () => {

		const near = hashPoints( P, n, selfDist );
		for ( let a = 0; a < n; a ++ ) {

			const ai = a % nx, aj = ( a / nx ) | 0, o = a * 3;
			near( P[ o ], P[ o + 1 ], P[ o + 2 ], ( b ) => {

				if ( b <= a || ( Math.abs( b % nx - ai ) <= 2 && Math.abs( ( ( b / nx ) | 0 ) - aj ) <= 2 ) ) return;
				const p = b * 3, x = P[ p ] - P[ o ], y = P[ p + 1 ] - P[ o + 1 ], z = P[ p + 2 ] - P[ o + 2 ], d = Math.hypot( x, y, z );
				if ( d >= selfDist || d < 1e-9 ) return;
				const s = ( selfDist - d ) / d * 0.5;
				P[ o ] -= x * s * w[ a ]; P[ o + 1 ] -= y * s * w[ a ]; P[ o + 2 ] -= z * s * w[ a ];
				P[ p ] += x * s * w[ b ]; P[ p + 1 ] += y * s * w[ b ]; P[ p + 2 ] += z * s * w[ b ];

			} );

		}

	};

	const g = 9.81 / ( 90 * 90 ), maxMove = Math.max( radius, 0.012 );
	for ( let step = 0; step < steps; step ++ ) {

		const damp = step > steps * 0.75 ? 0.85 : 0.975;
		for ( let k = 0; k < n; k ++ ) {

			if ( ! w[ k ] ) continue;
			const o = k * 3;
			for ( let a = 0; a < 3; a ++ ) {

				const v = clamp( ( P[ o + a ] - Q[ o + a ] ) * damp - ( a === 1 ? g : 0 ), - maxMove, maxMove ); // no tunnelling
				Q[ o + a ] = P[ o + a ]; P[ o + a ] += v;

			}

		}

		for ( let it = 0; it < iterations; it ++ ) {

			const back = it & 1;
			for ( let e = 0; e < C.length; e += 4 ) {

				const c = back ? C.length - 4 - e : e, a = C[ c ], b = C[ c + 1 ], rest = C[ c + 2 ], k = C[ c + 3 ];
				const o = a * 3, p = b * 3, x = P[ p ] - P[ o ], y = P[ p + 1 ] - P[ o + 1 ], z = P[ p + 2 ] - P[ o + 2 ];
				const d = Math.sqrt( x * x + y * y + z * z ) || 1e-9, ws = w[ a ] + w[ b ];
				if ( ! ws ) continue;
				const s = ( d - rest ) / d / ws * k;
				P[ o ] += x * s * w[ a ]; P[ o + 1 ] += y * s * w[ a ]; P[ o + 2 ] += z * s * w[ a ];
				P[ p ] -= x * s * w[ b ]; P[ p + 1 ] -= y * s * w[ b ]; P[ p + 2 ] -= z * s * w[ b ];

			}

			if ( it % 4 === 3 ) contacts( 0 );

		}

		if ( selfCollide && step % 4 === 0 ) separate();
		contacts( friction * 0.5 );

	}

	// final clean-up: no vertex and no edge midpoint may sit inside anything
	for ( let pass = 0; pass < 3; pass ++ ) {

		contacts( 0 );
		for ( let e = 0; e < C.length; e += 4 ) {

			if ( C[ e + 3 ] !== 1 ) continue; // structural edges only
			const o = C[ e ] * 3, p = C[ e + 1 ] * 3;
			const m = [ ( P[ o ] + P[ p ] ) / 2, ( P[ o + 1 ] + P[ p + 1 ] ) / 2, ( P[ o + 2 ] + P[ p + 2 ] ) / 2 ];
			pt[ 0 ] = m[ 0 ]; pt[ 1 ] = m[ 1 ]; pt[ 2 ] = m[ 2 ];
			if ( collide() ) for ( let a = 0; a < 3; a ++ ) { P[ o + a ] += ( pt[ a ] - m[ a ] ) * w[ C[ e ] ]; P[ p + a ] += ( pt[ a ] - m[ a ] ) * w[ C[ e + 1 ] ]; }

		}

	}

	return slab( P, nx, nz, width, depth, thickness, loft, creases, seed );

}

// Turn the settled mid-surface into a closed slab with thickness.
function slab( P, nx, nz, width, depth, thickness, loft, creases, seed ) {

	const n = nx * nz, idx = [];
	for ( let j = 0; j < nz - 1; j ++ ) for ( let i = 0; i < nx - 1; i ++ ) {

		const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
		idx.push( a, c, b, b, c, d );

	}

	const mid = new THREE.BufferGeometry();
	mid.setAttribute( 'position', new THREE.Float32BufferAttribute( Float32Array.from( P ), 3 ) );
	mid.setIndex( idx ); mid.computeVertexNormals();
	const N = mid.attributes.normal.array;
	const pos = new Float32Array( n * 6 ), uv = new Float32Array( n * 4 );
	for ( let k = 0; k < n; k ++ ) {

		const i = k % nx, j = ( k / nx ) | 0, u = i / ( nx - 1 ), v = j / ( nz - 1 ), U = u * width, V = v * depth;
		// thin at the very hem, full a few centimetres in
		const e = Math.min( U, width - U, V, depth - V ), t = thickness * ( 0.35 + 0.65 * Math.sqrt( smoothstep( e, 0, Math.max( thickness * 1.5, 0.02 ) ) ) );
		const fill = loft * Math.max( 0, 0.55 + 0.7 * noise2( U * 3.2, V * 3.2, seed + 11 ) + 0.3 * noise2( U * 9, V * 9, seed + 12 ) ) * smoothstep( e, 0, 0.09 );
		// narrow ridges, stretched diagonally, in two directions; only outwards so nothing clips
		const ridge = ( a, b, sd ) => Math.pow( 1 - Math.abs( noise2( a, b, sd ) ), 4 );
		const bend = 0.3 * noise2( U * 4, V * 4, seed + 13 );
		const cr = creases * ( ridge( ( U + V ) * 9 + bend, ( U - V ) * 2.2, seed + 14 ) * smoothstep( noise2( U * 2.3, V * 2.3, seed + 15 ), - 0.3, 0.4 )
			+ 0.7 * ridge( ( U - 0.4 * V ) * 3, ( V + 0.4 * U ) * 13 + bend, seed + 16 ) * smoothstep( noise2( U * 2.7, V * 2.7, seed + 17 ), - 0.2, 0.5 ) );
		for ( let a = 0; a < 3; a ++ ) {

			pos[ k * 3 + a ] = P[ k * 3 + a ] + N[ k * 3 + a ] * ( t / 2 + fill + cr );
			pos[ ( n + k ) * 3 + a ] = P[ k * 3 + a ] - N[ k * 3 + a ] * ( t / 2 - cr * 0.3 );

		}

		uv.set( [ U, depth - V ], k * 2 ); uv.set( [ U, depth - V ], ( n + k ) * 2 );

	}

	const all = idx.slice();
	for ( let f = 0; f < idx.length; f += 3 ) all.push( n + idx[ f ], n + idx[ f + 2 ], n + idx[ f + 1 ] );
	const rim = [];
	for ( let i = 0; i < nx - 1; i ++ ) rim.push( i );
	for ( let j = 0; j < nz - 1; j ++ ) rim.push( j * nx + nx - 1 );
	for ( let i = nx - 1; i > 0; i -- ) rim.push( ( nz - 1 ) * nx + i );
	for ( let j = nz - 1; j > 0; j -- ) rim.push( j * nx );
	rim.forEach( ( a, r ) => { const b = rim[ ( r + 1 ) % rim.length ]; all.push( a, b, n + a, b, n + b, n + a ); } );

	const geo = new THREE.BufferGeometry();
	geo.setAttribute( 'position', new THREE.BufferAttribute( pos, 3 ) );
	geo.setAttribute( 'uv', new THREE.BufferAttribute( uv, 2 ) );
	geo.setIndex( all );
	geo.computeVertexNormals();
	geo.userData.topCount = n;
	return geo;

}

/* ------------------------------------------------------------------ */
/* Pillow                                                               */
/* ------------------------------------------------------------------ */
/**
 * Two panels sewn round the edge and filled: w (X) x d (Z) x h (Y). Centred, lying flat.
 *   dent   0..1 depth of the hollow a head leaves (0 = plumped)
 *   flat   0..1 how much the underside is squashed by what it rests on
 */
export function pillowGeometry( w = 0.65, d = 0.45, h = 0.17, { dent = 0.25, flat = 0.55, wrinkle = 1, piping = 0.0028, segments = 72, seed = 1 } = {} ) {

	const S = segments, pos = [], uv = [], idx = [];
	const at = ( u, v, side ) => { // u,v in -1..1
		// pressure pulls each sewn side inwards between the corners
		const x = u * w / 2 * ( 1 - 0.075 * ( 1 - v * v ) * u * u );
		const z = v * d / 2 * ( 1 - 0.075 * ( 1 - u * u ) * v * v );
		const fill = Math.pow( Math.max( 0, 1 - Math.pow( Math.abs( u ), 2.1 ) ), 0.6 ) * Math.pow( Math.max( 0, 1 - Math.pow( Math.abs( v ), 2.1 ) ), 0.6 );
		let y = side * h / 2 * fill * ( side < 0 ? 1 - flat : 1 );
		if ( side > 0 ) {

			y -= h * 0.5 * dent * Math.exp( - ( ( ( u - 0.05 ) / 0.45 ) ** 2 + ( ( v - 0.05 ) / 0.5 ) ** 2 ) );
			y += h * 0.035 * noise2( u * 1.7, v * 1.7, seed ) * fill;

		}

		// short gathers running in from the seam, strongest near the corners
		const edge = Math.max( Math.abs( u ), Math.abs( v ) ), band = smoothstep( edge, 0.55, 0.9 ) * ( 1 - smoothstep( edge, 0.94, 1 ) );
		const ang = Math.atan2( v, u );
		const crease = Math.pow( Math.abs( noise2( ang * 9, edge * 1.6, seed + side + 3 ) ), 0.8 ) - 0.35;
		y += side * wrinkle * 0.011 * band * crease * ( 0.5 + Math.abs( u * v ) );
		for ( const [ cu, cv ] of [[ - 1, - 1 ], [ 1, - 1 ], [ 1, 1 ], [ - 1, 1 ]] ) {

			const r = Math.hypot( u - cu, v - cv ), th = Math.atan2( ( v - cv ) * d, ( u - cu ) * w );
			y -= side * wrinkle * 0.012 * Math.pow( 1 - Math.abs( noise2( th * 5, r * 1.3, seed + cu * 3 + cv + 9 ) ), 3 ) * smoothstep( r, 0.1, 0.45 ) * ( 1 - smoothstep( r, 0.6, 1.1 ) ) * fill;

		}

		return [ x, y, z ];

	};

	const grid = ( i ) => Math.sin( ( i / S * 2 - 1 ) * Math.PI / 2 ); // denser at the seam
	for ( const side of [ 1, - 1 ] ) {

		const base = pos.length / 3;
		for ( let j = 0; j <= S; j ++ ) for ( let i = 0; i <= S; i ++ ) {

			const u = grid( i ), v = grid( j );
			pos.push( ...at( u, v, side ) );
			uv.push( ( u + 1 ) * w / 2, ( 1 - v * side ) * d / 2 );

		}

		for ( let j = 0; j < S; j ++ ) for ( let i = 0; i < S; i ++ ) {

			const a = base + j * ( S + 1 ) + i, b = a + 1, c = a + S + 1, e = c + 1;
			if ( side > 0 ) idx.push( a, c, b, b, c, e ); else idx.push( a, b, c, b, e, c );

		}

	}

	const topCount = ( S + 1 ) * ( S + 1 );
	if ( piping > 0 ) {

		const pts = [];
		const corners = [[ - 1, - 1 ], [ 1, - 1 ], [ 1, 1 ], [ - 1, 1 ]];
		for ( let s = 0; s < 4; s ++ ) for ( let k = 0; k < 32; k ++ ) {

			const a = corners[ s ], b = corners[ ( s + 1 ) % 4 ];
			pts.push( new V3( ...at( lerp( a[ 0 ], b[ 0 ], k / 32 ), lerp( a[ 1 ], b[ 1 ], k / 32 ), 1 ) ) );

		}

		const tube = new THREE.TubeGeometry( new THREE.CatmullRomCurve3( pts, true, 'centripetal' ), 256, piping, 6, true );
		const base = pos.length / 3;
		pos.push( ...tube.attributes.position.array );
		const tu = tube.attributes.uv;
		for ( let i = 0; i < tu.count; i ++ ) uv.push( tu.getX( i ) * 2 * ( w + d ), tu.getY( i ) * piping * 6.28 );
		for ( const i of tube.index.array ) idx.push( base + i );

	}

	const geo = new THREE.BufferGeometry();
	geo.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) );
	geo.setAttribute( 'uv', new THREE.Float32BufferAttribute( uv, 2 ) );
	geo.setIndex( idx );
	geo.computeVertexNormals();
	geo.userData.topCount = topCount;
	return geo;

}

/* ------------------------------------------------------------------ */
/* What is outside the window                                           */
/* ------------------------------------------------------------------ */
function layer( W, H, draw ) {

	const c = document.createElement( 'canvas' ); c.width = W; c.height = H;
	draw( c.getContext( '2d', { willReadFrequently: true } ), W, H ); // CPU canvas: thousands of tiny fills
	const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
	return t;

}

// Crowns built from thousands of small leaves: lit from the upper left, hazed towards `air`.
function trees( g, W, H, { rand, count, top, size, leaf, haze, air } ) {

	const mix = ( a, b, t ) => a.map( ( v, i ) => Math.round( lerp( v, b[ i ], t ) ) );
	const rgb = ( c ) => `rgb(${c[ 0 ]},${c[ 1 ]},${c[ 2 ]})`;
	for ( let t = 0; t < count; t ++ ) {

		const cx = ( t + 0.1 + 0.8 * rand() ) / count * W, R = size * W * ( 0.65 + 0.7 * rand() ), cy = H * top + R * 0.6 + rand() * H * 0.12;
		const hue = rand() * 24 - 12, base = [ 72 + hue, 104 + hue * 0.4, 52 ];
		g.fillStyle = rgb( mix( [ 62, 56, 46 ], air, haze ) );
		g.fillRect( cx - R * 0.05, cy, R * 0.1, H - cy );
		for ( let c = 0; c < 46; c ++ ) {

			const a = rand() * Math.PI * 2, r = Math.sqrt( rand() ) * R;
			const x = cx + Math.cos( a ) * r, y = cy + Math.sin( a ) * r * 0.9 + ( c > 34 ? R * 0.8 : 0 ), cr = R * ( 0.16 + 0.2 * rand() );
			const lit = clamp( 0.5 - ( x - cx ) / R * 0.3 - ( y - cy ) / R * 0.55 + ( rand() - 0.5 ) * 0.3, 0, 1 );
			for ( let k = 0; k < 150; k ++ ) {

				const b = rand() * Math.PI * 2, q = Math.pow( rand(), 0.65 ) * cr;
				const l = clamp( lit + ( Math.cos( b - 4 ) * q / cr ) * 0.3 + ( rand() - 0.5 ) * 0.35, 0, 1 );
				g.fillStyle = rgb( mix( mix( mix( base, [ 18, 34, 24 ], 0.65 ), mix( base, [ 214, 222, 128 ], 0.7 ), l ), air, haze ) );
				g.beginPath();
				g.ellipse( x + Math.cos( b ) * q, y + Math.sin( b ) * q, leaf * ( 0.7 + rand() * 0.8 ), leaf * ( 0.35 + rand() * 0.35 ), rand() * 3.14, 0, 6.29 );
				g.fill();

			}

		}

	}

}

/**
 * A view to put behind a window. The camera looks towards -Z at it; rotate the group to suit.
 *   width, height   size of the nearest layer's plane (make it 2-3x the opening)
 *   depth           metres between nearest and farthest layer (parallax)
 *   texture         a photo (cover-fitted on one plane) or an equirectangular HDRI
 *   intensity       brightness above the room; 1.6 reads as daylight without blowing out
 *   horizon         0..1 height of the horizon in the plane
 */
export function windowView( { width = 4, height = 3, depth = 3, texture = null, intensity = 1.6, horizon = 0.38, seed = 5 } = {} ) {

	const group = new THREE.Group(); group.name = 'WindowView';
	const add = ( geo, map, z, o = {} ) => {

		const m = new THREE.Mesh( geo, new THREE.MeshBasicMaterial( { map, transparent: !! o.alpha, alphaTest: o.alpha ? 0.02 : 0, depthWrite: true, fog: false, side: o.side ?? THREE.FrontSide } ) );
		m.material.color.setScalar( intensity * ( o.gain ?? 1 ) );
		m.position.z = z; m.castShadow = m.receiveShadow = false; group.add( m );
		return m;

	};

	if ( texture ) {

		if ( texture.mapping === THREE.EquirectangularReflectionMapping ) {

			const geo = new THREE.SphereGeometry( Math.max( width, height ), 64, 32, Math.PI, Math.PI, 0.4, Math.PI - 0.8 );
			add( geo, texture, 0, { side: THREE.DoubleSide } );

		} else {

			const img = texture.image, a = img.width / img.height, b = width / height;
			const t = texture.clone(); t.needsUpdate = true;
			t.repeat.set( Math.min( 1, b / a ), Math.min( 1, a / b ) ); t.offset.set( ( 1 - t.repeat.x ) / 2, ( 1 - t.repeat.y ) / 2 );
			add( new THREE.PlaneGeometry( width, height ), t, - depth / 2 );

		}

		return group;

	}

	const rand = rng( seed ), air = [ 196, 211, 222 ];
	const W = 1536, H = 1152, hy = 1 - horizon;
	const sky = layer( W, H, ( g ) => {

		const gr = g.createLinearGradient( 0, 0, 0, H * hy );
		gr.addColorStop( 0, '#8fb4dc' ); gr.addColorStop( 0.6, '#c0d5e8' ); gr.addColorStop( 1, '#e6e8e4' );
		g.fillStyle = gr; g.fillRect( 0, 0, W, H );
		for ( let i = 0; i < 260; i ++ ) { // soft cloud
			const x = rand() * W, y = H * ( 0.08 + 0.35 * rand() * rand() ), r = 20 + rand() * 70;
			const x2 = x + noise2( x / 190, y / 90, seed ) * 120;
			const c = g.createRadialGradient( x2, y, 0, x2, y, r );
			c.addColorStop( 0, 'rgba(250,250,248,0.16)' ); c.addColorStop( 1, 'rgba(250,250,248,0)' );
			g.fillStyle = c; g.fillRect( x2 - r, y - r, r * 2, r * 2 );

		}

		// two ridges fading into the air, with a few roofs
		for ( const [ lift, col ] of [[ 0.07, '#aebfc8' ], [ 0.02, '#94a89f' ]] ) {

			g.fillStyle = col; g.beginPath(); g.moveTo( 0, H );
			for ( let x = 0; x <= W; x += 8 ) g.lineTo( x, H * ( hy - lift - 0.035 * noise2( x / 230, lift * 90, seed ) - 0.008 * noise2( x / 37, lift * 50, seed ) ) );
			g.lineTo( W, H ); g.fill();

		}

		for ( let i = 0; i < 16; i ++ ) {

			const x = rand() * W, y = H * ( hy + 0.02 + rand() * 0.04 ), s = 22 + rand() * 40;
			g.fillStyle = [ '#c9c3b8', '#b7b3ad', '#d3cdc1' ][ i % 3 ]; g.fillRect( x, y, s, H );
			g.fillStyle = [ '#9c7a70', '#7f8288' ][ i % 2 ]; g.beginPath(); g.moveTo( x - 4, y ); g.lineTo( x + s / 2, y - s * 0.4 ); g.lineTo( x + s + 4, y ); g.fill();

		}

	} );
	const far = layer( W, H, ( g ) => trees( g, W, H, { rand, count: 13, top: hy - 0.04, size: 0.055, leaf: 3.5, haze: 0.45, air } ) );
	const mid = layer( W, H, ( g ) => trees( g, W, H, { rand, count: 6, top: hy - 0.1, size: 0.1, leaf: 6, haze: 0.18, air } ) );
	const near = layer( W, H, ( g ) => {

		const sharp = document.createElement( 'canvas' ); sharp.width = W; sharp.height = H;
		trees( sharp.getContext( '2d', { willReadFrequently: true } ), W, H, { rand, count: 3, top: hy + 0.12, size: 0.11, leaf: 9, haze: 0.04, air } );
		g.filter = 'blur(2px)'; g.drawImage( sharp, 0, 0 ); // one soft-focus pass, not one per leaf

	} );
	// farther planes are scaled up so the composition holds while still shifting with the eye
	[[ sky, 1.5, - depth, false ], [ far, 1.3, - depth * 0.65, true ], [ mid, 1.15, - depth * 0.35, true ], [ near, 1, 0, true ]]
		.forEach( ( [ t, s, z, alpha ] ) => add( new THREE.PlaneGeometry( width * s, height * s ), t, z, { alpha } ) );
	return group;

}

/* ------------------------------------------------------------------ */
/* Progressive render                                                   */
/* ------------------------------------------------------------------ */
const halton = ( i, b ) => { let f = 1, r = 0; while ( i > 0 ) { f /= b; r += f * ( i % b ); i = Math.floor( i / b ); } return r; };

/**
 * Averages `samples` renders, each with a slightly different light and camera position.
 * Draws the result (tone mapped with the renderer's settings) to the canvas and resolves.
 * The scene is restored afterwards, so call it again after anything moves; do not call
 * renderer.render afterwards or you overwrite the still.
 *
 * lights = {
 *   sun:   { light: DirectionalLight, radius: 0.03 }            // angular radius (rad): penumbra
 *   areas: [ { position, target, width, height, color, intensity } ]
 *            // rectangles that emit towards target: windows (cool sky), and sunlit floor or
 *            // bed patches (warm, pointing up) for bounce light. intensity = per square metre.
 *   sky:   { intensity, color, target, distance }              // hemisphere light with occlusion.
 *            // Indoors, set ceiling.castShadow = false or it blocks all of it.
 * }
 * envIntensity: scene.environmentIntensity while rendering (lower it; the flat env fill is
 * what makes rooms look unoccluded).
 */
export async function accumulate( renderer, scene, camera, { samples = 64, lights = {}, envIntensity, shadowMapSize = 1024, onProgress } = {} ) {

	if ( typeof window !== 'undefined' && window.__ready === undefined ) window.__ready = false;
	const size = renderer.getDrawingBufferSize( new THREE.Vector2() );
	const target = ( type, depthBuffer ) => new THREE.WebGLRenderTarget( size.x, size.y, { type, depthBuffer } );
	const frame = target( THREE.HalfFloatType, true );
	let prev = target( THREE.FloatType, false ), next = target( THREE.FloatType, false );
	const quadCam = new THREE.OrthographicCamera( - 1, 1, 1, - 1, 0, 1 );
	const vertexShader = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
	const blend = new THREE.ShaderMaterial( { uniforms: { a: { value: null }, b: { value: null }, k: { value: 1 } }, vertexShader,
		fragmentShader: 'uniform sampler2D a, b; uniform float k; varying vec2 vUv; void main(){ gl_FragColor = mix(texture2D(a, vUv), texture2D(b, vUv), k); }', depthTest: false, depthWrite: false } );
	const show = new THREE.ShaderMaterial( { uniforms: { a: { value: null } }, vertexShader,
		fragmentShader: 'uniform sampler2D a; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(a, vUv).rgb, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}', depthTest: false, depthWrite: false } );
	const quad = new THREE.Mesh( new THREE.PlaneGeometry( 2, 2 ), blend );

	const temp = [];
	const shadowed = ( l, mapSize ) => {

		l.castShadow = true; l.shadow.mapSize.set( mapSize, mapSize );
		l.shadow.bias = - 0.0004; l.shadow.normalBias = 0.02; l.shadow.radius = 2;
		scene.add( l, l.target ); temp.push( l );
		return l;

	};

	const areas = ( lights.areas || [] ).map( ( a ) => {

		const aim = a.target.clone().sub( a.position ).normalize();
		const right = new V3().crossVectors( aim, Math.abs( aim.y ) > 0.9 ? new V3( 1, 0, 0 ) : new V3( 0, 1, 0 ) ).normalize();
		const up = new V3().crossVectors( right, aim );
		const l = shadowed( new THREE.SpotLight( a.color ?? 0xffffff, ( a.intensity ?? 4 ) * a.width * a.height, 0, 1.38, 1, 2 ), shadowMapSize / 2 );
		l.shadow.camera.near = 0.05;
		return { a, l, right, up };

	} );

	let sky = null;
	if ( lights.sky ) {

		sky = shadowed( new THREE.DirectionalLight( lights.sky.color ?? 0xdde8ff, lights.sky.intensity ?? 0.6 ), shadowMapSize );
		const c = sky.shadow.camera; c.left = c.bottom = - 4; c.right = c.top = 4; c.far = 30; c.updateProjectionMatrix();

	}

	const sun = lights.sun?.light;
	const sunHome = sun?.position.clone();
	const oldEnv = scene.environmentIntensity;
	if ( envIntensity !== undefined ) scene.environmentIntensity = envIntensity;
	const oldView = camera.view ? { ...camera.view } : null;

	for ( let i = 0; i < samples; i ++ ) {

		const h = ( b, o = 0 ) => ( halton( i + 1, b ) + o ) % 1;
		if ( sun ) {

			const dir = sunHome.clone().sub( sun.target.position ), dist = dir.length(); dir.normalize();
			const s = new V3().crossVectors( dir, Math.abs( dir.y ) > 0.9 ? new V3( 1, 0, 0 ) : new V3( 0, 1, 0 ) ).normalize(), t = new V3().crossVectors( dir, s );
			const r = ( lights.sun.radius ?? 0.03 ) * Math.sqrt( h( 5 ) ), th = h( 7 ) * Math.PI * 2;
			sun.position.copy( dir.addScaledVector( s, r * Math.cos( th ) ).addScaledVector( t, r * Math.sin( th ) ).normalize().multiplyScalar( dist ).add( sun.target.position ) );

		}

		areas.forEach( ( { a, l, right, up }, k ) => {

			l.position.copy( a.position ).addScaledVector( right, ( h( 2, k * 0.37 ) - 0.5 ) * a.width ).addScaledVector( up, ( h( 3, k * 0.61 ) - 0.5 ) * a.height );
			l.target.position.copy( l.position ).add( a.target ).sub( a.position );

		} );
		if ( sky ) {

			const o = lights.sky, r = Math.sqrt( h( 11 ) ), th = h( 13 ) * Math.PI * 2; // cosine weighted
			const aim = o.target ?? new V3();
			sky.target.position.copy( aim );
			sky.position.set( r * Math.cos( th ), Math.sqrt( 1 - r * r ), r * Math.sin( th ) ).multiplyScalar( o.distance ?? 10 ).add( aim );

		}

		camera.setViewOffset( size.x, size.y, h( 2 ) - 0.5, h( 3 ) - 0.5, size.x, size.y );
		renderer.setRenderTarget( frame );
		renderer.render( scene, camera );
		blend.uniforms.a.value = prev.texture; blend.uniforms.b.value = frame.texture; blend.uniforms.k.value = 1 / ( i + 1 );
		quad.material = blend;
		renderer.setRenderTarget( next );
		renderer.render( quad, quadCam );
		[ prev, next ] = [ next, prev ];
		onProgress?.( ( i + 1 ) / samples );
		if ( i % 2 === 1 ) { renderer.getContext().finish(); await new Promise( ( r ) => setTimeout( r, 0 ) ); }

	}

	show.uniforms.a.value = prev.texture; quad.material = show;
	renderer.setRenderTarget( null );
	renderer.render( quad, quadCam );

	if ( sun ) sun.position.copy( sunHome );
	scene.environmentIntensity = oldEnv;
	if ( oldView && oldView.enabled ) camera.setViewOffset( oldView.fullWidth, oldView.fullHeight, oldView.offsetX, oldView.offsetY, oldView.width, oldView.height ); else camera.clearViewOffset();
	for ( const l of temp ) { scene.remove( l, l.target ); l.dispose(); }
	for ( const r of [ frame, prev, next ] ) r.dispose();
	blend.dispose(); show.dispose(); quad.geometry.dispose();

}
