/**
 * realism-plants.js  (part of the makelifelike skill)
 *
 * Procedural leaves, flowers and plants in real metres. Tested with three r188, WebGLRenderer only.
 * Needs scene.environment (envFromSky / envFromHDR from realism-kit.js) and one sun (addSun).
 * Back light through leaves and petals is added to the DirectionalLight in the material itself
 * (shadowed by the shadow map like the rest of the light).
 *
 * Exports
 *   createLeafMaterial(o)  shape, age 0..1, color, translucency, serrate, seed
 *   createLeafGeometry(o)  shape, length, width, cup, fold, droop, twist, wave, seed
 *   createLeaf(o)          one Mesh: material options + geometry options
 *   createFlower(o)        preset 'rose' | 'marigold' | 'hibiscus' | 'daisy', or petals, layers, radius, color
 *   createPlant(o)         type 'monstera' | 'rose' | 'hibiscus' | 'marigold' | 'daisy' | 'pothos' |
 *                          'peacelily' | 'palmate' | 'grass'; pot, seed, scale
 *   LEAF_SHAPES, FLOWER_PRESETS, PLANT_TYPES
 * Plants grow along +Y from the origin (ground or pot base). Flowers face +Y. Leaves lie along +Z, face +Y.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PI = Math.PI, GOLDEN = 2.399963229728653, V = ( x = 0, y = 0, z = 0 ) => new THREE.Vector3( x, y, z );
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, smooth = THREE.MathUtils.smoothstep;

function rng( seed ) {

	let a = ( seed * 2654435761 ) >>> 0;
	return () => {

		a = ( a + 0x6D2B79F5 ) | 0;
		let t = Math.imul( a ^ ( a >>> 15 ), 1 | a );
		t = ( t + Math.imul( t ^ ( t >>> 7 ), 61 | t ) ) ^ t;
		return ( ( t ^ ( t >>> 14 ) ) >>> 0 ) / 4294967296;

	};

}
const range = ( R, a, b ) => a + ( b - a ) * R();

/* ------------------------------------------------------------------ */
/* Outlines. u in [-0.5,0.5] across, v in [0,1] along; v0 = petiole.    */
/* ------------------------------------------------------------------ */
function halfOutline( fn, n = 90 ) {

	const r = [], l = [];
	for ( let i = 0; i <= n; i ++ ) {

		const t = i / n, w = Math.max( 0, fn( t ) );
		r.push( [ w, t ] );
		l.push( [ - w, t ] );

	}

	return r.concat( l.reverse() );

}

function heartPoints( spread ) {

	const right = [ [ 0, 0.2 ], [ 0.08, 0.09 ], [ 0.2, 0.015 ], [ 0.34, 0.035 ], [ 0.45, 0.13 ], [ 0.495, 0.28 ], [ 0.48, 0.44 ], [ 0.42, 0.6 ], [ 0.31, 0.74 ], [ 0.18, 0.86 ], [ 0.07, 0.94 ], [ 0, 1 ] ];
	const c = new THREE.SplineCurve( right.map( p => new THREE.Vector2( p[ 0 ] * spread, p[ 1 ] ) ) );
	const pts = c.getPoints( 120 ).map( p => [ Math.max( 0, p.x ), p.y ] );
	return pts.concat( pts.slice().reverse().map( p => [ - p[ 0 ], p[ 1 ] ] ) );

}

const PALM_LOBES = [ [ - 125, 0.5 ], [ - 68, 0.78 ], [ 0, 1 ], [ 68, 0.78 ], [ 125, 0.5 ] ];

function palmatePoints( v0, asp ) {

	const L = 1 - v0, pts = [];
	const add = ( deg, r ) => {

		const a = deg * PI / 180;
		pts.push( [ Math.sin( a ) * r * L / asp, v0 + Math.cos( a ) * r * L ] );

	};

	add( - 180, 0.06 );
	add( - 158, 0.28 );
	for ( let i = 0; i < PALM_LOBES.length; i ++ ) {

		const [ a, r ] = PALM_LOBES[ i ];
		add( a - 17, r * 0.66 );
		add( a - 9, r * 0.77 );
		add( a - 5, r * 0.84 );
		add( a, r );
		add( a + 5, r * 0.84 );
		add( a + 9, r * 0.77 );
		add( a + 17, r * 0.66 );
		if ( i < PALM_LOBES.length - 1 ) add( ( a + PALM_LOBES[ i + 1 ][ 0 ] ) / 2, Math.min( r, PALM_LOBES[ i + 1 ][ 1 ] ) * 0.48 );

	}

	add( 158, 0.28 );
	return pts;

}

export const LEAF_SHAPES = {
	ovate: { aspect: 0.62, v0: 0.02, veins: 7, outline: () => halfOutline( t => 0.485 * Math.pow( Math.sin( PI * Math.pow( t, 0.72 ) ), 0.85 ) * ( 1 - 0.18 * smooth( t, 0.82, 0.93 ) * ( 1 - smooth( t, 0.93, 1 ) ) ) ) },
	lanceolate: { aspect: 0.27, v0: 0.02, veins: 11, outline: () => halfOutline( t => 0.48 * Math.pow( Math.sin( PI * Math.pow( t, 0.78 ) ), 1.05 ) ) },
	heart: { aspect: 0.8, v0: 0.2, veins: 5, outline: () => heartPoints( 1 ) },
	palmate: { aspect: 1.15, v0: 0.3, veins: 5, outline: () => palmatePoints( 0.3, 1.15 ) },
	monstera: { aspect: 0.92, v0: 0.17, veins: 8, outline: () => heartPoints( 1 ) },
	blade: { aspect: 0.06, v0: 0, veins: 0, outline: () => halfOutline( t => 0.46 * ( 1 - Math.pow( t, 2.6 ) ) * ( 0.75 + 0.25 * smooth( t, 0, 0.15 ) ) ) },
	// petal shapes
	petalRound: { aspect: 0.95, v0: 0, veins: 0, petal: true, outline: () => halfOutline( t => t < 0.62 ? 0.49 * Math.pow( Math.sin( ( 0.1 + 0.9 * t / 0.62 ) * PI / 2 ), 1.3 ) : 0.49 * Math.sqrt( Math.max( 0, 1 - Math.pow( ( t - 0.62 ) / 0.375, 2 ) ) ) ) },
	petalNarrow: { aspect: 0.22, v0: 0, veins: 0, petal: true, outline: () => halfOutline( t => 0.46 * Math.pow( Math.sin( PI * ( 0.08 + 0.9 * Math.pow( t, 1.1 ) ) ), 0.6 ) * ( t > 0.985 ? 0 : 1 ) ) },
	petalRuffle: { aspect: 0.8, v0: 0, veins: 0, petal: true, outline: () => halfOutline( t => t > 0.96 ? 0.3 : 0.47 * Math.pow( t, 0.6 ) * ( 1 - 0.35 * smooth( t, 0.82, 1 ) ) + 0.015 * Math.sin( t * 55 ) ) }
};

/* ------------------------------------------------------------------ */
/* Textures                                                             */
/* ------------------------------------------------------------------ */
function canvas( w, h ) {

	const c = document.createElement( 'canvas' );
	c.width = w;
	c.height = h;
	c.getContext( '2d', { willReadFrequently: true } ); // CPU canvas: far faster for per-pixel work
	return c;

}

// Soft random blotches: a tiny random canvas scaled up and composited.
function blotches( ctx, W, H, R, cells, colorA, colorB, alpha ) {

	const n = canvas( cells, Math.max( 2, Math.round( cells * H / W ) ) ), g = n.getContext( '2d' );
	for ( let y = 0; y < n.height; y ++ ) for ( let x = 0; x < n.width; x ++ ) {

		const r = R();
		g.globalAlpha = Math.abs( r - 0.5 ) * 2;
		g.fillStyle = r < 0.5 ? colorA : colorB;
		g.fillRect( x, y, 1, 1 );

	}

	ctx.save();
	ctx.globalAlpha = alpha;
	ctx.imageSmoothingQuality = 'high';
	ctx.drawImage( n, 0, 0, W, H );
	ctx.restore();

}

// Tapered vein along a quadratic curve.
function vein( ctx, a, c, b, w0, w1, style ) {

	ctx.strokeStyle = style;
	ctx.lineCap = 'round';
	let px = a[ 0 ], py = a[ 1 ];
	const N = 18;
	for ( let i = 1; i <= N; i ++ ) {

		const t = i / N, s = 1 - t;
		const x = s * s * a[ 0 ] + 2 * s * t * c[ 0 ] + t * t * b[ 0 ], y = s * s * a[ 1 ] + 2 * s * t * c[ 1 ] + t * t * b[ 1 ];
		ctx.lineWidth = lerp( w0, w1, t );
		ctx.beginPath();
		ctx.moveTo( px, py );
		ctx.lineTo( x, y );
		ctx.stroke();
		px = x;
		py = y;

	}

}

