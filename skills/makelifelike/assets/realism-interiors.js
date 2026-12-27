/**
 * realism-interiors.js  (part of the makelifelike skill)
 *
 * Interior and vehicle-cabin materials and geometry for three.js (tested r188, WebGLRenderer).
 * All units are METRES. Maps are drawn on a canvas at run time, so there are no asset files.
 * Pair with realism-kit.js: envStudio() or an HDRI for reflections (glaze, chrome and screens
 * look dead without an environment), addSun() for window light, createContactShadows() for grounding.
 *
 * Texture scale: geometry made here has UVs in metres, and every material preset sets
 * texture.repeat = 1 / tileSize, so grain keeps its real size on any object. On your own
 * geometry with 0..1 UVs call uvInMetres(geometry, widthM, heightM) first.
 */
import * as THREE from 'three';

const V3 = THREE.Vector3;
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, smooth = THREE.MathUtils.smoothstep;

/* ------------------------------------------------------------------ */
/* Noise and canvas maps                                                */
/* ------------------------------------------------------------------ */
function hash( x, y, s = 0 ) {

	let h = Math.imul( x | 0, 374761393 ) ^ Math.imul( y | 0, 668265263 ) ^ Math.imul( s | 0, 1442695041 );
	h = Math.imul( h ^ ( h >>> 13 ), 1274126177 );
	return ( ( h ^ ( h >>> 16 ) ) >>> 0 ) / 4294967296;

}

// Tileable value noise, period (px, py) in lattice cells.
function vnoise( x, y, px, py, s ) {

	const xi = Math.floor( x ), yi = Math.floor( y ), xf = x - xi, yf = y - yi;
	const u = xf * xf * ( 3 - 2 * xf ), v = yf * yf * ( 3 - 2 * yf );
	const w = ( a, b ) => hash( ( ( a % px ) + px ) % px, ( ( b % py ) + py ) % py, s );
	return lerp( lerp( w( xi, yi ), w( xi + 1, yi ), u ), lerp( w( xi, yi + 1 ), w( xi + 1, yi + 1 ), u ), v );

}

function fbm( u, v, fu, fv, oct, s ) {

	let sum = 0, a = 0.5, n = 0;
	for ( let i = 0; i < oct; i ++ ) {

		sum += a * vnoise( u * fu, v * fv, fu, fv, s + i * 31 );
		n += a; a *= 0.5; fu *= 2; fv *= 2;

	}

	return sum / n;

}

// Tileable cellular noise: returns [F1, F2, cellId] for u,v in 0..1.
function worley( u, v, cells, s ) {

	const x = u * cells, y = v * cells, xi = Math.floor( x ), yi = Math.floor( y );
	let f1 = 9, f2 = 9, id = 0;
	for ( let j = - 1; j <= 1; j ++ ) for ( let i = - 1; i <= 1; i ++ ) {

		const cx = xi + i, cy = yi + j, wx = ( cx + cells ) % cells, wy = ( cy + cells ) % cells;
		const d = Math.hypot( cx + 0.1 + 0.8 * hash( wx, wy, s ) - x, cy + 0.1 + 0.8 * hash( wx, wy, s + 1 ) - y );
		if ( d < f1 ) { f2 = f1; f1 = d; id = hash( wx, wy, s + 2 ); } else if ( d < f2 ) f2 = d;

	}

	return [ f1, f2, id ];

}

export function canvasTexture( canvas, { srgb = false, repeat = [ 1, 1 ] } = {} ) {

	const t = new THREE.CanvasTexture( canvas );
	t.wrapS = t.wrapT = THREE.RepeatWrapping;
	t.repeat.set( repeat[ 0 ], repeat[ 1 ] );
	t.anisotropy = 8;
	if ( srgb ) t.colorSpace = THREE.SRGBColorSpace;
	return t;

}

/**
 * Builds map / normalMap / roughnessMap from one function of (u, v) in 0..1.
 * fn returns [height 0..1, colourMultiplier (1 = base), roughness 0..1, colourOverride?[r,g,b]].
 */
export function proceduralMaps( { size = 512, color = 0x808080, bump = 2, repeat = [ 1, 1 ], fn } ) {

	const mk = () => { const c = document.createElement( 'canvas' ); c.width = c.height = size; return c; };
	const cc = mk(), nc = mk(), rc = mk();
	const cg = cc.getContext( '2d' ), ng = nc.getContext( '2d' ), rg = rc.getContext( '2d' );
	const ci = cg.createImageData( size, size ), ni = ng.createImageData( size, size ), ri = rg.createImageData( size, size );
	const base = new THREE.Color( color ).getHex( THREE.SRGBColorSpace );
	const br = base >> 16 & 255, bg = base >> 8 & 255, bb = base & 255;
	const H = new Float32Array( size * size );
	for ( let y = 0; y < size; y ++ ) for ( let x = 0; x < size; x ++ ) {

		const i = y * size + x, j = i * 4, [ h, m, r, col ] = fn( x / size, y / size );
		H[ i ] = h;
		ci.data.set( col ? [ col[ 0 ], col[ 1 ], col[ 2 ], 255 ] : [ br * m, bg * m, bb * m, 255 ], j );
		ri.data.set( [ r * 255, r * 255, r * 255, 255 ], j );

	}

	const at = ( x, y ) => H[ ( ( y + size ) % size ) * size + ( ( x + size ) % size ) ];
	const k = bump * size / 512;
	for ( let y = 0; y < size; y ++ ) for ( let x = 0; x < size; x ++ ) {

		const dx = ( at( x + 1, y ) - at( x - 1, y ) ) * k, dy = ( at( x, y - 1 ) - at( x, y + 1 ) ) * k; // canvas y is down, v is up
		const l = Math.hypot( dx, dy, 1 );
		ni.data.set( [ ( - dx / l * 0.5 + 0.5 ) * 255, ( - dy / l * 0.5 + 0.5 ) * 255, ( 1 / l * 0.5 + 0.5 ) * 255, 255 ], ( y * size + x ) * 4 );

	}

	cg.putImageData( ci, 0, 0 ); ng.putImageData( ni, 0, 0 ); rg.putImageData( ri, 0, 0 );
	return {
		map: canvasTexture( cc, { srgb: true, repeat } ),
		normalMap: canvasTexture( nc, { repeat } ),
		roughnessMap: canvasTexture( rc, { repeat } )
	};

}

