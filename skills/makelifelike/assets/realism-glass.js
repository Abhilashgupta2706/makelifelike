/**
 * realism-glass.js  (part of the makelifelike skill)
 *
 * Glass, liquids, packaged goods and mirrors for three.js (r188, WebGLRenderer). Units are METRES.
 * Every create* function returns a THREE.Group standing on y = 0, centred on x/z.
 *
 * Needs scene.environment (RoomEnvironment or an HDRI): glass is only reflection and refraction,
 * so without surroundings it looks invisible. Put something with contrast behind it.
 *
 * How the layering works. three.js draws transmissive materials over a copy of the OPAQUE scene
 * only, so one glass object never shows through another. Therefore:
 *  - empty vessel: the wall itself is the transmissive body;
 *  - vessel with clear liquid: the liquid is the transmissive body, and the wall is two thin
 *    overlays (rim darkening/tint multiplied, reflections added);
 *  - frosted or plastic wall: the wall is transmissive and the liquid inside is opaque.
 * Limit: a filled glass standing behind another transmissive object is not seen through it.
 */
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const V2 = THREE.Vector2;
const mm = 0.001;

/* ---------------------------------------------------------------- materials */

const GLASS = {
	clear: { roughness: 0.0, ior: 1.52, tint: 0xf6fbf9, distance: 0.4 },
	frosted: { roughness: 0.42, ior: 1.52, tint: 0xf4f8f8, distance: 0.4 },
	tinted: { roughness: 0.02, ior: 1.52, tint: 0x5fae7c, distance: 0.022 },
	fluted: { roughness: 0.03, ior: 1.52, tint: 0xf4faf8, distance: 0.3 },
	crystal: { roughness: 0.0, ior: 1.6, tint: 0xffffff, distance: 1, dispersion: 0.35 }
};

/** Transmissive glass. type: clear | frosted | tinted | fluted | crystal. */
export function glassMaterial( type = 'clear', { tint, thickness = 3 * mm, roughness } = {} ) {

	const g = GLASS[ type ] || GLASS.clear;
	return new THREE.MeshPhysicalMaterial( {
		transmission: 1, metalness: 0, roughness: roughness ?? g.roughness, ior: g.ior,
		thickness, attenuationColor: new THREE.Color( tint ?? g.tint ), attenuationDistance: g.distance,
		dispersion: g.dispersion || 0, specularIntensity: 1, envMapIntensity: 1.3
	} );

}

/** Liquid. clear liquids transmit; opaque ones (milk, coffee, juice, cream) do not. */
export function liquidMaterial( color = 0xf2fbff, { opaque = false, depth = 0.06, distance = 0.08, roughness } = {} ) {

	if ( opaque ) return new THREE.MeshPhysicalMaterial( { color, roughness: roughness ?? 0.25, ior: 1.34 } );
	return new THREE.MeshPhysicalMaterial( {
		transmission: 1, roughness: roughness ?? 0, ior: 1.34, thickness: depth,
		attenuationColor: new THREE.Color( color ), attenuationDistance: distance
	} );

}

function rimMaterial( tint, strength ) {

	return new THREE.ShaderMaterial( {
		uniforms: { tint: { value: new THREE.Color( tint ).convertLinearToSRGB() }, strength: { value: strength } },
		vertexShader: `varying vec3 n, v;
			void main() { vec4 p = modelViewMatrix * vec4( position, 1.0 ); n = normalMatrix * normal; v = - p.xyz; gl_Position = projectionMatrix * p; }`,
		fragmentShader: `uniform vec3 tint; uniform float strength; varying vec3 n, v;
			void main() { float f = 1.0 - abs( dot( normalize( n ), normalize( v ) ) );
				gl_FragColor = vec4( tint * ( 1.0 - strength * pow( f, 2.5 ) ), 1.0 ); }`,
		transparent: true, depthWrite: false,
		blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor
	} );

}

function reflectionMaterial( ior = 1.52, flat = false ) {

	return new THREE.MeshPhysicalMaterial( {
		color: 0x000000, roughness: 0.015, ior, envMapIntensity: 1.8, flatShading: flat,
		transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
	} );

}

const metal = ( color = 0xd9dade, roughness = 0.22 ) => new THREE.MeshStandardMaterial( { color, metalness: 1, roughness } );
const plastic = ( color, roughness = 0.35 ) => new THREE.MeshStandardMaterial( { color, roughness } );