// Half width of an outline at height v (right side).
function widthAt( pts, v ) {

	let m = 0;
	for ( let i = 0; i < pts.length; i ++ ) {

		const a = pts[ i ], b = pts[ ( i + 1 ) % pts.length ];
		if ( ( a[ 1 ] - v ) * ( b[ 1 ] - v ) <= 0 && a[ 1 ] !== b[ 1 ] ) {

			const x = a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * ( v - a[ 1 ] ) / ( b[ 1 ] - a[ 1 ] );
			if ( x > m ) m = x;

		}

	}

	return m;

}

// List of veins as [start, control, end, relative width], in uv coordinates.
function veinList( shape, S, pts, R ) {

	const list = [], v0 = S.v0, L = 1 - v0;
	if ( shape === 'palmate' ) {

		for ( const [ deg, r ] of PALM_LOBES ) {

			const a = deg * PI / 180, tip = [ Math.sin( a ) * r * L / S.aspect * 0.93, v0 + Math.cos( a ) * r * L * 0.93 ];
			list.push( [ [ 0, v0 ], [ tip[ 0 ] * 0.45, lerp( v0, tip[ 1 ], 0.52 ) ], tip, 0.85 ] );
			for ( let k = 1; k <= 5; k ++ ) for ( const side of [ - 1, 1 ] ) {

				const t = k / 6.5 + 0.08 + 0.02 * side, s = [ tip[ 0 ] * t, lerp( v0, tip[ 1 ], t ) ];
				const b = a + side * 0.62, len = r * L * 0.24 * ( 1 - t * 0.6 );
				list.push( [ s, [ s[ 0 ] + Math.sin( b ) * len * 0.5 / S.aspect, s[ 1 ] + Math.cos( b ) * len * 0.5 ], [ s[ 0 ] + Math.sin( b - side * 0.15 ) * len / S.aspect, s[ 1 ] + Math.cos( b - side * 0.15 ) * len ], 0.3 ] );

			}

		}

		return list;

	}

	list.push( [ [ 0, v0 ], [ 0.012 * ( R() - 0.5 ), v0 + L * 0.5 ], [ 0, 0.985 ], 1 ] );
	if ( shape === 'heart' || shape === 'monstera' ) for ( const side of [ - 1, 1 ] ) {

		list.push( [ [ 0, v0 ], [ side * 0.22, v0 + 0.01 ], [ side * 0.34, 0.09 ], 0.5 ] );

	}

	const n = S.veins;
	for ( const side of [ - 1, 1 ] ) for ( let i = 0; i < n; i ++ ) {

		const t = ( i + 0.4 + 0.25 * ( side > 0 ? R() : R() * 0.6 ) ) / ( n + 0.7 );
		const s = v0 + L * t * 0.86, rise = L * ( shape === 'lanceolate' ? 0.14 : 0.19 ) * ( 1 - t * 0.35 );
		const ev = Math.min( 0.96, s + rise ), ex = side * widthAt( pts, ev ) * 0.93;
		list.push( [ [ 0, s ], [ ex * 0.62, s + rise * 0.22 ], [ ex, ev ], 0.55 - 0.2 * t ] );

	}

	return list;

}

const texCache = new Map();