/** Scale 0..1 UVs to metres. */
export function uvInMetres( geo, w, h ) {

	const uv = geo.attributes.uv;
	for ( let i = 0; i < uv.count; i ++ ) uv.setXY( i, uv.getX( i ) * w, uv.getY( i ) * h );
	return geo;

}

/* ------------------------------------------------------------------ */
/* Material presets. tile = real size in metres of one texture repeat.  */
/* ------------------------------------------------------------------ */
const phys = ( maps, p ) => new THREE.MeshPhysicalMaterial( { ...maps, roughness: 1, ...p } );
const rep = ( t ) => [ 1 / t, 1 / t ];

/** Full-grain leather: pebbles with creases between them. Grain about 3 mm. */
export function leather( { color = 0x3a2a20, tile = 0.14, roughness = 0.48 } = {} ) {

	const maps = proceduralMaps( { color, repeat: rep( tile ), bump: 3.2, fn: ( u, v ) => {

		const du = ( fbm( u, v, 8, 8, 3, 3 ) - 0.5 ) * 0.03;
		const [ f1, f2, id ] = worley( u + du, v + du, 38, 7 );
		const ridge = smooth( f2 - f1, 0, 0.35 ), pore = fbm( u, v, 128, 128, 2, 9 );
		const h = ridge * 0.75 + pore * 0.25 - f1 * 0.1;
		return [ h, 0.82 + 0.2 * ridge + 0.1 * ( id - 0.5 ) + 0.16 * ( fbm( u, v, 4, 4, 3, 11 ) - 0.5 ), clamp( roughness + 0.22 * ( 1 - ridge ) + 0.1 * ( pore - 0.5 ), 0, 1 ) ];

	} } );
	return phys( maps, { normalScale: new THREE.Vector2( 0.7, 0.7 ), clearcoat: 0.12, clearcoatRoughness: 0.45 } );

}

/** Woven upholstery or linen with a sheen lobe (the soft rim that makes cloth read as cloth). */
export function fabric( { color = 0x8b8f8a, tile = 0.12, threads = 48, sheen = 0.6, sheenColor, slub = 0.22 } = {} ) {

	const maps = proceduralMaps( { color, repeat: rep( tile ), bump: 2.6, fn: ( u, v ) => {

		const x = u * threads, y = v * threads, xi = Math.floor( x ) % threads, yi = Math.floor( y ) % threads;
		const over = ( xi + yi ) & 1;
		const along = over ? y - Math.floor( y ) : x - Math.floor( x ), across = over ? x - Math.floor( x ) : y - Math.floor( y );
		const h = Math.sin( across * Math.PI ) * ( 0.55 + 0.45 * Math.sin( along * Math.PI ) );
		const yarn = hash( over ? xi : yi, over ? 1 : 2, 5 ) - 0.5;
		const m = 0.8 + 0.22 * h + slub * yarn + 0.18 * ( fbm( u, v, 96, 96, 2, 3 ) - 0.5 ) + 0.1 * ( fbm( u, v, 5, 5, 3, 4 ) - 0.5 );
		return [ h + 0.3 * fbm( u, v, 160, 160, 1, 8 ), m, 0.93 ];

	} } );
	const sc = sheenColor !== undefined ? new THREE.Color( sheenColor ) : new THREE.Color( color ).lerp( new THREE.Color( 1, 1, 1 ), 0.35 );
	return phys( maps, { sheen, sheenColor: sc, sheenRoughness: 0.55, specularIntensity: 0.3, side: THREE.DoubleSide } );

}

/** Soft-touch moulded plastic with a fine stipple (dashboards, appliance shells). */
export function softPlastic( { color = 0x2b2c2e, tile = 0.1, roughness = 0.55 } = {} ) {

	const maps = proceduralMaps( { color, repeat: rep( tile ), bump: 1.6, fn: ( u, v ) => {

		const [ f1 ] = worley( u, v, 90, 21 ), n = fbm( u, v, 6, 6, 3, 2 );
		return [ 1 - f1 * 0.8, 0.96 + 0.08 * ( n - 0.5 ) + 0.05 * ( 1 - f1 ), clamp( roughness + 0.14 * ( n - 0.5 ) + 0.08 * f1, 0, 1 ) ];

	} } );
	return phys( maps, { normalScale: new THREE.Vector2( 0.5, 0.5 ) } );

}

/** Glazed sanitary ceramic: white body under a clear glaze with very faint orange-peel. */
export function glazedCeramic( { color = 0xe9e8e3, tile = 0.3 } = {} ) {

	const { normalMap } = proceduralMaps( { size: 256, repeat: rep( tile ), bump: 0.6, fn: ( u, v ) => [ fbm( u, v, 10, 10, 2, 41 ), 1, 0 ] } );
	return new THREE.MeshPhysicalMaterial( { color, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.03, clearcoatNormalMap: normalMap, clearcoatNormalScale: new THREE.Vector2( 0.35, 0.35 ), side: THREE.DoubleSide } );

}

/** Brushed stainless: streaked roughness plus anisotropic highlight along U. */
export function brushedSteel( { color = 0xc4c3c0, tile = 0.2, roughness = 0.34 } = {} ) {

	const maps = proceduralMaps( { color, repeat: rep( tile ), bump: 0.7, fn: ( u, v ) => {

		const s = fbm( u, v, 3, 256, 3, 51 );
		return [ s, 0.93 + 0.14 * s, clamp( roughness + 0.3 * ( s - 0.5 ), 0, 1 ) ];

	} } );
	return phys( maps, { metalness: 1, anisotropy: 0.7, normalScale: new THREE.Vector2( 0.25, 0.25 ) } );

}