function mesh( geometry, material, parent, y = 0 ) {

	const m = new THREE.Mesh( geometry, material );
	m.position.y = y;
	m.castShadow = ! ( material.transmission > 0 || material.transparent );
	m.receiveShadow = ! material.transparent;
	parent.add( m );
	return m;

}

/** Adds the thin-wall overlay pair for a wall whose interior is drawn by something else. */
function shell( geometry, group, { tint = 0xffffff, edge = 0.55, ior = 1.52, flat = false } = {} ) {

	mesh( geometry, rimMaterial( tint, edge ), group ).renderOrder = 1;
	mesh( geometry, reflectionMaterial( ior, flat ), group ).renderOrder = 2;

}

/* ---------------------------------------------------------------- geometry */

/** Radius at height y on a profile of [radius, y] points with rising y. */
function radiusAt( profile, y ) {

	if ( y <= profile[ 0 ][ 1 ] ) return profile[ 0 ][ 0 ];
	for ( let i = 1; i < profile.length; i ++ ) {

		const [ r1, y1 ] = profile[ i ], [ r0, y0 ] = profile[ i - 1 ];
		if ( y <= y1 ) return y1 === y0 ? r1 : r0 + ( r1 - r0 ) * ( y - y0 ) / ( y1 - y0 );

	}

	return profile[ profile.length - 1 ][ 0 ];

}

function lathe( points, segments = 96, crease = 0.7 ) {

	const g = new THREE.LatheGeometry( points.map( ( [ r, y ] ) => new V2( Math.max( r, 0 ), y ) ), segments );
	const out = toCreasedNormals( g, crease );
	g.dispose();
	return out;

}

/** Cavity profile [r, y] from floor to top: outer minus wall, with a rounded inside corner. */
function cavity( outer, wall, floor, top, steps = 40 ) {

	const pts = [], round = Math.min( 6 * mm, ( top - floor ) / 4 );
	for ( let i = 0; i <= steps; i ++ ) {

		const t = i / steps, y = floor + ( top - floor ) * t * ( i < steps / 4 ? 0.4 + 2.4 * t : 1 );
		const k = Math.min( 1, ( y - floor ) / round );
		pts.push( [ Math.max( 0.2 * mm, radiusAt( outer, y ) - wall - round * ( 1 - Math.sqrt( k * ( 2 - k ) ) ) ), y ] );

	}

	return pts;

}

/** Liquid body in a cavity, filled to `level`, with the meniscus climbing the wall. */
function liquidGeometry( cav, level, { segments = 96, rise = 2.2 * mm } = {} ) {

	const gap = 0.25 * mm, floor = cav[ 0 ][ 1 ];
	const R = Math.max( radiusAt( cav, level ) - gap, mm );
	const pts = [[ 0, floor + gap ]];
	for ( const [ r, y ] of cav ) if ( y < level ) pts.push( [ r - gap, y + gap ] );
	pts.push( [ R, level + rise ] );
	for ( const d of [ 0.5, 1.2, 2.4, 4.5, 8 ] ) if ( d * mm < R ) pts.push( [ R - d * mm, level + rise * Math.exp( - d / 1.6 ) ] );
	pts.push( [ 0, level ] );
	return lathe( pts, segments, 1.1 );

}

/** Radial ribs (fluted glass, water-bottle ribs). */
function flute( geometry, count, depth, yMin, yMax ) {

	const p = geometry.attributes.position;
	for ( let i = 0; i < p.count; i ++ ) {

		const x = p.getX( i ), y = p.getY( i ), z = p.getZ( i ), r = Math.hypot( x, z );
		if ( r < mm || y < yMin || y > yMax ) continue;
		const k = 1 + depth * ( Math.abs( Math.sin( Math.atan2( x, z ) * count / 2 ) ) - 0.6 ) / r;
		p.setXYZ( i, x * k, y, z * k );

	}

	const out = toCreasedNormals( geometry, 0.9 );
	geometry.dispose();
	return out;

}

/* ---------------------------------------------------------------- labels */