function makeMaps( o ) {

	const shape = o.shape || 'ovate', S = LEAF_SHAPES[ shape ], seed = o.seed ?? 1, age = o.age ?? 0.2;
	const key = JSON.stringify( [ shape, seed, age, o.color, o.baseColor, o.veinColor, o.serrate, o.gloss, o.res ] );
	if ( texCache.has( key ) ) return texCache.get( key );
	const R = rng( seed + 11 ), isPetal = !! S.petal;
	const H = o.res || ( isPetal ? 384 : 768 ), W = clamp( Math.round( H * S.aspect ), 96, 1024 );
	const px = ( p ) => [ ( p[ 0 ] + 0.5 ) * W, ( 1 - p[ 1 ] ) * H ];

	let pts = S.outline();
	if ( o.serrate ) {

		// saw teeth pointing to the tip
		pts = pts.map( ( p ) => {

			const t = p[ 1 ], teeth = 1 - o.serrate * 0.085 * ( 1 - ( ( t * 26 ) % 1 ) ) * ( t > 0.12 && t < 0.93 ? 1 : 0 );
			return [ p[ 0 ] * teeth, t ];

		} );

	}

	/* alpha */
	const cA = canvas( W, H ), a = cA.getContext( '2d' );
	a.fillStyle = '#000';
	a.fillRect( 0, 0, W, H );
	a.fillStyle = '#fff';
	a.beginPath();
	pts.forEach( ( p, i ) => ( i ? a.lineTo( ...px( p ) ) : a.moveTo( ...px( p ) ) ) );
	a.fill();
	if ( shape === 'monstera' ) {

		a.fillStyle = a.strokeStyle = '#000';
		for ( const side of [ - 1, 1 ] ) {

			const n = 3 + ( R() < 0.5 ? 1 : 0 );
			for ( let i = 0; i < n; i ++ ) {

				const v = 0.25 + ( i + range( R, 0.2, 0.55 ) ) * 0.6 / n, inner = side * range( R, 0.12, 0.23 );
				const gap = range( R, 0.006, 0.016 ), tipV = v - 0.035;
				a.beginPath();
				a.moveTo( ...px( [ inner, tipV ] ) );
				a.quadraticCurveTo( ...px( [ side * 0.3, v - 0.01 ] ), ...px( [ side * 0.62, v + 0.09 - gap * 2 ] ) );
				a.lineTo( ...px( [ side * 0.62, v + 0.09 + gap * 2 ] ) );
				a.quadraticCurveTo( ...px( [ side * 0.28, v + 0.02 ] ), ...px( [ inner, tipV ] ) );
				a.fill();
				if ( R() < 0.6 ) {

					const [ hx, hy ] = px( [ side * range( R, 0.04, 0.07 ), v + 0.035 ] );
					a.beginPath();
					a.ellipse( hx, hy, W * range( R, 0.012, 0.024 ), H * range( R, 0.018, 0.038 ), side * 0.75, 0, 2 * PI );
					a.fill();

				}

			}

		}

	}

	/* albedo (opaque everywhere so mipmaps never pull in a dark fringe), height, translucency */
	const col = canvas( W, H ), c = col.getContext( '2d' );
	const hgt = canvas( W, H ), h = hgt.getContext( '2d' );
	const tr = canvas( W, H ), t = tr.getContext( '2d' );
	const base = new THREE.Color( o.color ?? ( isPetal ? 0xc21f3a : 0x3d6622 ) );
	const hex = ( k ) => '#' + k.getHexString();
	const hsl = ( dh, ds, dl ) => hex( base.clone().offsetHSL( dh, ds, dl ) );
	const veinCol = o.veinColor !== undefined ? hex( new THREE.Color( o.veinColor ) ) : hex( base.clone().lerp( new THREE.Color( 0xc8d488 ), 0.5 ) );
	c.fillStyle = hex( base );
	c.fillRect( 0, 0, W, H );
	h.fillStyle = '#808080';
	h.fillRect( 0, 0, W, H );
	const roughBase = Math.round( 255 * ( isPetal ? 0.62 : 1 - ( o.gloss ?? 0.5 ) * 0.85 ) );
	t.fillStyle = `rgb(235,${ roughBase },0)`;
	t.fillRect( 0, 0, W, H );

	if ( isPetal ) {

		if ( o.baseColor !== undefined ) {

			const g = c.createLinearGradient( 0, H, 0, H * 0.45 );
			const bc = new THREE.Color( o.baseColor );
			g.addColorStop( 0, hex( bc ) );
			g.addColorStop( 0.35, hex( bc ) );
			g.addColorStop( 1, 'rgba(' + [ base.r, base.g, base.b ].map( () => 0 ) + ',0)' );
			const s = base.clone().convertLinearToSRGB();
			g.addColorStop( 1, `rgba(${ s.r * 255 | 0 },${ s.g * 255 | 0 },${ s.b * 255 | 0 },0)` );
			c.fillStyle = g;
			c.fillRect( 0, 0, W, H );

		}

		blotches( c, W, H, R, 9, hsl( - 0.012, 0, - 0.08 ), hsl( 0.012, 0, 0.09 ), 0.6 );
		// fine fan veins
		for ( let i = 0; i < 26; i ++ ) {

			const u = ( i / 25 - 0.5 ) * 0.95 + range( R, - 0.015, 0.015 );
			const a0 = px( [ u * 0.08, 0 ] ), cp = px( [ u * 0.8, 0.45 ] ), b = px( [ u, range( R, 0.7, 0.98 ) ] );
			vein( c, a0, cp, b, W * 0.008, W * 0.002, i % 2 ? 'rgba(255,230,230,0.16)' : 'rgba(60,0,20,0.2)' );
			vein( h, a0, cp, b, W * 0.014, W * 0.003, 'rgba(40,40,40,0.45)' );

		}

	} else {

		blotches( c, W, H, R, 5, hsl( 0.015, - 0.05, - 0.06 ), hsl( - 0.015, 0.03, 0.06 ), 0.75 );
		blotches( c, W, H, R, 24, hsl( 0, 0, - 0.05 ), hsl( - 0.02, 0, 0.05 ), 0.5 );
		blotches( c, W, H, R, 120, hsl( 0, 0, - 0.06 ), hsl( 0, 0, 0.06 ), 0.45 );
		if ( shape === 'blade' ) {

			for ( let i = - 5; i <= 5; i ++ ) {

				const u = i / 11, style = i === 0 ? veinCol : 'rgba(190,215,120,0.3)';
				vein( c, px( [ u, 0 ] ), px( [ u, 0.5 ] ), px( [ u * 0.15, 1 ] ), W * ( i ? 0.025 : 0.09 ), 1, style );
				vein( h, px( [ u, 0 ] ), px( [ u, 0.5 ] ), px( [ u * 0.15, 1 ] ), W * 0.05, 1, i ? '#989898' : '#404040' );

			}

		} else {

			const veins = veinList( shape, S, pts, R ), U = H / 1024;
			// canvas filters cost one full-size pass per draw call: draw on a layer, then blur the layer once
			const layer = ( blur, alpha, draw ) => {

				const l = canvas( W, H );
				draw( l.getContext( '2d' ) );
				h.filter = `blur(${ blur * U }px)`;
				h.globalAlpha = alpha;
				h.drawImage( l, 0, 0 );
				h.globalAlpha = 1;
				h.filter = 'none';

			};

			// blade puffs up between veins: veins are grooves on the upper face
			layer( 5, 0.75, g => {

				for ( const [ p0, p1, p2, w ] of veins ) vein( g, px( p0 ), px( p1 ), px( p2 ), 30 * w * U, 7 * U, '#141414' );

			} );
			// reticulate network
			layer( 1.2, 0.4, g => {

				for ( let i = 0; i < 1700; i ++ ) {

					const x = R() * W, y = R() * H, ang = R() * 2 * PI, l = range( R, 8, 30 ) * U;
					const m = [ x + Math.cos( ang ) * l * 0.5 + range( R, - 6, 6 ) * U, y + Math.sin( ang ) * l * 0.5 ], e = [ x + Math.cos( ang ) * l, y + Math.sin( ang ) * l ];
					g.strokeStyle = c.strokeStyle = 'rgba(205,225,130,0.13)';
					g.strokeStyle = '#282828';
					g.lineWidth = 2 * U;
					c.lineWidth = 1.2 * U;
					for ( const q of [ g, c ] ) {

						q.beginPath();
						q.moveTo( x, y );
						q.quadraticCurveTo( m[ 0 ], m[ 1 ], e[ 0 ], e[ 1 ] );
						q.stroke();

					}

				}

			} );
			for ( const [ p0, p1, p2, w ] of veins ) {

				c.globalAlpha = w > 0.7 ? 0.9 : 0.55;
				vein( c, px( p0 ), px( p1 ), px( p2 ), 13 * w * w * U + 2 * U, 1.2 * U, veinCol );
				c.globalAlpha = 1;
				vein( t, px( p0 ), px( p1 ), px( p2 ), 22 * w * U, 3 * U, `rgba(70,${ roughBase },0,0.75)` );

			}

		}

		// age: yellow patches, browned margin, necrotic spots, insect nicks
		if ( age > 0.3 ) {

			const k = ( age - 0.3 ) / 0.7;
			for ( let i = 0; i < 4 + k * 10; i ++ ) {

				const side = R() < 0.5 ? - 1 : 1, v = range( R, 0.15, 0.97 );
				const [ x, y ] = px( [ side * widthAt( pts, v ) * range( R, 0.75, 1.05 ), v ] ), r = W * range( R, 0.08, 0.3 ) * k;
				const g = c.createRadialGradient( x, y, 0, x, y, r );
				g.addColorStop( 0, `rgba(196,170,40,${ 0.9 * k })` );
				g.addColorStop( 1, 'rgba(196,170,40,0)' );
				c.fillStyle = g;
				c.fillRect( x - r, y - r, 2 * r, 2 * r );
				if ( R() < k ) {

					c.fillStyle = 'rgba(105,66,26,0.85)';
					c.beginPath();
					c.ellipse( x, y, r * 0.18, r * 0.28, R() * PI, 0, 2 * PI );
					c.fill();

				}

			}

		}

		for ( let i = 0; i < 25 + age * 120; i ++ ) {

			c.fillStyle = R() < 0.6 ? 'rgba(90,70,25,0.35)' : 'rgba(215,220,160,0.3)';
			c.beginPath();
			c.arc( R() * W, R() * H, range( R, 0.7, 2.6 ) * H / 1024, 0, 2 * PI );
			c.fill();

		}

	}

	/* normal map from height */
	const hd = h.getImageData( 0, 0, W, H ).data, nrm = canvas( W, H ), nx = nrm.getContext( '2d' ), img = nx.createImageData( W, H );
	const strength = ( isPetal ? 3 : 5 ) * H / 1024;
	const at = ( x, y ) => hd[ ( clamp( y, 0, H - 1 ) * W + clamp( x, 0, W - 1 ) ) * 4 ] / 255;
	for ( let y = 0; y < H; y ++ ) for ( let x = 0; x < W; x ++ ) {

		const dx = ( at( x + 2, y ) - at( x - 2, y ) ) * strength, dy = ( at( x, y + 2 ) - at( x, y - 2 ) ) * strength;
		const l = Math.hypot( dx, dy, 1 ), i = ( y * W + x ) * 4;
		img.data[ i ] = ( - dx / l * 0.5 + 0.5 ) * 255;
		img.data[ i + 1 ] = ( dy / l * 0.5 + 0.5 ) * 255;
		img.data[ i + 2 ] = ( 1 / l * 0.5 + 0.5 ) * 255;
		img.data[ i + 3 ] = 255;

	}

	nx.putImageData( img, 0, 0 );
	const tex = ( cv, srgb ) => {

		const x = new THREE.CanvasTexture( cv );
		x.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
		x.anisotropy = 8;
		return x;

	};

	const maps = { map: tex( col, true ), alphaMap: tex( cA, false ), normalMap: tex( nrm, false ), roughnessMap: tex( tr, false ) };
	texCache.set( key, maps );
	return maps;

}

/* ------------------------------------------------------------------ */
/* Material                                                             */
/* ------------------------------------------------------------------ */
/**
 * @param {object} [o]
 * @param {string} [o.shape='ovate']  key of LEAF_SHAPES
 * @param {number} [o.age=0.2]        0 fresh, 1 yellowing with brown spots
 * @param {number} [o.translucency=0.9] back light passing through
 * @param {number} [o.gloss=0.5]      waxy leaves 0.7, matte hairy leaves 0.2
 */