export function chrome( { color = 0xe6e6e6, roughness = 0.07 } = {} ) {

	return new THREE.MeshStandardMaterial( { color, metalness: 1, roughness } );

}

/** Plain-sawn timber, grain along U. planks > 1 cuts it into boards (floors). */
export function wood( { color = 0x9a6b42, tile = 1, planks = 1, roughness = 0.42 } = {} ) {

	const maps = proceduralMaps( { size: 1024, color, repeat: rep( tile ), bump: 1.2, fn: ( u, v ) => {

		const p = Math.floor( v * planks ), pv = v * planks - p, off = hash( p, 3, 61 );
		const uu = ( u + off ) % 1;
		const warp = fbm( uu, v, 2, 6, 3, 62 + p ) * 0.9;
		const rings = 0.5 + 0.5 * Math.sin( ( pv * 2.4 + warp * 2 + off * 9 ) * Math.PI * 2 );
		const late = Math.pow( rings, 4 ) * fbm( uu, v, 5, 24, 2, 65 ), fib = fbm( uu, v, 12, 340, 2, 63 );
		const gap = planks > 1 ? smooth( Math.min( pv, 1 - pv ) / planks, 0, 0.0018 ) : 1;
		const endGap = planks > 1 ? smooth( Math.min( uu, 1 - uu ), 0, 0.0016 ) : 1;
		const g = Math.min( gap, endGap );
		return [ g * ( 0.6 + 0.25 * fib ), ( 1.05 - 0.28 * late + 0.22 * ( fib - 0.5 ) + 0.22 * ( off - 0.5 ) ) * ( 0.45 + 0.55 * g ), clamp( roughness + 0.18 * late + 0.2 * ( fbm( u, v, 4, 4, 3, 64 ) - 0.5 ) + ( 1 - g ) * 0.4, 0, 1 ) ];

	} } );
	return phys( maps, { clearcoat: 0.25, clearcoatRoughness: 0.25 } );

}

/** Ceramic tiles with recessed matte grout. tileSize in metres, n tiles per texture side. */
export function tiles( { color = 0xd9d6cd, grout = 0x8d887e, tileSize = 0.15, n = 4, gap = 0.003, roughness = 0.12 } = {} ) {

	const gh = new THREE.Color( grout ).getHex( THREE.SRGBColorSpace ), G = [ gh >> 16 & 255, gh >> 8 & 255, gh & 255 ];
	const maps = proceduralMaps( { size: 1024, color, repeat: rep( tileSize * n ), bump: 5, fn: ( u, v ) => {

		const x = u * n, y = v * n, xi = Math.floor( x ), yi = Math.floor( y ), fx = x - xi, fy = y - yi;
		const d = Math.min( fx, 1 - fx, fy, 1 - fy ) * tileSize; // metres to tile edge
		const t = smooth( d, gap * 0.5, gap * 0.5 + 0.0022 );
		const noise = fbm( u, v, 64, 64, 2, 71 ), id = hash( xi, yi, 72 ) - 0.5;
		if ( d < gap * 0.5 ) { const k = 0.85 + 0.3 * noise; return [ 0.1 * noise, 1, 0.95, [ G[ 0 ] * k, G[ 1 ] * k, G[ 2 ] * k ] ]; }
		return [ t * ( 1 + 0.04 * fbm( u, v, 9, 9, 2, 73 ) ), 1 + 0.07 * id + 0.05 * ( fbm( u, v, 12, 12, 3, 74 ) - 0.5 ), clamp( roughness + 0.1 * id + 0.05 * noise, 0, 1 ) ];

	} } );
	return phys( maps, { clearcoat: 0.4, clearcoatRoughness: 0.08 } );

}

/** Lit display behind cover glass. draw(ctx, w, h) paints the UI; default is a navigation screen. */
export function screenGlass( { width = 1024, height = 600, draw, brightness = 0.9 } = {} ) {

	const c = document.createElement( 'canvas' ); c.width = width; c.height = height;
	const g = c.getContext( '2d' );
	( draw || drawNavUI )( g, width, height );
	const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
	const m = new THREE.MeshPhysicalMaterial( { color: 0x050506, roughness: 0.25, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: brightness, clearcoat: 1, clearcoatRoughness: 0.02 } );
	m.userData.canvas = c;
	return m;

}