/** Generic printed label. No brand marks: only the words you pass. */
export function labelTexture( { title = 'EAU', sub = '', foot = '', bg = '#f2eee4', fg = '#1d1b18', width = 1024, height = 512, wrap = false } = {} ) {

	const c = document.createElement( 'canvas' );
	c.width = width; c.height = height;
	const g = c.getContext( '2d' );
	g.fillStyle = bg; g.fillRect( 0, 0, width, height );
	for ( let i = 0; i < width * height / 90; i ++ ) {

		g.fillStyle = i % 2 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.05)';
		g.fillRect( ( i * 7919 ) % width, ( i * 104729 ) % height, 2, 2 );

	}

	// a full wrap repeats the print front and back so it reads from any side
	for ( const cx of wrap ? [ width * 0.25, width * 0.75 ] : [ width / 2 ] ) {

		const w = ( wrap ? width * 0.28 : width * 0.82 );
		g.fillStyle = g.strokeStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
		g.lineWidth = Math.max( 2, height / 160 );
		g.strokeRect( cx - w / 2, height * 0.08, w, height * 0.84 );
		g.font = `600 ${ height * 0.24 }px Georgia, serif`; g.fillText( title, cx, height * 0.38, w * 0.88 );
		g.fillRect( cx - w * 0.18, height * 0.55, w * 0.36, g.lineWidth );
		g.font = `${ height * 0.09 }px Helvetica, Arial, sans-serif`;
		g.fillText( sub, cx, height * 0.67, w * 0.88 ); g.fillText( foot, cx, height * 0.81, w * 0.88 );

	}

	const t = new THREE.CanvasTexture( c );
	t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
	return t;

}

const paper = ( map, roughness = 0.6 ) => new THREE.MeshStandardMaterial( { map, roughness } );

function wrapLabel( group, radius, y, h, map, arc = Math.PI * 2 ) {

	const g = new THREE.CylinderGeometry( radius, radius, h, 96, 1, true, arc >= Math.PI * 2 ? - Math.PI / 2 : - arc / 2, arc );
	return mesh( g, paper( map ), group, y );

}

/* ---------------------------------------------------------------- drinking glasses */

const SHAPES = { // outer [radius, y] in mm, wall, inner floor height
	tumbler: { p: [[ 0, 3 ], [ 30, 0 ], [ 34, 1 ], [ 35.5, 5 ], [ 40, 95 ]], wall: 2, floor: 14 },
	highball: { p: [[ 0, 3 ], [ 28, 0 ], [ 31, 2 ], [ 32, 6 ], [ 34, 150 ]], wall: 1.6, floor: 13 },
	pint: { p: [[ 0, 3 ], [ 28, 0 ], [ 31, 3 ], [ 37, 90 ], [ 42.5, 112 ], [ 42, 125 ], [ 41, 150 ]], wall: 2, floor: 12 },
	wine: { p: [[ 0, 3 ], [ 35, 0 ], [ 36, 1.2 ], [ 26, 3 ], [ 7, 7 ], [ 3.8, 18 ], [ 3.6, 82 ], [ 7, 90 ], [ 24, 99 ], [ 37, 115 ], [ 42, 135 ], [ 39, 165 ], [ 33, 200 ]], wall: 1.2, floor: 95 },
	martini: { p: [[ 0, 2 ], [ 35, 0 ], [ 36, 1.2 ], [ 8, 5 ], [ 3.5, 14 ], [ 3.5, 95 ], [ 6, 101 ], [ 57, 165 ]], wall: 1.2, floor: 103 }
};

/**
 * shape: tumbler | highball | pint | wine | martini. type: clear | frosted | tinted | fluted | crystal.
 * fill: 0..1 of the cavity height. liquid: colour. opaque: milk, juice, coffee.
 */