export function createLeafMaterial( o = {} ) {

	const petal = !! LEAF_SHAPES[ o.shape || 'ovate' ].petal;
	const maps = makeMaps( o );
	const m = new THREE.MeshPhysicalMaterial( {
		...maps, roughness: 1, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.5, alphaToCoverage: true,
		specularIntensity: petal ? 0.25 : 0.6, envMapIntensity: 1
	} );
	const uniforms = {
		leafTrans: { value: o.translucency ?? ( petal ? 0.7 : 0.9 ) },
		leafTransTint: { value: petal ? new THREE.Color( 1.1, 0.9, 0.9 ) : new THREE.Color( 1.7, 2.1, 0.5 ) },
		leafUnder: { value: petal ? 0 : 1 }
	};
	m.userData.leaf = uniforms;
	m.onBeforeCompile = ( sh ) => {

		Object.assign( sh.uniforms, uniforms );
		sh.fragmentShader = sh.fragmentShader
			.replace( '#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
uniform float leafTrans; uniform vec3 leafTransTint; uniform float leafUnder;
float leafThin = 1.0;
void RE_Direct_Leaf( const in IncidentLight directLight, const in vec3 gp, const in vec3 gn, const in vec3 gv, const in vec3 gcn, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	RE_Direct_Physical( directLight, gp, gn, gv, gcn, material, reflectedLight );
	float back = saturate( dot( - gn, directLight.direction ) );
	float glow = pow( saturate( dot( - gv, directLight.direction ) ), 4.0 );
	reflectedLight.directDiffuse += directLight.color * material.diffuseContribution * leafTransTint * ( back * ( 0.55 + 0.9 * glow ) * leafThin * leafTrans * RECIPROCAL_PI );
}
#undef RE_Direct
#define RE_Direct RE_Direct_Leaf` )
			// underside: paler, greyer, matte
			.replace( '#include <color_fragment>', `#include <color_fragment>
if ( ! gl_FrontFacing ) diffuseColor.rgb = mix( diffuseColor.rgb, vec3( dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ) ) * vec3( 1.15, 1.3, 0.9 ), 0.45 * leafUnder );` )
			.replace( '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
leafThin = texelRoughness.r;
if ( ! gl_FrontFacing ) roughnessFactor = mix( roughnessFactor, 0.85, leafUnder );` );

	};

	m.customProgramCacheKey = () => 'leaf';
	return m;

}

/* ------------------------------------------------------------------ */
/* Geometry                                                             */
/* ------------------------------------------------------------------ */
/**
 * @param {number} [o.length=0.1] metres, petiole-side edge to tip
 * @param {number} [o.cup=0.15]   edges lifted (+) or rolled under (-), fraction of width
 * @param {number} [o.fold=0.1]   V fold along the midrib
 * @param {number} [o.droop=0.5]  radians the tip bends down
 * @param {number} [o.twist=0]    radians of twist at the tip
 * @param {number} [o.wave=0.04]  wavy margin, fraction of width
 */
export function createLeafGeometry( o = {} ) {

	const S = LEAF_SHAPES[ o.shape || 'ovate' ], L = o.length ?? 0.1, Wd = o.width ?? L * S.aspect, R = rng( ( o.seed ?? 1 ) + 5 );
	const nx = o.segments ?? ( S.petal ? 8 : 12 ), ny = Math.round( nx * 1.5 );
	const cup = o.cup ?? 0.15, fold = o.fold ?? 0.1, droop = o.droop ?? 0.5, twist = o.twist ?? 0, wave = o.wave ?? 0.04;
	const ph = R() * 6.3, ph2 = R() * 6.3;
	const mid = [];
	let y = 0, z = 0;
	for ( let j = 0; j <= ny; j ++ ) {

		const t = j / ny - S.v0, th = - droop * Math.pow( Math.max( 0, t / ( 1 - S.v0 ) ), 1.6 );
		if ( j > 0 ) {

			y += Math.sin( th ) * L / ny;
			z += Math.cos( th ) * L / ny;

		}

		mid.push( { y, z, th } );

	}

	const j0 = Math.round( S.v0 * ny ), y0 = mid[ j0 ].y, z0 = mid[ j0 ].z;
	const pos = [], uv = [], idx = [];
	for ( let j = 0; j <= ny; j ++ ) for ( let i = 0; i <= nx; i ++ ) {

		const u = i / nx - 0.5, v = j / ny, e = 2 * u, M = mid[ j ];
		let h = Wd * ( cup * e * e * 0.5 + fold * Math.abs( u ) );
		h += Wd * wave * ( e * e * Math.sin( v * 17 + ph + ( u > 0 ? 2 : 0 ) ) + 0.6 * Math.sin( v * 7 + ph2 + u * 6 ) * Math.abs( e ) );
		const tw = twist * v, x = u * Wd;
		const xr = x * Math.cos( tw ) - h * Math.sin( tw ), hr = x * Math.sin( tw ) + h * Math.cos( tw );
		pos.push( xr, M.y - y0 + Math.cos( M.th ) * hr, M.z - z0 - Math.sin( M.th ) * hr );
		uv.push( i / nx, v );

	}

	for ( let j = 0; j < ny; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		const a = j * ( nx + 1 ) + i, b = a + nx + 1;
		idx.push( a, b, a + 1, b, b + 1, a + 1 );

	}

	const g = new THREE.BufferGeometry();
	g.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) );
	g.setAttribute( 'uv', new THREE.Float32BufferAttribute( uv, 2 ) );
	g.setIndex( idx );
	g.computeVertexNormals();
	return g;

}

export function createLeaf( o = {} ) {

	const m = new THREE.Mesh( createLeafGeometry( o ), createLeafMaterial( o ) );
	m.castShadow = m.receiveShadow = true;
	return m;

}

/* ------------------------------------------------------------------ */
/* Instancing helper and stems                                          */
/* ------------------------------------------------------------------ */
class Batch {

	constructor() {

		this.map = new Map();

	}

	add( geo, mat, matrix, color ) {

		const k = geo.uuid + mat.uuid;
		if ( ! this.map.has( k ) ) this.map.set( k, { geo, mat, list: [] } );
		this.map.get( k ).list.push( [ matrix, color || new THREE.Color( 1, 1, 1 ) ] );

	}

	build( group ) {

		for ( const { geo, mat, list } of this.map.values() ) {

			const im = new THREE.InstancedMesh( geo, mat, list.length );
			list.forEach( ( [ m, c ], i ) => {

				im.setMatrixAt( i, m );
				im.setColorAt( i, c );

			} );
			im.castShadow = im.receiveShadow = true;
			im.computeBoundingSphere();
			group.add( im );

		}

	}

}

const UP = V( 0, 1, 0 );

// Matrix that puts a leaf (along +Z, face +Y) at p, pointing along dir, face as close to `face` as possible.
function orient( p, dir, roll = 0, scale = 1, face = UP ) {

	const z = dir.clone().normalize();
	let x = V().crossVectors( face, z );
	if ( x.lengthSq() < 1e-6 ) x.set( 1, 0, 0 );
	x.normalize();
	const y = V().crossVectors( z, x );
	const m = new THREE.Matrix4().makeBasis( x, y, z ).multiply( new THREE.Matrix4().makeRotationZ( roll ) );
	m.scale( V( scale, scale, scale ) );
	m.setPosition( p );
	return m;

}

const dirFrom = ( azimuth, elevation ) => V( Math.sin( azimuth ) * Math.cos( elevation ), Math.sin( elevation ), Math.cos( azimuth ) * Math.cos( elevation ) );

function tint( R, amount = 1 ) {

	const v = 1 + ( R() - 0.5 ) * 0.34 * amount, warm = ( R() - 0.5 ) * 0.22 * amount;
	return new THREE.Color( v * ( 1 + warm ), v, v * ( 1 - warm * 0.6 ) );

}

// Tapered tube with slight colour noise, returned as geometry for merging.
function tube( points, r0, r1, color, R, radial = 7, segments = 14 ) {

	const curve = new THREE.CatmullRomCurve3( points );
	const fr = curve.computeFrenetFrames( segments, false );
	const pos = [], nor = [], col = [], uv = [], idx = [];
	const c = new THREE.Color( color );
	for ( let i = 0; i <= segments; i ++ ) {

		const t = i / segments, p = curve.getPointAt( t ), r = lerp( r0, r1, t );
		const k = 1 + ( R() - 0.5 ) * 0.3;
		for ( let j = 0; j <= radial; j ++ ) {

			const a = j / radial * 2 * PI;
			const n = fr.normals[ i ].clone().multiplyScalar( Math.cos( a ) ).addScaledVector( fr.binormals[ i ], Math.sin( a ) );
			pos.push( p.x + n.x * r, p.y + n.y * r, p.z + n.z * r );
			nor.push( n.x, n.y, n.z );
			col.push( c.r * k, c.g * k, c.b * k );
			uv.push( j / radial, t );

		}

	}

	for ( let i = 0; i < segments; i ++ ) for ( let j = 0; j < radial; j ++ ) {

		const a = i * ( radial + 1 ) + j, b = a + radial + 1;
		idx.push( a, a + 1, b, b, a + 1, b + 1 );

	}

	const g = new THREE.BufferGeometry();
	g.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) );
	g.setAttribute( 'normal', new THREE.Float32BufferAttribute( nor, 3 ) );
	g.setAttribute( 'color', new THREE.Float32BufferAttribute( col, 3 ) );
	g.setAttribute( 'uv', new THREE.Float32BufferAttribute( uv, 2 ) );
	g.setIndex( idx );
	return g;

}

function stemsMesh( list, roughness = 0.6 ) {

	if ( ! list.length ) return null;
	const m = new THREE.Mesh( mergeGeometries( list ), new THREE.MeshStandardMaterial( { vertexColors: true, roughness } ) );
	m.castShadow = m.receiveShadow = true;
	return m;

}

/* ------------------------------------------------------------------ */
/* Flowers                                                              */
/* ------------------------------------------------------------------ */
export const FLOWER_PRESETS = {
	rose: { radius: 0.052, color: 0xc2142f, baseColor: 0x8c0a22, sepals: 5 },
	marigold: { radius: 0.033, color: 0xf2920c, baseColor: 0xc25405, sepals: 8 },
	hibiscus: { radius: 0.075, color: 0xdb2b2f, baseColor: 0x560316, sepals: 5 },
	daisy: { radius: 0.024, color: 0xf1efe6, baseColor: 0xdfe0c0, sepals: 10 }
};

/**
 * @param {object} [o]  preset, seed, radius (m), color, baseColor, centreColor, petals (per layer), layers,
 *                      open 0..1 (bud to fully open)
 */
export function createFlower( o = {} ) {

	const preset = o.preset || ( o.petals ? 'custom' : 'daisy' );
	const P = { ...( FLOWER_PRESETS[ preset ] || { radius: 0.035, color: 0xd9548c, sepals: 5 } ), ...o };
	const R = rng( o.seed ?? 3 ), r = P.radius, open = o.open ?? 1;
	const group = new THREE.Group(), batch = new Batch();
	const shape = { rose: 'petalRound', hibiscus: 'petalRound', marigold: 'petalRuffle', daisy: 'petalNarrow' }[ preset ] || 'petalRound';
	const mat = createLeafMaterial( { shape, color: P.color, baseColor: P.baseColor, seed: ( o.seed ?? 3 ) % 3, res: preset === 'hibiscus' ? 768 : 384 } );

	// one ring of petals: elevation is the angle of the petal above the flower plane
	const ring = ( n, len, width, elev, geoOpt, offset, y = 0, inset = 0, shade = 1 ) => {

		const geos = [ 0, 1, 2 ].map( k => createLeafGeometry( { shape, length: len, width, seed: k * 7 + n, fold: 0, ...geoOpt } ) );
		for ( let i = 0; i < n; i ++ ) {

			const a = offset + i / n * 2 * PI + range( R, - 0.1, 0.1 );
			const e = elev + range( R, - 0.1, 0.1 );
			const d = dirFrom( a, e ), radial = V( Math.sin( a ), 0, Math.cos( a ) );
			const face = V( - radial.x * Math.sin( e ), Math.cos( e ), - radial.z * Math.sin( e ) ); // upper face looks to the centre
			const p = radial.clone().multiplyScalar( inset ).setY( y + range( R, - 0.03, 0.03 ) * r );
			batch.add( geos[ i % 3 ], mat, orient( p, d, range( R, - 0.12, 0.12 ), range( R, 0.9, 1.08 ), face ), tint( R, 0.45 ).multiplyScalar( shade ) );

		}

	};

	if ( preset === 'rose' ) {

		const c = 1 - open * 0.999;
		ring( 5, r * 1.1, r * 1.25, 0.3 + c * 1.0, { cup: 0.6, droop: 0.4, wave: 0.035 }, 0.2, 0 );
		ring( 6, r * 1.1, r * 1.15, 0.72 + c * 0.65, { cup: 0.9, droop: 0.2, wave: 0.03 }, 0.75, r * 0.04 );
		ring( 6, r * 1.05, r * 1.0, 1.05 + c * 0.4, { cup: 1.0, droop: 0.05, wave: 0.02 }, 1.3, r * 0.07, r * 0.06, 0.82 );
		ring( 5, r * 0.95, r * 0.85, 1.25, { cup: 1.25, droop: - 0.2 }, 1.9, r * 0.1, r * 0.07, 0.7 );
		ring( 4, r * 0.82, r * 0.7, 1.38, { cup: 1.5, droop: - 0.35 }, 2.5, r * 0.12, r * 0.06, 0.62 );
		// spiralled heart of the bloom
		for ( let i = 0; i < 9; i ++ ) {

			const a = i * GOLDEN, k = 1 - i / 14;
			const g = createLeafGeometry( { shape, length: r * 0.66 * k + r * 0.1, width: r * 0.55 * k, cup: 1.7, droop: - 0.55, fold: 0, seed: i } );
			const radial = V( Math.sin( a ), 0, Math.cos( a ) );
			batch.add( g, mat, orient( radial.clone().multiplyScalar( r * 0.14 * k ).setY( r * 0.12 ), dirFrom( a + 0.5, 1.42 ), 0, 1, radial.clone().negate().setY( 0.2 ) ), tint( R, 0.3 ).multiplyScalar( lerp( 0.75, 0.5, i / 8 ) ) );

		}

	} else if ( preset === 'marigold' ) {

		const layers = P.layers ?? 8;
		for ( let l = 0; l < layers; l ++ ) {

			const k = l / ( layers - 1 ), n = Math.round( lerp( P.petals ?? 17, 7, k ) );
			ring( n, r * lerp( 0.98, 0.5, k ), r * lerp( 0.7, 0.45, k ), lerp( - 0.05, 1.4, k ), { cup: 0.55, wave: 0.14, droop: lerp( 0.5, - 0.2, k ) }, l * 1.7, k * r * 0.34, r * 0.1 * ( 1 - k ), lerp( 1.1, 0.8, k ) * ( l % 2 ? 0.86 : 1 ) );

		}

	} else if ( preset === 'hibiscus' ) {

		ring( P.petals ?? 5, r * 1.05, r * 1.18, 0.34 + ( 1 - open ), { cup: 0.3, droop: 0.75, wave: 0.06, twist: 0.12 }, 0.3 );
		const col = [ V( 0, 0, 0 ), V( 0.02 * r, r * 0.55, 0.08 * r ), V( 0.1 * r, r * 1.0, 0.3 * r ), V( 0.22 * r, r * 1.3, 0.5 * r ) ];
		const parts = [ tube( col, r * 0.045, r * 0.022, 0xc8433c, R ) ];
		const curve = new THREE.CatmullRomCurve3( col );
		const anther = new THREE.SphereGeometry( r * 0.03, 8, 6 ), aMat = new THREE.MeshStandardMaterial( { color: 0xf0b01a, roughness: 0.75 } );
		for ( let i = 0; i < 70; i ++ ) {

			const t = 0.55 + 0.38 * i / 70, p = curve.getPointAt( t ), a = i * GOLDEN;
			const q = p.clone().add( V( Math.cos( a ), range( R, - 0.2, 0.7 ), Math.sin( a ) ).multiplyScalar( r * range( R, 0.08, 0.15 ) ) );
			parts.push( tube( [ p, q ], r * 0.006, r * 0.005, 0xe8a060, R, 4, 1 ) );
			batch.add( anther, aMat, new THREE.Matrix4().setPosition( q ), tint( R ) );

		}

		const tip = col[ 3 ], sMat = new THREE.MeshStandardMaterial( { color: 0x9c1028, roughness: 0.95 } );
		const pad = new THREE.SphereGeometry( r * 0.045, 10, 8 );
		for ( let i = 0; i < 5; i ++ ) {

			const a = i / 5 * 2 * PI, q = tip.clone().add( V( Math.cos( a ) * r * 0.13, r * 0.14, Math.sin( a ) * r * 0.13 ) );
			parts.push( tube( [ tip, q ], r * 0.012, r * 0.009, 0xc8433c, R, 5, 2 ) );
			batch.add( pad, sMat, new THREE.Matrix4().setPosition( q ) );

		}

		group.add( stemsMesh( parts, 0.55 ) );

	} else {

		const n = P.petals ?? ( preset === 'daisy' ? 23 : 8 ), layers = P.layers ?? 2;
		for ( let l = 0; l < layers; l ++ ) ring( n, r * ( 1 - l * 0.08 ), preset === 'daisy' ? r * 0.21 : r * 0.75, 0.08 + l * 0.14 + ( 1 - open ) * 1.3, { cup: 0.35, droop: 0.3, wave: 0.02 }, l * PI / n, l * r * 0.04, r * 0.12 );

		const cr = r * ( preset === 'daisy' ? 0.34 : 0.2 );
		const floret = new THREE.SphereGeometry( cr * 0.11, 6, 5 );
		const fMat = new THREE.MeshStandardMaterial( { color: P.centreColor ?? 0xe0a205, roughness: 0.8 } );
		for ( let i = 0; i < 110; i ++ ) {

			const k = Math.sqrt( ( i + 0.5 ) / 110 ), a = i * GOLDEN;
			const p = V( Math.cos( a ) * k * cr, r * 0.07 + cr * 0.45 * ( 1 - k * k ), Math.sin( a ) * k * cr );
			const col = new THREE.Color( 1, 1, 1 ).multiplyScalar( lerp( 0.7, 1.1, k ) * range( R, 0.85, 1.15 ) );
			batch.add( floret, fMat, new THREE.Matrix4().makeScale( 1, 1.3, 1 ).setPosition( p ), col );

		}

	}

	// calyx
	const sepalMat = createLeafMaterial( { shape: 'lanceolate', color: 0x466b25, seed: 8, res: 256, translucency: 0.5 } );
	const sg = createLeafGeometry( { shape: 'lanceolate', length: r * 0.85, width: r * 0.28, cup: 0.6, droop: 0.5, segments: 6 } );
	for ( let i = 0; i < ( P.sepals ?? 5 ); i ++ ) {

		const a = i / ( P.sepals ?? 5 ) * 2 * PI + 0.4;
		batch.add( sg, sepalMat, orient( V( 0, - r * 0.04, 0 ), dirFrom( a, preset === 'hibiscus' ? - 0.12 : - 0.15 ) ), tint( R, 0.5 ) );

	}

	const hip = new THREE.Mesh( new THREE.SphereGeometry( r * 0.17, 12, 8 ), new THREE.MeshStandardMaterial( { color: 0x49682a, roughness: 0.6 } ) );
	hip.position.y = - r * 0.13;
	hip.scale.y = 1.25;
	hip.castShadow = hip.receiveShadow = true;
	group.add( hip );
	batch.build( group );
	group.userData.radius = r;
	return group;

}

/* ------------------------------------------------------------------ */
/* Pot                                                                  */
/* ------------------------------------------------------------------ */
function createPot( radius, height, color, R ) {

	const g = new THREE.Group();
	const profile = [ [ 0, 0 ], [ 0.68, 0 ], [ 0.72, 0.02 ], [ 0.93, 0.84 ], [ 1.02, 0.85 ], [ 1.04, 0.88 ], [ 1.04, 0.98 ], [ 1.01, 1 ], [ 0.94, 1 ], [ 0.91, 0.98 ], [ 0.89, 0.86 ] ].map( p => new THREE.Vector2( p[ 0 ] * radius, p[ 1 ] * height ) );
	const geom = new THREE.LatheGeometry( profile, 56 );
	// Lathe V follows the point index: remap it to distance along the profile so the clay texture is not stretched
	const run = [ 0 ];
	for ( let i = 1; i < profile.length; i ++ ) run.push( run[ i - 1 ] + profile[ i ].distanceTo( profile[ i - 1 ] ) );
	for ( let i = 0; i < geom.attributes.uv.count; i ++ ) geom.attributes.uv.setY( i, run[ i % profile.length ] / run[ run.length - 1 ] );
	const cv = canvas( 512, 512 ), c = cv.getContext( '2d' );
	const base = new THREE.Color( color );
	c.fillStyle = '#' + base.getHexString();
	c.fillRect( 0, 0, 512, 512 );
	const hex = ( l, s ) => '#' + base.clone().offsetHSL( 0, s, l ).getHexString();
	blotches( c, 512, 512, R, 7, hex( - 0.1, 0 ), hex( 0.12, - 0.25 ), 0.55 );
	blotches( c, 512, 512, R, 60, hex( - 0.08, 0 ), hex( 0.08, - 0.1 ), 0.5 );
	blotches( c, 512, 512, R, 256, hex( - 0.12, 0 ), hex( 0.14, 0 ), 0.45 );
	const tex = new THREE.CanvasTexture( cv );
	tex.colorSpace = THREE.SRGBColorSpace;
	tex.wrapS = THREE.RepeatWrapping;
	tex.repeat.set( 2, 1 ); // roughly square texels around and along the pot
	const pot = new THREE.Mesh( geom, new THREE.MeshStandardMaterial( { map: tex, bumpMap: tex, bumpScale: 1.2, roughness: 0.86, side: THREE.DoubleSide } ) );
	pot.castShadow = pot.receiveShadow = true;
	g.add( pot );
	const soil = new THREE.Mesh( new THREE.CircleGeometry( radius * 0.9, 40 ).rotateX( - PI / 2 ), new THREE.MeshStandardMaterial( { color: 0x1d140d, roughness: 1 } ) );
	soil.position.y = height * 0.9;
	soil.receiveShadow = true;
	g.add( soil );
	const crumbs = new THREE.InstancedMesh( new THREE.IcosahedronGeometry( 1, 0 ), new THREE.MeshStandardMaterial( { color: 0xffffff, roughness: 1, flatShading: true } ), 420 );
	const m = new THREE.Matrix4(), q = new THREE.Quaternion();
	for ( let i = 0; i < 420; i ++ ) {

		const k = Math.sqrt( R() ) * radius * 0.87, a = R() * 2 * PI, s = range( R, 0.025, 0.07 ) * radius;
		q.setFromEuler( new THREE.Euler( R() * 6, R() * 6, R() * 6 ) );
		m.compose( V( Math.cos( a ) * k, height * 0.9 + s * 0.3, Math.sin( a ) * k ), q, V( s, s * range( R, 0.4, 0.9 ), s ) );
		crumbs.setMatrixAt( i, m );
		crumbs.setColorAt( i, new THREE.Color( R() < 0.1 ? 0x8a7a63 : 0x33241a ).multiplyScalar( range( R, 0.5, 1.2 ) ) );

	}

	crumbs.castShadow = crumbs.receiveShadow = true;
	g.add( crumbs );
	return g;

}

/* ------------------------------------------------------------------ */
/* Plants                                                               */
/* ------------------------------------------------------------------ */
// Three materials (fresh, mature, old) and a few shape variants per plant, then everything is instanced.
function leafSet( shape, seed, look, geo ) {

	const col = new THREE.Color( look.color );
	const mats = [
		createLeafMaterial( { ...look, shape, seed, age: 0.05, color: col.clone().offsetHSL( - 0.03, 0.05, 0.075 ).getHex() } ),
		createLeafMaterial( { ...look, shape, seed: seed + 1, age: 0.25 } ),
		createLeafMaterial( { ...look, shape, seed: seed + 2, age: 0.8 } )
	];
	const geos = [ 0, 1, 2, 3 ].map( k => createLeafGeometry( { shape, seed: seed + k * 13, ...geo, droop: ( geo.droop ?? 0.5 ) * ( 0.6 + 0.3 * k ), twist: ( k - 1.5 ) * 0.14 } ) );
	return ( R, young ) => ( {
		geo: geos[ Math.floor( R() * 4 ) ],
		mat: young ? mats[ 0 ] : mats[ R() < ( look.oldShare ?? 0.07 ) ? 2 : ( R() < 0.25 ? 0 : 1 ) ]
	} );

}

const PLANTS = {

	monstera( ctx ) {

		const { R, batch, stems, base, group, seed } = ctx;
		const pick = leafSet( 'monstera', seed, { color: 0x264d1c, gloss: 0.68, res: 1024 }, { length: 0.34, cup: 0.12, fold: 0.13, droop: 0.45, wave: 0.035, segments: 18 } );
		const n = 13;
		for ( let i = 0; i < n; i ++ ) {

			const k = i / ( n - 1 ), a = i * GOLDEN + range( R, - 0.25, 0.25 ); // old leaves outside and low
			const reach = lerp( 0.3, 0.09, k ) * range( R, 0.85, 1.2 ), h = lerp( 0.2, 0.6, k ) * range( R, 0.85, 1.1 );
			const out = V( Math.sin( a ), 0, Math.cos( a ) );
			const p0 = base.clone().add( out.clone().multiplyScalar( 0.03 ) ), p2 = base.clone().addScaledVector( out, reach ).add( V( 0, h, 0 ) );
			const p1 = base.clone().addScaledVector( out, reach * 0.28 ).add( V( 0, h * 0.72, 0 ) );
			stems.push( tube( [ p0, p1, p2 ], 0.0085, 0.0045, 0x3e6424, R ) );
			const L = pick( R, i > n - 3 );
			const s = i > n - 3 ? 0.66 : range( R, 0.82, 1.12 );
			batch.add( L.geo, L.mat, orient( p2, dirFrom( a + range( R, - 0.35, 0.35 ), range( R, - 0.4, 0.15 ) + k * 0.35 ), range( R, - 0.3, 0.3 ), s, V( out.x * 0.35, 0.65, out.z * 0.35 + 0.6 ) ), tint( R, 0.6 ) );

		}

		return group;

	},

	rose( ctx ) {

		shrub( ctx, { shape: 'ovate', color: 0x2c501f, gloss: 0.45, serrate: 1 }, { length: 0.062, cup: 0.12, fold: 0.26, droop: 0.4 },
			{ canes: 11, height: 0.5, spread: 0.23, nodes: 11, compound: 5, wood: 0x4a5a26, flower: 'rose', flowers: 7, redTips: true, thorns: true } );

	},

	hibiscus( ctx ) {

		shrub( ctx, { shape: 'ovate', color: 0x27521c, gloss: 0.6, serrate: 0.8 }, { length: 0.095, cup: 0.14, fold: 0.22, droop: 0.55 },
			{ canes: 10, height: 0.74, spread: 0.32, nodes: 13, compound: 1, wood: 0x5c4c34, flower: 'hibiscus', flowers: 5 } );

	},

	marigold( ctx ) {

		shrub( ctx, { shape: 'lanceolate', color: 0x34581f, gloss: 0.3, serrate: 1 }, { length: 0.042, cup: 0.1, fold: 0.3, droop: 0.45 },
			{ canes: 11, height: 0.27, spread: 0.13, nodes: 6, compound: 5, wood: 0x4f6b2a, flower: 'marigold', flowers: 9 } );

	},

	daisy( ctx ) {

		const { R, batch, stems, base, group, seed } = ctx;
		const pick = leafSet( 'lanceolate', seed, { color: 0x3b6324, gloss: 0.3 }, { length: 0.085, cup: 0.2, droop: 0.9 } );
		for ( let i = 0; i < 90; i ++ ) {

			const a = i * GOLDEN, L = pick( R ), k = i / 90;
			const p = base.clone().add( V( Math.sin( a ) * 0.06 * R(), 0.008, Math.cos( a ) * 0.06 * R() ) );
			batch.add( L.geo, L.mat, orient( p, dirFrom( a, lerp( 0.25, 1.2, k ) ), 0, range( R, 0.7, 1.1 ) ), tint( R ) );

		}

		const protos = [ 0, 1, 2 ].map( k => createFlower( { preset: 'daisy', seed: seed + k } ) );
		for ( let i = 0; i < 17; i ++ ) {

			const a = i * GOLDEN, rr = 0.12 * Math.sqrt( ( i + 0.5 ) / 17 ), h = range( R, 0.13, 0.25 );
			const top = base.clone().add( V( Math.sin( a ) * ( rr + 0.02 ), h, Math.cos( a ) * ( rr + 0.02 ) ) );
			const p0 = base.clone().add( V( Math.sin( a ) * rr * 0.3, 0, Math.cos( a ) * rr * 0.3 ) );
			stems.push( tube( [ p0, p0.clone().lerp( top, 0.5 ).add( V( range( R, - 0.015, 0.015 ), 0.015, range( R, - 0.015, 0.015 ) ) ), top ], 0.0018, 0.0014, 0x55762c, R, 5, 10 ) );
			const f = protos[ i % 3 ].clone();
			placeFlower( f, top, V( Math.sin( a ) * 0.4 + range( R, - 0.2, 0.2 ), 1, Math.cos( a ) * 0.4 + 0.3 ), R );
			group.add( f );

		}

	},

	pothos( ctx ) {

		const { R, batch, stems, base, group, seed } = ctx;
		const pick = leafSet( 'heart', seed, { color: 0x3a6a1e, veinColor: 0x9dbb4a, gloss: 0.65 }, { length: 0.095, cup: 0.18, fold: 0.15, droop: 0.6 } );
		for ( let v = 0; v < 11; v ++ ) {

			const a = v * GOLDEN, out = V( Math.sin( a ), 0, Math.cos( a ) ), trail = v < 7;
			const reach = range( R, 0.13, 0.2 ), pts = [ base.clone() ];
			pts.push( base.clone().addScaledVector( out, reach * 0.6 ).add( V( 0, range( R, 0.05, 0.14 ), 0 ) ) );
			pts.push( base.clone().addScaledVector( out, reach ).add( V( 0, trail ? 0 : 0.13, 0 ) ) );
			if ( trail ) pts.push( base.clone().addScaledVector( out, reach * 1.18 ).add( V( 0, - range( R, 0.08, ctx.pot ? 0.17 : 0 ), 0 ) ) );
			stems.push( tube( pts, 0.0035, 0.0015, 0x567a2a, R, 5, 24 ) );
			const curve = new THREE.CatmullRomCurve3( pts );
			for ( let i = 1; i <= 9; i ++ ) {

				const t = i / 9.3, p = curve.getPointAt( t ), side = i % 2 ? 1 : - 1, L = pick( R, i > 8 );
				const q = p.clone().addScaledVector( out, 0.015 ).add( V( out.z * side * 0.03, 0.025, - out.x * side * 0.03 ) );
				stems.push( tube( [ p, q ], 0.0016, 0.0012, 0x567a2a, R, 4, 3 ) );
				batch.add( L.geo, L.mat, orient( q, dirFrom( a + side * range( R, 0.3, 1.2 ), range( R, - 0.6, 0.2 ) ), side * 0.2, lerp( 1.15, 0.5, t ) * range( R, 0.85, 1.1 ), V( out.x * 0.7, 1, out.z * 0.7 ) ), tint( R ) );

			}

		}

		return group;

	},

	peacelily( ctx ) {

		const { R, batch, stems, base, seed } = ctx;
		const pick = leafSet( 'lanceolate', seed, { color: 0x24501c, gloss: 0.7 }, { length: 0.27, width: 0.095, cup: 0.12, fold: 0.3, droop: 1.0, wave: 0.07 } );
		for ( let i = 0; i < 26; i ++ ) {

			const k = i / 25, a = i * GOLDEN, L = pick( R, k > 0.9 );
			const out = V( Math.sin( a ), 0, Math.cos( a ) );
			const top = base.clone().addScaledVector( out, lerp( 0.1, 0.02, k ) ).add( V( 0, lerp( 0.08, 0.24, k ) * range( R, 0.8, 1.2 ), 0 ) );
			stems.push( tube( [ base, base.clone().lerp( top, 0.5 ).add( V( 0, 0.02, 0 ) ), top ], 0.0045, 0.0025, 0x41682a, R, 6, 8 ) );
			batch.add( L.geo, L.mat, orient( top, dirFrom( a, lerp( 0.15, 1.25, k ) ), range( R, - 0.25, 0.25 ), range( R, 0.8, 1.1 ) ), tint( R, 0.6 ) );

		}

	},

	palmate( ctx ) {

		const { R, batch, stems, base, seed } = ctx;
		const pick = leafSet( 'palmate', seed, { color: 0x315c1e, gloss: 0.35 }, { length: 0.24, cup: 0.16, droop: 0.45, wave: 0.05, segments: 18 } );
		const trunk = [ base.clone(), base.clone().add( V( 0.02, 0.35, 0 ) ), base.clone().add( V( - 0.01, 0.72, 0.02 ) ) ];
		stems.push( tube( trunk, 0.018, 0.009, 0x6a6a42, R, 10, 24 ) );
		const curve = new THREE.CatmullRomCurve3( trunk );
		for ( let i = 0; i < 16; i ++ ) {

			const k = i / 15, a = i * GOLDEN, p = curve.getPointAt( lerp( 0.3, 1, k ) ), out = V( Math.sin( a ), 0, Math.cos( a ) );
			const q = p.clone().addScaledVector( out, lerp( 0.24, 0.07, k ) ).add( V( 0, lerp( 0.08, 0.16, k ), 0 ) );
			stems.push( tube( [ p, p.clone().lerp( q, 0.5 ).add( V( 0, 0.04, 0 ) ), q ], 0.0055, 0.003, 0x56782c, R, 6, 8 ) );
			const L = pick( R, i > 13 );
			batch.add( L.geo, L.mat, orient( q, dirFrom( a + range( R, - 0.2, 0.2 ), range( R, - 0.35, 0.15 ) ), 0, ( i > 13 ? 0.55 : 1 ) * range( R, 0.8, 1.1 ), V( out.x * 0.35, 1, out.z * 0.35 ) ), tint( R, 0.7 ) );

		}

	},

	grass( ctx ) {

		const { R, batch, base, seed, o } = ctx;
		const size = o.size ?? 0.5, count = o.count ?? Math.round( size * size * 3600 );
		const geos = [ 0, 1, 2, 3, 4, 5 ].map( k => createLeafGeometry( { shape: 'blade', length: 0.11 + k * 0.017, width: 0.006 + ( k % 3 ) * 0.0014, droop: 0.35 + k * 0.28, fold: 0.45, cup: 0, wave: 0, segments: 3, twist: ( k - 2.5 ) * 0.35, seed: k } ) );
		const mats = [ createLeafMaterial( { shape: 'blade', color: 0x4a7523, seed, gloss: 0.4, res: 512 } ), createLeafMaterial( { shape: 'blade', color: 0x9c8c50, seed: seed + 1, age: 0.6, gloss: 0.2, res: 512, translucency: 0.5 } ) ];
		const clumps = Math.max( 1, Math.round( count / 26 ) );
		for ( let c = 0; c < clumps; c ++ ) {

			const cr = Math.sqrt( R() ) * size / 2, ca = R() * 2 * PI, tall = range( R, 0.7, 1.25 );
			const centre = base.clone().add( V( Math.cos( ca ) * cr, 0, Math.sin( ca ) * cr ) );
			for ( let i = 0; i < count / clumps; i ++ ) {

				const a = R() * 2 * PI, rr = R() * 0.022;
				const p = centre.clone().add( V( Math.sin( a ) * rr, - 0.004, Math.cos( a ) * rr ) );
				const dead = R() < 0.09;
				batch.add( geos[ Math.floor( R() * 6 ) ], mats[ dead ? 1 : 0 ], orient( p, dirFrom( a + range( R, - 0.6, 0.6 ), dead ? range( R, 0.1, 0.7 ) : range( R, 0.85, 1.5 ) ), range( R, - 0.6, 0.6 ), tall * range( R, 0.65, 1.15 ) ), tint( R, 1.2 ) );

			}

		}

	}

};

function placeFlower( f, p, face, R ) {

	f.position.copy( p );
	f.quaternion.setFromUnitVectors( UP, face.clone().normalize() );
	f.rotateY( R() * 2 * PI );
	f.scale.setScalar( range( R, 0.82, 1.08 ) );
	f.position.addScaledVector( face.clone().normalize(), ( f.userData.radius || 0.02 ) * 0.2 );

}

// Branching shrub: canes, alternate leaves at the golden angle, optional compound leaves, flowers at the tips.
function shrub( ctx, look, geo, s ) {

	const { R, batch, stems, base, group, seed } = ctx;
	const pick = leafSet( look.shape, seed, look, geo );
	const young = s.redTips ? createLeafMaterial( { ...look, seed: seed + 7, color: 0x6a3a26, age: 0 } ) : null;
	const protos = [ 0, 1, 2 ].map( k => createFlower( { preset: s.flower, seed: seed + k, open: k === 2 && s.flower === 'rose' ? 0.55 : 1 } ) );
	const thorn = new THREE.ConeGeometry( 0.0015, 0.006, 5 ).rotateX( PI / 2 ).translate( 0, 0, 0.004 );
	const thornMat = new THREE.MeshStandardMaterial( { color: 0x7a4a2c, roughness: 0.6 } );
	let flowers = 0;
	const total = s.canes;
	for ( let c = 0; c < total; c ++ ) {

		const a = c * GOLDEN, k = Math.sqrt( ( c + 0.5 ) / total ), out = V( Math.sin( a ), 0, Math.cos( a ) );
		const h = s.height * lerp( 1, 0.55, k ) * range( R, 0.85, 1.15 ), reach = s.spread * k * range( R, 0.8, 1.2 );
		const pts = [
			base.clone().addScaledVector( out, 0.012 ),
			base.clone().addScaledVector( out, reach * 0.42 ).add( V( range( R, - 0.03, 0.03 ), h * 0.45, range( R, - 0.03, 0.03 ) ) ),
			base.clone().addScaledVector( out, reach * 0.8 ).add( V( 0, h * 0.78, 0 ) ),
			base.clone().addScaledVector( out, reach ).add( V( 0, h, 0 ) )
		];
		const rad = s.height * 0.009 + 0.0008;
		stems.push( tube( pts, rad, rad * 0.35, s.wood, R, 7, 20 ) );
		const curve = new THREE.CatmullRomCurve3( pts );

		for ( let i = 0; i < s.nodes; i ++ ) {

			const t = 0.16 + 0.82 * ( i + R() * 0.5 ) / s.nodes, p = curve.getPointAt( Math.min( 1, t ) );
			const az = a + i * GOLDEN, red = young && t > 0.86 && R() < 0.5;
			const dir = dirFrom( az, range( R, - 0.05, 0.55 ) );
			const tip = p.clone().addScaledVector( dir, geo.length * ( s.compound > 1 ? 1.9 : 0.7 ) );
			tip.y -= geo.length * 0.15;
			stems.push( tube( [ p, p.clone().lerp( tip, 0.5 ).add( V( 0, geo.length * 0.18, 0 ) ), tip ], rad * 0.28, rad * 0.16, s.wood, R, 4, 5 ) );
			const scale = lerp( 1.12, 0.7, t ) * range( R, 0.82, 1.15 );
			const add = ( pos, d, sc ) => {

				const L = pick( R );
				batch.add( L.geo, red ? young : L.mat, orient( pos, d, range( R, - 0.4, 0.4 ), sc, V( range( R, - 0.3, 0.3 ), 1, range( R, - 0.3, 0.3 ) ) ), tint( R ) );

			};

			add( tip, dirFrom( az, range( R, - 0.45, 0.1 ) ), scale );
			if ( s.compound > 1 ) for ( let j = 0; j < s.compound - 1; j ++ ) {

				const side = j % 2 ? 1 : - 1, f = 0.45 + Math.floor( j / 2 ) * 0.33;
				add( p.clone().lerp( tip, f ).add( V( 0, geo.length * 0.1, 0 ) ), dirFrom( az + side * 1.15, range( R, - 0.35, 0.15 ) ), scale * 0.85 );

			}

			if ( s.thorns && R() < 0.8 ) batch.add( thorn, thornMat, orient( curve.getPointAt( Math.min( 1, t + 0.02 ) ), dirFrom( az + 2.4, - 0.3 ) ) );

		}

		if ( flowers < s.flowers ) {

			const f = protos[ flowers % 3 ].clone(), end = pts[ 3 ];
			const neck = end.clone().addScaledVector( out, 0.012 ).add( V( 0, s.flower === 'hibiscus' ? 0.03 : 0.022, 0 ) );
			// blooms lean outward, so they are seen from the side as well as from above
			const face = out.clone().multiplyScalar( s.flower === 'hibiscus' ? 1.4 : 0.5 ).add( V( 0, 0.9, s.flower === 'marigold' ? 0.35 : 0.65 ) );
			stems.push( tube( [ end, neck ], rad * 0.35, rad * 0.4, s.wood, R, 5, 4 ) );
			placeFlower( f, neck, face, R );
			group.add( f );
			flowers ++;

		}

	}

}

export const PLANT_TYPES = Object.keys( PLANTS );

const POTS = { monstera: [ 0.17, 0.3 ], rose: [ 0.17, 0.27 ], hibiscus: [ 0.19, 0.3 ], marigold: [ 0.13, 0.17 ], daisy: [ 0.14, 0.14 ], pothos: [ 0.11, 0.19 ], peacelily: [ 0.13, 0.22 ], palmate: [ 0.17, 0.28 ], grass: [ 0.2, 0.2 ] };

/**
 * @param {object} [o]
 * @param {string} [o.type='monstera']  one of PLANT_TYPES
 * @param {boolean} [o.pot=false]       stand it in a terracotta (or o.potColor) pot
 * @param {number} [o.seed=1]
 * @param {number} [o.scale=1]          keep near 1: sizes are already real
 * @param {number} [o.size], [o.count]  grass only: patch diameter in metres, number of blades
 */
export function createPlant( o = {} ) {

	const type = o.type || 'monstera';
	if ( ! PLANTS[ type ] ) throw new Error( 'createPlant: unknown type ' + type + '. Use ' + PLANT_TYPES.join( ', ' ) );
	const seed = o.seed ?? 1, R = rng( seed + 100 ), group = new THREE.Group(), batch = new Batch(), stems = [];
	group.name = 'Plant:' + type;
	const base = V( 0, 0, 0 );
	if ( o.pot ) {

		const [ pr, ph ] = POTS[ type ];
		group.add( createPot( pr, ph, o.potColor ?? 0xa4603f, R ) );
		base.y = ph * 0.9;

	}

	PLANTS[ type ]( { R, batch, stems, base, group, seed, o: type === 'grass' && o.pot ? { size: 0.3, ...o } : o, pot: o.pot } );
	batch.build( group );
	const s = stemsMesh( stems );
	if ( s ) group.add( s );
	group.scale.setScalar( o.scale ?? 1 );
	return group;

}