function drawNavUI( g, w, h ) {

	const bg = g.createLinearGradient( 0, 0, 0, h ); bg.addColorStop( 0, '#101722' ); bg.addColorStop( 1, '#182333' );
	g.fillStyle = bg; g.fillRect( 0, 0, w, h );
	g.lineCap = 'round';
	for ( let i = 0; i < 46; i ++ ) {

		g.strokeStyle = i % 9 === 0 ? '#3d4f69' : '#26344a'; g.lineWidth = i % 9 === 0 ? 12 : 4;
		let x = hash( i, 1 ) * w, y = hash( i, 2 ) * h, a = Math.floor( hash( i, 3 ) * 4 ) * Math.PI / 2 + 0.25;
		g.beginPath(); g.moveTo( x, y );
		for ( let k = 0; k < 4; k ++ ) { a += ( hash( i, k + 4 ) - 0.5 ) * 0.8; x += Math.cos( a ) * 130; y += Math.sin( a ) * 130; g.lineTo( x, y ); }
		g.stroke();

	}

	g.strokeStyle = '#3ea0ff'; g.lineWidth = 16; g.lineJoin = 'round';
	g.beginPath(); g.moveTo( w * 0.55, h * 0.92 ); g.lineTo( w * 0.56, h * 0.62 ); g.lineTo( w * 0.7, h * 0.52 ); g.lineTo( w * 0.72, h * 0.24 ); g.lineTo( w * 0.88, h * 0.14 ); g.stroke();
	g.fillStyle = '#fff'; g.beginPath(); g.moveTo( w * 0.55, h * 0.78 ); g.lineTo( w * 0.575, h * 0.86 ); g.lineTo( w * 0.55, h * 0.835 ); g.lineTo( w * 0.525, h * 0.86 ); g.fill();
	g.fillStyle = 'rgba(10,14,20,.88)'; g.beginPath(); g.roundRect( 24, 24, w * 0.34, h - 48, 22 ); g.fill();
	const txt = ( s, x, y, px, col = '#eef2f7', wt = 500 ) => { g.fillStyle = col; g.font = `${wt} ${px}px Arial`; g.fillText( s, x, y ); };
	txt( '↱ 350 m', 54, 100, 54, '#fff', 700 ); txt( 'Lake View Road', 54, 145, 30, '#9fb0c4' );
	txt( '18 min', 54, 260, 62, '#63d18a', 700 ); txt( '7.4 km · 09:42', 54, 305, 28, '#9fb0c4' );
	txt( 'FM 98.3', 54, h - 130, 34 ); txt( 'Morning Drive', 54, h - 90, 26, '#9fb0c4' );
	g.fillStyle = '#3ea0ff'; g.fillRect( 54, h - 66, w * 0.16, 6 ); g.fillStyle = '#33425a'; g.fillRect( 54 + w * 0.16, h - 66, w * 0.11, 6 );

}

/* ------------------------------------------------------------------ */
/* Rounded boxes, soft cushions, seam piping                            */
/* ------------------------------------------------------------------ */
// Weld normals across the split faces of a BoxGeometry so rounded edges shade continuously.
function weldNormals( geo ) {

	geo.computeVertexNormals();
	const p = geo.attributes.position, n = geo.attributes.normal, m = new Map(), key = [];
	for ( let i = 0; i < p.count; i ++ ) {

		key[ i ] = `${p.getX( i ).toFixed( 4 )},${p.getY( i ).toFixed( 4 )},${p.getZ( i ).toFixed( 4 )}`;
		const a = m.get( key[ i ] ) || m.set( key[ i ], new V3() ).get( key[ i ] );
		a.x += n.getX( i ); a.y += n.getY( i ); a.z += n.getZ( i );

	}

	for ( let i = 0; i < p.count; i ++ ) { const a = m.get( key[ i ] ).clone().normalize(); n.setXYZ( i, a.x, a.y, a.z ); }
	return geo;

}

function cushionShape( { width: w = 0.6, height: h = 0.16, depth: d = 0.6, radius = 0.045, puff = 0.025, sag = 0.012, wrinkle = 0.002, seed = 1 } ) {

	const r = Math.min( radius, w / 2, h / 2, d / 2 );
	return ( p ) => { // p: point on the sharp box, modified in place
		const nx = clamp( p.x / ( w / 2 ), - 1, 1 ), ny = clamp( p.y / ( h / 2 ), - 1, 1 ), nz = clamp( p.z / ( d / 2 ), - 1, 1 );
		const inner = new V3( clamp( p.x, - w / 2 + r, w / 2 - r ), clamp( p.y, - h / 2 + r, h / 2 - r ), clamp( p.z, - d / 2 + r, d / 2 - r ) );
		p.sub( inner );
		if ( p.lengthSq() > 1e-12 ) p.setLength( r );
		p.add( inner );
		// stuffing: each face bulges, strongest in its middle
		const fx = 1 - nx * nx, fy = 1 - ny * ny, fz = 1 - nz * nz;
		p.y += puff * ny * Math.sqrt( fx * fz );
		p.x += puff * 0.55 * nx * Math.sqrt( fy * fz );
		p.z += puff * 0.55 * nz * Math.sqrt( fx * fy );
		// a used seat: a shallow dish a little behind centre, and the whole belly settling
		const top = Math.max( ny, 0 );
		const bowl = Math.exp( - ( ( nx / 0.55 ) ** 2 + ( ( nz + 0.1 ) / 0.55 ) ** 2 ) );
		p.y -= sag * bowl * top * 2;
		// creases radiating in from the corners
		const corner = Math.pow( Math.abs( nx * nz ), 1.5 );
		const c = fbm( ( nx + nz ) * 0.21 + 0.5, ( nx - nz ) * 0.6 + 0.5, 6, 6, 3, seed ) - 0.5;
		p.y += wrinkle * 4 * c * corner * ny + wrinkle * ( fbm( nx * 0.4 + 0.5, nz * 0.4 + 0.5, 8, 8, 2, seed + 4 ) - 0.5 ) * ny;
		return p;

	};

}

/** Upholstery block. Centred at origin, UVs in metres. */
export function cushionGeometry( o = {} ) {

	const { width: w = 0.6, height: h = 0.16, depth: d = 0.6, segments = 40 } = o;
	const geo = new THREE.BoxGeometry( w, h, d, segments, Math.max( 12, segments >> 1 ), segments );
	const p = geo.attributes.position, uv = geo.attributes.uv, shape = cushionShape( o ), v = new V3();
	const dims = [ [ d, h ], [ d, h ], [ w, d ], [ w, d ], [ w, h ], [ w, h ] ];
	const gp = geo.parameters, seg = [ [ gp.depthSegments, gp.heightSegments ], [ gp.depthSegments, gp.heightSegments ], [ gp.widthSegments, gp.depthSegments ], [ gp.widthSegments, gp.depthSegments ], [ gp.widthSegments, gp.heightSegments ], [ gp.widthSegments, gp.heightSegments ] ];
	let i = 0;
	for ( let f = 0; f < 6; f ++ ) for ( let k = 0; k < ( seg[ f ][ 0 ] + 1 ) * ( seg[ f ][ 1 ] + 1 ); k ++, i ++ ) uv.setXY( i, uv.getX( i ) * dims[ f ][ 0 ], uv.getY( i ) * dims[ f ][ 1 ] );
	for ( let j = 0; j < p.count; j ++ ) { shape( v.fromBufferAttribute( p, j ) ); p.setXYZ( j, v.x, v.y, v.z ); }
	return weldNormals( geo );

}