export function createDrinkingGlass( { shape = 'tumbler', type = 'clear', fill = 0, liquid = 0xf2fbff, opaque = false, distance = 0.08, tint } = {} ) {

	const s = SHAPES[ shape ] || SHAPES.tumbler;
	const outer = s.p.map( ( [ r, y ] ) => [ r * mm, y * mm ] ), wall = s.wall * mm, floor = s.floor * mm;
	const top = outer[ outer.length - 1 ][ 1 ], rimR = outer[ outer.length - 1 ][ 0 ];
	const cav = cavity( outer, wall, floor, top );
	const rim = [];
	for ( let i = 1; i < 8; i ++ ) { const a = i / 8 * Math.PI; rim.push( [ rimR - wall / 2 + Math.cos( a ) * wall / 2, top + Math.sin( a ) * wall / 2 ] ); }
	const profile = [ ...outer, ...rim, ...cav.slice().reverse(), [ 0, floor ]];
	const crystal = type === 'crystal';
	let geo = lathe( profile, crystal ? 24 : type === 'fluted' ? 288 : 96, crystal ? 0.2 : 0.7 );
	if ( type === 'fluted' ) geo = flute( geo, 22, 2.4 * mm, floor, top - 8 * mm );

	const group = new THREE.Group(), g = GLASS[ type ] || GLASS.clear;
	const filled = fill > 0, ownWall = ! filled || type === 'frosted';
	if ( ownWall ) {

		mesh( geo, glassMaterial( type, { tint, thickness: wall * 3 } ), group );
		if ( type !== 'frosted' ) shell( geo, group, { tint: tint ?? g.tint, edge: 0.45, ior: g.ior } );
		else mesh( geo, reflectionMaterial(), group ).renderOrder = 2;

	} else shell( geo, group, { tint: tint ?? g.tint, ior: g.ior, edge: 0.65 } );

	// thick base reads as a dense lens line
	mesh( new THREE.TorusGeometry( radiusAt( outer, floor ) - wall, 0.5 * mm, 8, 96 ).rotateX( Math.PI / 2 ), reflectionMaterial(), group, floor );

	if ( filled ) {

		const level = floor + ( top - floor ) * Math.min( fill, 0.95 );
		const solid = opaque || type === 'frosted';
		mesh( liquidGeometry( cav, level ), liquidMaterial( liquid, { opaque: solid, depth: radiusAt( cav, level ) * 2, distance } ), group );

	}

	return group;

}

/* ---------------------------------------------------------------- bottles */

const BOTTLES = {
	wine: { p: [[ 0, 14 ], [ 24, 4 ], [ 33, 0 ], [ 37, 4 ], [ 37.5, 190 ], [ 34, 212 ], [ 22, 232 ], [ 15, 248 ], [ 14, 296 ], [ 15.5, 298 ], [ 15.5, 305 ]], wall: 3, color: 0x3d6b33, liquid: 0x240408, cap: 0x6d1420, capH: 45, label: [ 55, 100 ] },
	beer: { p: [[ 0, 6 ], [ 26, 0 ], [ 30.5, 5 ], [ 31, 130 ], [ 27, 152 ], [ 15, 180 ], [ 12.5, 222 ], [ 14, 225 ], [ 14, 230 ]], wall: 2.5, color: 0xa4631c, liquid: 0x6b3305, cap: 0xc7a24a, capH: 8, label: [ 35, 85 ] },
	water: { p: [[ 0, 6 ], [ 24, 0 ], [ 32, 6 ], [ 33, 14 ], [ 33, 80 ], [ 31, 90 ], [ 33, 100 ], [ 33, 160 ], [ 27, 180 ], [ 14, 200 ], [ 13, 213 ]], wall: 0.5, color: 0xf2faff, liquid: 0xf0fbff, cap: 0x2a6fc9, capH: 14, label: [ 102, 55 ] }
};