/** Piping cord that follows the sewn edge of cushionGeometry with the SAME options. face: 'top','bottom','front','back'. */
export function seamPiping( o = {}, { face = 'top', thickness = 0.0045 } = {} ) {

	const { width: w = 0.6, height: h = 0.16, depth: d = 0.6 } = o;
	const shape = cushionShape( o ), pts = [];
	const [ a, b ] = face === 'top' || face === 'bottom' ? [ w, d ] : [ w, h ];
	const corners = [[ - 1, - 1 ], [ 1, - 1 ], [ 1, 1 ], [ - 1, 1 ]];
	for ( let s = 0; s < 4; s ++ ) for ( let k = 0; k < 40; k ++ ) {

		const [ x0, y0 ] = corners[ s ], [ x1, y1 ] = corners[ ( s + 1 ) % 4 ];
		const u = lerp( x0, x1, k / 40 ) * a / 2, v = lerp( y0, y1, k / 40 ) * b / 2;
		const q = face === 'top' ? new V3( u, h / 2, v ) : face === 'bottom' ? new V3( u, - h / 2, v ) : new V3( u, v, face === 'front' ? d / 2 : - d / 2 );
		pts.push( shape( q ) );

	}

	const curve = new THREE.CatmullRomCurve3( pts, true, 'centripetal' );
	const g = new THREE.TubeGeometry( curve, 320, thickness, 8, true );
	return uvInMetres( g, curve.getLength(), thickness * 6.28 );

}

/** Mesh + optional piping as one Group. */
export function softCushion( o = {}, material, { piping = [ 'top', 'bottom' ], pipingMaterial } = {} ) {

	const g = new THREE.Group();
	const add = ( geo, m ) => { const x = new THREE.Mesh( geo, m ); x.castShadow = x.receiveShadow = true; g.add( x ); };
	add( cushionGeometry( o ), material );
	for ( const face of piping ) add( seamPiping( o, { face } ), pipingMaterial || material );
	return g;

}

/** Rounded slab with tight, crisp radius (panels, tanks, bezels). No stuffing. */
export function roundedBox( width, height, depth, radius = 0.01, segments = 24 ) {

	return cushionGeometry( { width, height, depth, radius, segments, puff: 0, sag: 0, wrinkle: 0 } );

}

/* ------------------------------------------------------------------ */
/* Bed sheet, duvet, throw                                              */
/* ------------------------------------------------------------------ */
/**
 * Cloth laid over a flat-topped support. The support top is at y = 0, centred, size supportWidth x supportDepth.
 * Cloth that overhangs bends over the edge and hangs straight down, gathering into flutes.
 * offsetX / offsetZ slide the cloth over the support.
 */
export function bedSheetGeometry( { width = 2, length = 2.2, supportWidth = 1.5, supportDepth = 2, maxDrop = 0.6, edgeRadius = 0.03, folds = 0.018, offsetX = 0, offsetZ = 0, seed = 3, segments = 180 } = {} ) {

	const geo = new THREE.PlaneGeometry( width, length, segments, segments ).rotateX( - Math.PI / 2 );
	const p = geo.attributes.position;
	for ( let i = 0; i < p.count; i ++ ) {

		const x = p.getX( i ) + offsetX, z = p.getZ( i ) + offsetZ;
		const cx = clamp( x, - supportWidth / 2, supportWidth / 2 ), cz = clamp( z, - supportDepth / 2, supportDepth / 2 );
		const ox = x - cx, oz = z - cz, over = Math.hypot( ox, oz );
		const u = x / width, v = z / length;
		// ridged noise gives creases with a sharp crest, stretched diagonally like pulled cloth
		const ridge = ( a, b, f, s ) => Math.pow( 1 - Math.abs( fbm( a, b, f, f, 3, s ) * 2 - 1 ), 3 );
		const crease = folds * ( ridge( u + v * 0.5, v * 0.35, 6, seed ) - 0.35 ) + folds * 0.45 * ( ridge( u * 0.5, v - u * 0.7, 9, seed + 7 ) - 0.35 ) + folds * 0.9 * ( fbm( u, v, 4, 4, 2, seed + 9 ) - 0.5 );
		let nx = x, nz = z, y = Math.max( crease, - folds * 0.25 ) + folds * 0.3;
		if ( over > 0 ) {

			const dx = ox / over, dz = oz / over, arc = edgeRadius * Math.PI / 2;
			const th = Math.min( over, arc ) / edgeRadius, down = Math.min( Math.max( over - arc, 0 ), maxDrop );
			const run = ( Math.abs( dx ) > Math.abs( dz ) ? z : x );
			const flute = Math.sin( run * 28 + 4 * fbm( u, v, 3, 3, 2, seed + 2 ) ) * 0.5 + 0.5;
			const out = edgeRadius * Math.sin( th ) + flute * Math.min( down, 0.3 ) * 0.14 + crease * 0.5;
			nx = cx + dx * out; nz = cz + dz * out;
			y = y * ( 1 - Math.min( over / 0.1, 1 ) ) - edgeRadius * ( 1 - Math.cos( th ) ) - down;

		}

		p.setXYZ( i, nx, y, nz );

	}

	geo.computeVertexNormals();
	return uvInMetres( geo, width, length );

}

/* ------------------------------------------------------------------ */
/* Cabin and appliance fittings                                         */
/* ------------------------------------------------------------------ */
function roundRectPath( path, w, h, r ) {

	const x = - w / 2, y = - h / 2;
	path.moveTo( x + r, y );
	path.lineTo( x + w - r, y ); path.absarc( x + w - r, y + r, r, - Math.PI / 2, 0, false );
	path.lineTo( x + w, y + h - r ); path.absarc( x + w - r, y + h - r, r, 0, Math.PI / 2, false );
	path.lineTo( x + r, y + h ); path.absarc( x + r, y + h - r, r, Math.PI / 2, Math.PI, false );
	path.lineTo( x, y + r ); path.absarc( x + r, y + r, r, Math.PI, Math.PI * 1.5, false );
	return path;

}

/** Flat ring with a bevelled lip, facing +Z, front face at z = depth. */
export function frameGeometry( w, h, r, border, depth ) {

	const s = roundRectPath( new THREE.Shape(), w, h, r );
	s.holes.push( roundRectPath( new THREE.Path(), w - border * 2, h - border * 2, Math.max( r - border, 0.001 ) ) );
	const b = Math.min( border * 0.3, depth * 0.3 );
	return new THREE.ExtrudeGeometry( s, { depth: depth - b * 2, bevelThickness: b, bevelSize: b, bevelOffset: - b, bevelSegments: 4, curveSegments: 24 } ).translate( 0, 0, b );

}

const mesh = ( geo, mat, x = 0, y = 0, z = 0, parent ) => {

	const m = new THREE.Mesh( geo, mat ); m.position.set( x, y, z ); m.castShadow = m.receiveShadow = true;
	parent?.add( m ); return m;

};

/** Air vent facing +Z: chrome surround, dark duct, horizontal louvres, rear vanes and a thumb tab. */
export function acVent( { width = 0.14, height = 0.075, depth = 0.04, louvres = 5, tilt = 0.25, bezelMaterial, louvreMaterial } = {} ) {

	const g = new THREE.Group(); g.name = 'ACVent';
	const bez = bezelMaterial || chrome( { roughness: 0.18 } );
	const lv = louvreMaterial || new THREE.MeshStandardMaterial( { color: 0x35363a, roughness: 0.42 } );
	const dark = new THREE.MeshStandardMaterial( { color: 0x050505, roughness: 0.9 } );
	mesh( frameGeometry( width, height, height * 0.22, 0.006, 0.012 ), bez, 0, 0, 0, g );
	mesh( new THREE.PlaneGeometry( width - 0.008, height - 0.008 ), dark, 0, 0, 0.0005, g );
	const iw = width - 0.016, pitch = ( height - 0.014 ) / louvres;
	for ( let i = 0; i < 9; i ++ ) mesh( roundedBox( 0.0022, height - 0.014, 0.003, 0.001, 4 ), lv, ( i / 8 - 0.5 ) * iw * 0.94, 0, 0.0025, g );
	for ( let i = 0; i < louvres; i ++ ) {

		const s = mesh( roundedBox( iw, 0.0028, Math.min( depth * 0.4, pitch * 0.8 ), 0.0012, 8 ), lv, 0, ( i - ( louvres - 1 ) / 2 ) * pitch, 0.0075, g );
		s.rotation.x = tilt;
		if ( i === ( louvres >> 1 ) ) { mesh( roundedBox( 0.018, 0.008, 0.008, 0.002, 8 ), bez, 0, 0, pitch * 0.4, s ); }

	}

	return g;

}

/** Dial facing +Z with printed face, needle, chrome ring and cover glass. */
export function roundGauge( { radius = 0.055, value = 60, max = 220, label = 'km/h', step = 20, accent = '#ff4a2a' } = {} ) {

	const g = new THREE.Group(); g.name = 'Gauge';
	const S = 512, c = document.createElement( 'canvas' ); c.width = c.height = S;
	const x = c.getContext( '2d' );
	const gr = x.createRadialGradient( S / 2, S / 2, 10, S / 2, S / 2, S / 2 ); gr.addColorStop( 0, '#15171b' ); gr.addColorStop( 1, '#050506' );
	x.fillStyle = gr; x.fillRect( 0, 0, S, S ); x.translate( S / 2, S / 2 );
	const ang = ( v ) => Math.PI * 0.75 + v / max * Math.PI * 1.5;
	x.textAlign = 'center'; x.textBaseline = 'middle';
	for ( let v = 0; v <= max + 1e-6; v += step / 4 ) {

		const a = ang( v ), major = Math.abs( v / step - Math.round( v / step ) ) < 1e-6;
		x.strokeStyle = v > max * 0.82 ? accent : '#e8edf2'; x.lineWidth = major ? 7 : 2.5;
		x.beginPath(); x.moveTo( Math.cos( a ) * 232, Math.sin( a ) * 232 ); x.lineTo( Math.cos( a ) * ( major ? 200 : 215 ), Math.sin( a ) * ( major ? 200 : 215 ) ); x.stroke();
		if ( major ) { x.fillStyle = '#e8edf2'; x.font = '600 34px Arial'; x.fillText( Math.round( v ), Math.cos( a ) * 162, Math.sin( a ) * 162 ); }

	}

	x.fillStyle = '#9aa4ae'; x.font = '30px Arial'; x.fillText( label, 0, 95 );
	const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
	mesh( new THREE.CircleGeometry( radius, 64 ), new THREE.MeshStandardMaterial( { map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.6 } ), 0, 0, 0.001, g );
	const needle = new THREE.Group(); needle.position.z = 0.0045; needle.rotation.z = - ang( value ); g.add( needle );
	const red = new THREE.MeshStandardMaterial( { color: accent, emissive: accent, emissiveIntensity: 0.6, roughness: 0.4 } );
	mesh( new THREE.CylinderGeometry( radius * 0.008, radius * 0.028, radius * 0.95, 8 ).rotateZ( - Math.PI / 2 ).translate( radius * 0.36, 0, 0 ), red, 0, 0, 0, needle );
	mesh( new THREE.CylinderGeometry( radius * 0.11, radius * 0.13, 0.006, 32 ).rotateX( Math.PI / 2 ), chrome( { color: 0x222225, roughness: 0.25 } ), 0, 0, 0.001, needle );
	mesh( new THREE.TorusGeometry( radius * 1.04, radius * 0.07, 20, 96 ), chrome( { roughness: 0.12 } ), 0, 0, 0.006, g );
	const glass = mesh( new THREE.SphereGeometry( radius * 3, 48, 8, 0, Math.PI * 2, 0, Math.asin( 1 / 3 ) ).rotateX( Math.PI / 2 ).translate( 0, 0, - radius * 3 * Math.cos( Math.asin( 1 / 3 ) ) + 0.007 ),
		new THREE.MeshPhysicalMaterial( { color: 0x000000, roughness: 0.04, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false } ), 0, 0, 0, g );
	glass.castShadow = glass.receiveShadow = false;
	g.userData.setValue = ( v ) => ( needle.rotation.z = - ang( v ) );
	return g;

}