/** kind: wine | beer | water (PET). fill 0..1. cap false leaves it open. */
export function createBottle( { kind = 'wine', fill = 0.82, cap = true, label, color, liquid } = {} ) {

	const s = BOTTLES[ kind ] || BOTTLES.wine;
	const outer = s.p.map( ( [ r, y ] ) => [ r * mm, y * mm ] ), wall = s.wall * mm;
	const [ topR, top ] = outer[ outer.length - 1 ], floor = outer[ 0 ][ 1 ] + Math.max( wall, 2 * mm );
	const cav = cavity( outer, wall, floor, top, 80 );
	let geo = lathe( [ ...outer, [ topR - wall, top ]] );
	if ( kind === 'water' ) geo = flute( geo, 6, 1.4 * mm, 16 * mm, 78 * mm );

	const group = new THREE.Group(), tint = color ?? s.color;
	const pet = kind === 'water';
	if ( pet ) {

		mesh( geo, glassMaterial( 'clear', { thickness: 0.6 * mm, roughness: 0.04, tint } ), group );
		shell( geo, group, { tint: 0xf4faff, edge: 0.4, ior: 1.57 } );

	} else shell( geo, group, { tint, edge: 0.8 } );

	if ( fill > 0 ) {

		const level = floor + ( top - floor ) * Math.min( fill, 0.9 );
		// PET: the wall is the transmissive body, so water is drawn as a faint surface and body
		const m = pet
			? new THREE.MeshPhysicalMaterial( { color: 0x8fb4c4, transparent: true, opacity: 0.16, roughness: 0, ior: 1.34, depthWrite: false } )
			: liquidMaterial( liquid ?? s.liquid, { opaque: kind === 'wine', depth: radiusAt( cav, level ) * 2, distance: 0.03, roughness: 0.08 } );
		mesh( liquidGeometry( cav, level ), m, group );

	}

	const info = label === false ? null : {
		title: kind === 'wine' ? 'ROUGE' : kind === 'beer' ? 'LAGER' : 'WATER',
		sub: kind === 'wine' ? 'dry red wine' : kind === 'beer' ? 'cold brewed' : 'natural spring',
		foot: kind === 'wine' ? '750 ml' : kind === 'beer' ? '330 ml' : '500 ml', ...label
	};
	if ( info ) wrapLabel( group, radiusAt( outer, s.label[ 0 ] * mm ) + 0.4 * mm, ( s.label[ 0 ] + s.label[ 1 ] / 2 ) * mm, s.label[ 1 ] * mm, labelTexture( { ...info, wrap: true } ) );

	if ( cap ) {

		const h = s.capH * mm, r = topR + 1.2 * mm;
		const g = lathe( [[ topR + 0.3 * mm, 0 ], [ r, 0.5 * mm ], [ r, h - mm ], [ r - mm, h ], [ 0, h ]] );
		mesh( pet ? flute( g, 60, 0.35 * mm, mm, h - 2 * mm ) : g, pet ? plastic( s.cap ) : metal( s.cap, 0.35 ), group, top - h + 2 * mm );

	}

	return group;

}

/* ---------------------------------------------------------------- perfume */

/**
 * shape: square | cylinder | disc | faceted. capOn false shows the spray head.
 * The glass is a heavy-walled body with a thick base; the juice sits inside with a dip tube.
 */