/** Rotary knob, axis +Z, base at z = 0: knurled grip, chamfered top, spun-metal cap, pointer. */
export function knob( { radius = 0.022, height = 0.022, ridges = 60, material, capMaterial } = {} ) {

	const g = new THREE.Group(); g.name = 'Knob';
	const P = ( r, y ) => new THREE.Vector2( r * radius, y * height );
	const body = new THREE.LatheGeometry( [ P( 1.12, 0 ), P( 1.12, 0.1 ), P( 1, 0.16 ), P( 0.98, 0.86 ), P( 0.88, 0.97 ), P( 0.8, 1 ) ], ridges * 4 );
	const p = body.attributes.position;
	for ( let i = 0; i < p.count; i ++ ) {

		const y = p.getY( i ) / height;
		if ( y < 0.14 || y > 0.9 ) continue;
		const k = 1 - 0.045 * ( 0.5 + 0.5 * Math.cos( Math.atan2( p.getZ( i ), p.getX( i ) ) * ridges ) );
		p.setX( i, p.getX( i ) * k ); p.setZ( i, p.getZ( i ) * k );

	}

	body.computeVertexNormals();
	body.rotateX( Math.PI / 2 );
	mesh( body, material || chrome( { color: 0x8f9094, roughness: 0.3 } ), 0, 0, 0, g );
	mesh( new THREE.CircleGeometry( radius * 0.8, 48 ), capMaterial || brushedSteel( { tile: radius * 3, color: 0x6a6b6e } ), 0, 0, height, g );
	mesh( roundedBox( radius * 0.09, radius * 0.4, 0.001, 0.0004, 4 ), new THREE.MeshStandardMaterial( { color: 0xf2f2f2, roughness: 0.4 } ), 0, radius * 0.52, height + 0.0006, g );
	return g;

}

/** Push button facing +Z with a printed legend (text or emoji-free symbol). */
export function button( { width = 0.04, height = 0.024, depth = 0.008, label = 'A/C', material, lit = false } = {} ) {

	const g = new THREE.Group(); g.name = 'Button';
	mesh( roundedBox( width, height, depth, Math.min( depth * 0.45, 0.004 ), 16 ), material || softPlastic( { color: 0x222326, roughness: 0.38 } ), 0, 0, depth / 2, g );
	const c = document.createElement( 'canvas' ); c.width = 256; c.height = Math.round( 256 * height / width );
	const x = c.getContext( '2d' );
	x.fillStyle = lit ? '#ffb347' : '#d8dade'; x.textAlign = 'center'; x.textBaseline = 'middle';
	x.font = `600 ${Math.round( c.height * 0.46 )}px Arial`; x.fillText( label, 128, c.height / 2 );
	const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
	const l = mesh( new THREE.PlaneGeometry( width * 0.85, height * 0.85 ), new THREE.MeshBasicMaterial( { map: t, transparent: true, depthWrite: false } ), 0, 0, depth + 0.0003, g );
	l.castShadow = false;
	return g;

}

/* ------------------------------------------------------------------ */
/* Sanitaryware. Floor at y = 0, back against z = 0, facing +Z.         */
/* ------------------------------------------------------------------ */
// Spline a few [radius, height] points into a smooth lathe profile.
function lathe( pts, segments = 96 ) {

	const prof = new THREE.SplineCurve( pts.map( ( [ r, y ] ) => new THREE.Vector2( r, y ) ) ).getPoints( pts.length * 10 );
	for ( const q of prof ) q.x = Math.max( q.x, 0 );
	return new THREE.LatheGeometry( prof, segments );

}

// Elliptical flat ring (toilet seat) with rounded section, lying in XZ.
function ovalRing( a, b, ha, hb, thick ) {

	const s = new THREE.Shape(); s.absellipse( 0, 0, a, b, 0, Math.PI * 2, false, 0 );
	const h = new THREE.Path(); h.absellipse( 0, - b * 0.06, ha, hb, 0, Math.PI * 2, true, 0 );
	if ( ha > 0 ) s.holes.push( h );
	const bv = thick * 0.45;
	return new THREE.ExtrudeGeometry( s, { depth: thick - bv * 2, bevelThickness: bv, bevelSize: bv, bevelOffset: - bv, bevelSegments: 5, curveSegments: 72 } ).rotateX( - Math.PI / 2 ).translate( 0, bv, 0 );

}

/**
 * Close-coupled floor toilet. Real sizes: rim 0.40 m, seat 0.43 m, bowl 0.37 m wide,
 * projection 0.69 m, cistern top 0.80 m, cistern 0.39 x 0.17 m.
 */