export function createPerfume( { shape = 'square', fill = 0.85, juice = 0xf0c98c, capOn = true, capColor = 0xd8c08a, capRoughness = 0.18, label = {} } = {} ) {

	const group = new THREE.Group(), mmv = ( a ) => a.map( ( v ) => v * mm );
	let body, liquid, H, front, labelW, depth, flat = false;
	const wall = 4 * mm, base = 11 * mm;

	if ( shape === 'square' || shape === 'disc' ) {

		const [ w, h, d ] = mmv( shape === 'square' ? [ 62, 80, 30 ] : [ 76, 76, 30 ] );
		H = h; depth = d; front = d / 2; labelW = w * 0.62;
		const fh = Math.min( fill, 0.92 ) * ( h - base - wall );
		if ( shape === 'square' ) {

			body = new RoundedBoxGeometry( w, h, d, 6, 5 * mm ).translate( 0, h / 2, 0 );
			liquid = new RoundedBoxGeometry( w - 2 * wall, fh, d - 2 * wall, 4, 2.5 * mm ).translate( 0, base + fh / 2, 0 );

		} else {

			const disc = ( r, t, bevel ) => lathe( [[ 0, - t / 2 ], [ r - bevel, - t / 2 ], [ r - bevel * 0.3, - t / 2 + bevel * 0.3 ], [ r, - t / 2 + bevel ], [ r, t / 2 - bevel ], [ r - bevel * 0.3, t / 2 - bevel * 0.3 ], [ r - bevel, t / 2 ], [ 0, t / 2 ]], 96, 1 ).rotateX( Math.PI / 2 ).translate( 0, h / 2, 0 );
			body = disc( w / 2, d, 9 * mm );
			// circle cut flat at the fill line
			const r = w / 2 - wall, cut = - r + 2 * r * Math.min( fill, 0.92 );
			const a = Math.asin( Math.max( - 1, Math.min( 1, cut / r ) ) );
			const sh = new THREE.Shape().absarc( 0, 0, r, a, Math.PI - a, true );
			liquid = new THREE.ExtrudeGeometry( sh, { depth: d - 2 * wall, bevelEnabled: false, curveSegments: 64 } ).translate( 0, h / 2, - d / 2 + wall );

		}

	} else {

		flat = shape === 'faceted';
		const p = ( flat ? [[ 0, 0 ], [ 22, 0 ], [ 33, 18 ], [ 33, 52 ], [ 19, 78 ], [ 10, 82 ]] : [[ 0, 2 ], [ 23, 0 ], [ 26, 3 ], [ 26, 82 ], [ 23, 87 ], [ 10, 89 ]] ).map( mmv );
		H = p[ p.length - 1 ][ 1 ]; const R = Math.max( ...p.map( ( q ) => q[ 0 ] ) );
		depth = R * 2; labelW = R * 1.15; front = flat ? R * Math.cos( Math.PI / 8 ) : R;
		body = lathe( p, flat ? 8 : 96, flat ? 0.2 : 0.7 );
		if ( flat ) body.rotateY( Math.PI / 8 );
		const cav = cavity( p, wall, base, H - wall );
		liquid = liquidGeometry( cav, base + ( H - wall - base ) * Math.min( fill, 0.92 ), { segments: flat ? 8 : 96, rise: 1.2 * mm } );
		if ( flat ) { liquid.rotateY( Math.PI / 8 ); liquid = toCreasedNormals( liquid, 0.2 ); }

	}

	mesh( liquid, liquidMaterial( juice, { depth: depth * 0.8, distance: 0.022 } ), group );
	shell( body, group, { edge: 0.75, ior: shape === 'faceted' ? 1.6 : 1.52, flat } );

	// dip tube: dark-edged clear plastic, visible through the juice
	mesh( new THREE.CylinderGeometry( mm, mm, H - base, 8 ), plastic( 0xd9cfbd, 0.2 ), group, base + ( H - base ) / 2 ).position.x = 2 * mm;

	// crimped collar and ferrule
	mesh( lathe( [[ 0, 0 ], [ 9.5, 0 ], [ 10, 1 ], [ 10, 3 ], [ 8, 3.4 ], [ 8, 9 ], [ 7, 10 ], [ 0, 10 ]].map( mmv ) ), metal(), group, H - mm );
	if ( capOn ) {

		const cap = shape === 'square' || shape === 'disc'
			? new RoundedBoxGeometry( 27 * mm, 26 * mm, 22 * mm, 4, 2 * mm ).translate( 0, 13 * mm, 0 )
			: lathe( [[ 0, 0 ], [ 14.5, 0 ], [ 15, 0.8 ], [ 15, 29 ], [ 14, 30 ], [ 0, 30 ]].map( mmv ), flat ? 8 : 64, flat ? 0.2 : 0.7 );
		mesh( cap, metal( capColor, capRoughness ), group, H + 3 * mm );

	} else {

		mesh( new THREE.CylinderGeometry( 2.5 * mm, 2.5 * mm, 5 * mm, 24 ), metal(), group, H + 11 * mm );
		mesh( lathe( [[ 0, 0 ], [ 6, 0 ], [ 6.4, 1 ], [ 6.4, 9 ], [ 5.4, 10.5 ], [ 0, 10.5 ]].map( mmv ), 48 ), plastic( 0x17171a, 0.3 ), group, H + 13 * mm );
		mesh( new THREE.CircleGeometry( 0.8 * mm, 16 ), plastic( 0x000000, 0.6 ), group, H + 19 * mm ).position.z = 6.45 * mm;

	}

	if ( label !== false ) {

		const map = labelTexture( { title: 'ÉLAN', sub: 'eau de parfum', foot: '50 ml', bg: '#f4efe3', width: 640, height: 480, ...label } );
		const lw = labelW, lh = lw * 0.75, y = H * 0.45;
		if ( shape === 'cylinder' ) wrapLabel( group, front + 0.3 * mm, y, lh, map, lw / front );
		else mesh( new THREE.PlaneGeometry( flat ? Math.min( lw, 23 * mm ) : lw, flat ? Math.min( lw, 23 * mm ) * 0.75 : lh ), paper( map, 0.45 ), group, y ).position.z = front + 0.25 * mm;

	}

	return group;

}

/* ---------------------------------------------------------------- jar, can, carton */