export function toilet( { ceramic, seatMaterial, lidOpen = false } = {} ) {

	const g = new THREE.Group(); g.name = 'Toilet';
	const cer = ceramic || glazedCeramic();
	const seat = seatMaterial || new THREE.MeshPhysicalMaterial( { color: 0xecebe7, roughness: 0.28, clearcoat: 0.4, clearcoatRoughness: 0.2 } );
	const zc = 0.45, sz = 1.3; // bowl centre and front-to-back stretch
	const bowl = lathe( [[ 0.118, 0 ], [ 0.122, 0.015 ], [ 0.108, 0.07 ], [ 0.1, 0.16 ], [ 0.118, 0.24 ], [ 0.158, 0.31 ], [ 0.181, 0.365 ], [ 0.185, 0.39 ], [ 0.178, 0.4 ], [ 0.16, 0.402 ], [ 0.142, 0.398 ], [ 0.134, 0.375 ], [ 0.122, 0.32 ], [ 0.09, 0.255 ], [ 0.055, 0.22 ], [ 0.001, 0.212 ]] );
	mesh( bowl, cer, 0, 0, zc, g ).scale.z = sz;
	const water = mesh( new THREE.CircleGeometry( 0.082, 48 ).rotateX( - Math.PI / 2 ), new THREE.MeshPhysicalMaterial( { color: 0x8fa9a8, roughness: 0.02, transparent: true, opacity: 0.55 } ), 0, 0.25, zc, g );
	water.scale.z = sz; water.castShadow = false;
	// trapway housing and rear deck that carries the cistern
	mesh( roundedBox( 0.21, 0.35, 0.3, 0.09 ), cer, 0, 0.175, 0.21, g );
	mesh( roundedBox( 0.36, 0.07, 0.24, 0.028 ), cer, 0, 0.375, 0.135, g );
	mesh( cushionGeometry( { width: 0.39, height: 0.35, depth: 0.17, radius: 0.035, puff: 0.007, sag: 0, wrinkle: 0 } ), cer, 0, 0.585, 0.095, g );
	mesh( roundedBox( 0.41, 0.035, 0.19, 0.016 ), cer, 0, 0.775, 0.097, g );
	const ch = chrome();
	mesh( new THREE.CylinderGeometry( 0.028, 0.03, 0.008, 48 ), ch, 0, 0.795, 0.097, g );
	mesh( new THREE.BoxGeometry( 0.0015, 0.001, 0.05 ), new THREE.MeshStandardMaterial( { color: 0x333333 } ), 0, 0.7995, 0.097, g );
	mesh( ovalRing( 0.187, 0.232, 0.122, 0.165, 0.02 ), seat, 0, 0.407, zc + 0.008, g );
	const lid = new THREE.Group(); lid.position.set( 0, 0.43, 0.235 ); g.add( lid );
	mesh( ovalRing( 0.187, 0.232, 0, 0, 0.018 ), seat, 0, 0, 0.223, lid );
	if ( lidOpen ) lid.rotation.x = - 1.67;
	for ( const sx of [ - 1, 1 ] ) mesh( new THREE.CylinderGeometry( 0.012, 0.012, 0.05, 20 ).rotateZ( Math.PI / 2 ), ch, sx * 0.075, 0.432, 0.232, g );
	return g;

}

/** Pedestal basin with mixer tap. Rim height 0.85 m, 0.56 x 0.44 m. */
export function washbasin( { ceramic, metal, height = 0.85 } = {} ) {

	const g = new THREE.Group(); g.name = 'Washbasin';
	const cer = ceramic || glazedCeramic(), ch = metal || chrome(), H = height;
	const bowl = lathe( [[ 0.07, H - 0.19 ], [ 0.14, H - 0.17 ], [ 0.23, H - 0.11 ], [ 0.272, H - 0.04 ], [ 0.282, H - 0.008 ], [ 0.274, H ], [ 0.255, H + 0.001 ], [ 0.236, H - 0.006 ], [ 0.222, H - 0.035 ], [ 0.18, H - 0.1 ], [ 0.1, H - 0.135 ], [ 0.028, H - 0.145 ], [ 0.001, H - 0.146 ]] );
	mesh( bowl, cer, 0, 0, 0.23, g ).scale.z = 0.79;
	mesh( roundedBox( 0.5, 0.045, 0.11, 0.02 ), cer, 0, H - 0.022, 0.052, g ); // tap deck
	mesh( lathe( [[ 0.125, 0 ], [ 0.118, 0.03 ], [ 0.082, 0.12 ], [ 0.07, 0.35 ], [ 0.076, H - 0.27 ], [ 0.1, H - 0.17 ]], 64 ), cer, 0, 0, 0.19, g ).scale.z = 0.85;
	mesh( new THREE.TorusGeometry( 0.022, 0.005, 12, 48 ).rotateX( Math.PI / 2 ), ch, 0, H - 0.143, 0.23, g );
	mesh( new THREE.CircleGeometry( 0.019, 32 ).rotateX( - Math.PI / 2 ), new THREE.MeshStandardMaterial( { color: 0x222222, metalness: 1, roughness: 0.4 } ), 0, H - 0.142, 0.23, g );
	mesh( new THREE.CylinderGeometry( 0.021, 0.026, 0.1, 40 ), ch, 0, H + 0.05, 0.062, g );
	const spout = new THREE.CatmullRomCurve3( [ new V3( 0, H + 0.075, 0.065 ), new V3( 0, H + 0.095, 0.115 ), new V3( 0, H + 0.085, 0.17 ), new V3( 0, H + 0.062, 0.182 ) ] );
	mesh( new THREE.TubeGeometry( spout, 48, 0.0125, 24 ), ch, 0, 0, 0, g );
	mesh( new THREE.CylinderGeometry( 0.02, 0.022, 0.028, 40 ), ch, 0, H + 0.116, 0.062, g );
	const lever = mesh( roundedBox( 0.018, 0.01, 0.085, 0.0048, 12 ), ch, 0, H + 0.14, 0.09, g ); lever.rotation.x = - 0.2;
	return g;

}