/** Cosmetic cream jar, frosted glass with metal screw lid. open: lid off, cream visible. */
export function createJar( { radius = 0.032, height = 0.038, open = false, cream = 0xf6ece2, lid = 0xcfd2d6, label = {} } = {} ) {

	const g = new THREE.Group(), R = radius, H = height;
	const body = lathe( [[ 0, mm ], [ R - 4 * mm, 0 ], [ R - mm, 2 * mm ], [ R, 6 * mm ], [ R, H - 4 * mm ], [ R - 2.5 * mm, H ], [ R - 4 * mm, H + 4 * mm ], [ R - 7 * mm, H + 4 * mm ], [ R - 7 * mm, H - 6 * mm ], [ 0, H - 8 * mm ]] );
	// frosted walls hide detail, so a tinted opaque body with a clearcoat reads as filled frosted glass
	mesh( body, new THREE.MeshPhysicalMaterial( { color: 0xe4e8e6, roughness: 0.45, transmission: 0.55, thickness: 8 * mm, ior: 1.5 } ), g );
	mesh( new THREE.CylinderGeometry( R - 6 * mm, R - 8 * mm, H * 0.55, 64 ), plastic( cream, 0.4 ), g, H * 0.4 );
	if ( open ) mesh( lathe( [[ R - 7.2 * mm, H - 3 * mm ], [ R - 13 * mm, H - mm ], [ R * 0.35, H - 2 * mm ], [ 0, H + 3 * mm ]], 64 ), plastic( cream, 0.32 ), g );
	const lr = R - 1.5 * mm, lh = 14 * mm;
	const cap = mesh( lathe( [[ lr - mm, 0 ], [ lr, mm ], [ lr, lh - 1.5 * mm ], [ lr - 1.5 * mm, lh ], [ 0, lh ]] ), metal( lid, 0.3 ), g, H + mm );
	if ( open ) cap.position.set( R * 2.2, 0, 0 );
	if ( label !== false ) wrapLabel( g, R + 0.3 * mm, H * 0.48, H * 0.55, labelTexture( { title: 'CRÈME', sub: 'daily moisturiser', foot: '50 ml', width: 640, height: 360, ...label } ), 1.9 );
	return g;

}

/** 330 ml style aluminium can with domed base, necked top, raised rim and pull tab. */
export function createCan( { color = '#b3271e', label = {} } = {} ) {

	const g = new THREE.Group(), v = ( a ) => a.map( ( x ) => x * mm );
	mesh( lathe( [[ 0, 9 ], [ 18, 6 ], [ 24, 0 ], [ 27, 1 ], [ 33, 10 ]].map( v ) ), metal( 0xd5d7da, 0.3 ), g );
	mesh( lathe( [[ 33, 10 ], [ 33, 100 ]].map( v ) ), new THREE.MeshPhysicalMaterial( {
		map: labelTexture( { title: 'SPARK', sub: 'sparkling citrus', foot: '330 ml', bg: color, fg: '#fdf6e8', width: 1024, height: 448, wrap: true, ...label } ),
		roughness: 0.3, metalness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.15 } ), g ).rotation.y = - Math.PI / 2;
	mesh( lathe( [[ 33, 100 ], [ 32, 105 ], [ 27.5, 113 ], [ 27.5, 115 ], [ 26.5, 116 ], [ 25.5, 115 ], [ 25, 112 ], [ 22, 111.5 ], [ 0, 112.5 ]].map( v ) ), metal( 0xd5d7da, 0.26 ), g );
	const tab = new THREE.Shape().absellipse( 0, 0, 6 * mm, 10 * mm, 0, Math.PI * 2 );
	tab.holes.push( new THREE.Path().absellipse( 0, - 4 * mm, 3.5 * mm, 3.8 * mm, 0, Math.PI * 2, true ) );
	mesh( new THREE.ExtrudeGeometry( tab, { depth: 0.6 * mm, bevelSize: 0.4 * mm, bevelThickness: 0.3 * mm, bevelSegments: 2 } ).rotateX( - Math.PI / 2 ), metal( 0xc4c7cc, 0.3 ), g, 113 * mm ).position.z = - 3 * mm;
	mesh( new THREE.CylinderGeometry( 2 * mm, 2 * mm, 1.5 * mm, 16 ), metal(), g, 113.5 * mm );
	return g;

}

/** Gable-top drinks carton (about 1 litre at default size). */
export function createCarton( { width = 0.07, height = 0.195, bg = '#e9edf0', fg = '#1c4a7a', label = {} } = {} ) {

	const g = new THREE.Group(), w = width, h = height, ridge = w * 0.5, fin = 12 * mm, a = w / 2;
	const face = paper( labelTexture( { title: 'MILK', sub: 'whole, pasteurised', foot: '1 L', bg, fg, width: 384, height: 1024, ...label } ), 0.42 );
	const plain = new THREE.MeshStandardMaterial( { color: bg, roughness: 0.42 } );
	mesh( new THREE.BoxGeometry( w, h, w ), [ face, plain, plain, plain, face, plain ], g, h / 2 ).castShadow = true;
	// two sloping roof panels and two folded gable ends
	const P = ( x, y, z ) => [ x, h + y, z ];
	const tris = [];
	const quad = ( p, q, r, s ) => tris.push( ...p, ...q, ...r, ...p, ...r, ...s );
	quad( P( - a, 0, a ), P( a, 0, a ), P( a, ridge, 0 ), P( - a, ridge, 0 ) );
	quad( P( a, 0, - a ), P( - a, 0, - a ), P( - a, ridge, 0 ), P( a, ridge, 0 ) );
	for ( const sx of [ - 1, 1 ] ) {

		const c0 = P( sx * a, 0, sx * a ), c1 = P( sx * a, 0, - sx * a ), tip = P( sx * a, ridge, 0 ), mid = P( sx * a * 0.6, ridge * 0.45, 0 );
		tris.push( ...c0, ...c1, ...mid, ...c1, ...tip, ...mid, ...tip, ...c0, ...mid );

	}

	const roof = new THREE.BufferGeometry();
	roof.setAttribute( 'position', new THREE.Float32BufferAttribute( tris, 3 ) );
	roof.computeVertexNormals();
	const roofMat = new THREE.MeshStandardMaterial( { color: bg, roughness: 0.42, side: THREE.DoubleSide, flatShading: true } );
	mesh( roof, roofMat, g );
	mesh( new THREE.BoxGeometry( w, fin, 1.6 * mm ), plain, g, h + ridge + fin / 2 - mm );
	return g;

}

/* ---------------------------------------------------------------- mirror */

/**
 * True planar mirror facing +z, bottom of frame on y = 0. It re-renders the scene each frame:
 * keep to one or two, and lower `resolution` for small mirrors.
 */
export function createMirror( { width = 0.6, height = 0.8, frame = 0.025, frameColor = 0x8a6a3c, resolution = 1024, round = false } = {} ) {

	const g = new THREE.Group();
	const geo = round ? new THREE.CircleGeometry( width / 2, 96 ) : new THREE.PlaneGeometry( width, height );
	const h = round ? width : height;
	// Reflector blends `color` as an overlay: mid grey is neutral, slightly below = real silvering loss
	const mirror = new Reflector( geo, {
		color: 0x787c7b, clipBias: 0.0005, multisample: 4,
		textureWidth: Math.round( resolution * Math.min( 1, width / h ) ), textureHeight: Math.round( resolution * Math.min( 1, h / width ) )
	} );
	mirror.position.set( 0, h / 2 + frame, 0 );
	g.add( mirror );
	const mat = metal( frameColor, 0.35 ), t = 0.018;
	if ( round ) {

		mesh( new THREE.TorusGeometry( width / 2 + frame / 2, frame / 2, 20, 128 ), mat, g, h / 2 + frame );
		mesh( new THREE.CylinderGeometry( width / 2 + frame / 2, width / 2 + frame / 2, t, 96 ).rotateX( Math.PI / 2 ), mat, g, h / 2 + frame ).position.z = - t / 2 - 0.0005;

	} else {

		const bar = ( bw, bh, x, y ) => { mesh( new RoundedBoxGeometry( bw, bh, t, 3, Math.min( bw, bh, t ) * 0.25 ), mat, g, y ).position.x = x; };
		bar( width + 2 * frame, frame, 0, frame / 2 );
		bar( width + 2 * frame, frame, 0, h + 1.5 * frame );
		bar( frame, h, - width / 2 - frame / 2, h / 2 + frame );
		bar( frame, h, width / 2 + frame / 2, h / 2 + frame );
		mesh( new THREE.BoxGeometry( width, h, t / 2 ), plastic( 0x222222, 0.7 ), g, h / 2 + frame ).position.z = - t / 4 - 0.001;

	}

	g.userData.mirror = mirror;
	return g;

}
