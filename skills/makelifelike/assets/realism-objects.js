/**
 * realism-objects.js  (part of the makelifelike skill)
 *
 * Unbranded tech, electrical and street objects for three.js (tested r188, WebGLRenderer).
 * Units are METRES, y is up, each object faces +z and stands on y = 0 unless noted.
 * Needs realism-interiors.js beside it, and an environment map (envStudio / envFromSky / HDRI).
 *
 * Small things:  smartphone, charger, cable
 * Home:          tv, ceilingFan, tableFan, tubeLight, bulb, pendantLamp
 * Outdoor:       streetLamp, satelliteDish, yagiAntenna, cellTower, petrolPump
 * Materials:     concrete, cement, brick, plaster, paintedMetal
 * Fans return a group with userData.update(dtSeconds).
 */
import * as THREE from 'three';
import { proceduralMaps, canvasTexture, roundedBox } from './realism-interiors.js';

const V = ( x, y, z ) => new THREE.Vector3( x, y, z );
const clamp = THREE.MathUtils.clamp;

function add( parent, geo, mat, x = 0, y = 0, z = 0 ) {
	const m = new THREE.Mesh( geo, mat );
	m.position.set( x, y, z );
	m.castShadow = m.receiveShadow = true;
	parent.add( m );
	return m;
}
const group = ( name ) => Object.assign( new THREE.Group(), { name } );
const cyl = ( r1, r2, h, s = 32 ) => new THREE.CylinderGeometry( r1, r2, h, s );
const std = ( color, roughness = 0.5, metalness = 0, p = {} ) => new THREE.MeshStandardMaterial( { color, roughness, metalness, ...p } );
const coat = ( color, roughness = 0.35, p = {} ) => new THREE.MeshPhysicalMaterial( { color, roughness, clearcoat: 0.6, clearcoatRoughness: 0.12, ...p } );
const glow = ( color, intensity ) => std( 0x111111, 0.6, 0, { emissive: color, emissiveIntensity: intensity } );

/** Straight round member between two points. */
function rod( parent, a, b, r, mat, s = 12 ) {
	const d = b.clone().sub( a ), m = add( parent, cyl( r, r, d.length(), s ), mat );
	m.position.copy( a ).addScaledVector( d, 0.5 );
	m.quaternion.setFromUnitVectors( V( 0, 1, 0 ), d.normalize() );
	return m;
}
/** Smooth tube through points (wires, hoses, cables). */
function wire( parent, pts, r, mat, seg = 80 ) {
	return add( parent, new THREE.TubeGeometry( new THREE.CatmullRomCurve3( pts ), seg, r, 10 ), mat );
}
function roundedShape( w, h, r, S = new THREE.Shape() ) {
	const x = - w / 2, y = - h / 2;
	S.moveTo( x + r, y ); S.lineTo( x + w - r, y ); S.quadraticCurveTo( x + w, y, x + w, y + r );
	S.lineTo( x + w, y + h - r ); S.quadraticCurveTo( x + w, y + h, x + w - r, y + h );
	S.lineTo( x + r, y + h ); S.quadraticCurveTo( x, y + h, x, y + h - r );
	S.lineTo( x, y + r ); S.quadraticCurveTo( x, y, x + r, y );
	return S;
}
/** Flat rounded slab of thickness d, centred. */
function slab( w, h, d, r, bevel = 0.0012 ) {
	const g = new THREE.ExtrudeGeometry( roundedShape( w - 2 * bevel, h - 2 * bevel, Math.max( r - bevel, 1e-4 ) ), { depth: d - 2 * bevel, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 12 } );
	return g.translate( 0, 0, - d / 2 + bevel );
}
/** Flat rounded rectangle with 0..1 UVs, for screens. */
function face( w, h, r ) {
	const g = new THREE.ShapeGeometry( roundedShape( w, h, r ), 12 ), p = g.attributes.position, uv = g.attributes.uv;
	for ( let i = 0; i < p.count; i ++ ) uv.setXY( i, p.getX( i ) / w + 0.5, p.getY( i ) / h + 0.5 );
	return g;
}
function canvas( w, h, draw ) {
	const c = document.createElement( 'canvas' ); c.width = w; c.height = h;
	draw( c.getContext( '2d' ), w, h );
	return canvasTexture( c, { srgb: true } );
}
/** Emissive display under glossy cover glass. */
function display( tex, brightness = 0.9 ) {
	return new THREE.MeshPhysicalMaterial( { color: 0x020203, roughness: 0.3, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: brightness, clearcoat: 1, clearcoatRoughness: 0.02, specularIntensity: 0.4 } );
}
function text( g, s, x, y, px, col = '#fff', weight = 500, align = 'center' ) {
	g.fillStyle = col; g.font = `${weight} ${px}px Arial, sans-serif`; g.textAlign = align; g.fillText( s, x, y );
}

/* ------------------------------------------------------------------ */
/* Phones, chargers, cables                                             */
/* ------------------------------------------------------------------ */
function phoneUI( style, aspect ) {
	const W = 540, H = Math.round( W / aspect );
	return canvas( W, H, ( g ) => {
		const bg = g.createLinearGradient( 0, 0, W, H ); bg.addColorStop( 0, '#1b2a6b' ); bg.addColorStop( 0.55, '#7a3b8f' ); bg.addColorStop( 1, '#e0815a' );
		g.fillStyle = bg; g.fillRect( 0, 0, W, H );
		text( g, '09:41', 70, 46, 26, '#fff', 700 );
		g.fillStyle = '#fff'; g.fillRect( W - 90, 28, 44, 20 ); g.fillRect( W - 44, 33, 5, 10 );
		if ( style === 'lock' ) {
			text( g, '9:41', W / 2, H * 0.2, 150, '#fff', 300 ); text( g, 'Sunday, 27 December', W / 2, H * 0.25, 30 );
			g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.roundRect( 30, H * 0.62, W - 60, 120, 26 ); g.fill();
			text( g, 'Messages', 60, H * 0.62 + 48, 28, '#fff', 700, 'left' ); text( g, 'Reached home. Call you later.', 60, H * 0.62 + 90, 26, '#fff', 400, 'left' );
		} else {
			const cols = [ '#32c766', '#2f8cff', '#ff9f2e', '#f2495c', '#8d6bff', '#20b7c9', '#f2c230', '#eef0f4' ];
			const rows = Math.min( 6, Math.floor( ( H - 280 ) / 130 ) );
			for ( let r = 0; r < rows; r ++ ) for ( let c = 0; c < 4; c ++ ) {
				const x = 42 + c * 122, y = 90 + r * 130;
				g.fillStyle = cols[ ( r * 3 + c * 5 ) % cols.length ]; g.beginPath(); g.roundRect( x, y, 88, 88, 22 ); g.fill();
				g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc( x + 44, y + 44, 14 + ( r + c ) % 3 * 7, 0, 7 ); g.fill();
				text( g, [ 'Phone', 'Mail', 'Maps', 'Photos', 'Music', 'Notes', 'Clock', 'Files' ][ ( r * 4 + c ) % 8 ], x + 44, y + 112, 18 );
			}
			g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.roundRect( 24, H - 150, W - 48, 120, 34 ); g.fill();
			for ( let c = 0; c < 4; c ++ ) { g.fillStyle = cols[ c ]; g.beginPath(); g.roundRect( 48 + c * 118, H - 134, 88, 88, 22 ); g.fill(); }
		}
	} );
}

/**
 * Phone standing upright on its bottom edge, screen toward +z. Lay flat with rotation.x = -PI/2.
 * @param {'slab'|'notch'|'bar'|'flip'|'fold'|'keypad'} [o.type='slab']  bar = bezel top and bottom (older phone)
 */
export function smartphone( { type = 'slab', color = 0x23262c, screen = 'home', brightness = 0.85 } = {} ) {
	const g = group( 'Phone-' + type );
	const frame = std( 0x9a9da3, 0.28, 1 ), back = coat( color, 0.3 ), black = coat( 0x050506, 0.06, { clearcoat: 1 } );
	const lens = coat( 0x07101c, 0.02, { clearcoat: 1 } );
	const lenses = ( p, x, y, z, n ) => {
		add( p, slab( 0.03, n * 0.015 + 0.006, 0.002, 0.007, 0.0006 ), back, x, y, z );
		for ( let i = 0; i < n; i ++ ) {
			const ly = y + ( ( n - 1 ) / 2 - i ) * 0.015;
			add( p, cyl( 0.0065, 0.0065, 0.0016 ).rotateX( Math.PI / 2 ), frame, x, ly, z - 0.0016 );
			add( p, cyl( 0.0045, 0.0045, 0.0004 ).rotateX( Math.PI / 2 ), lens, x, ly, z - 0.0026 );
		}
	};
	const leaf = ( p, w, h, d, sw, sh, r, tex, y = 0 ) => {
		add( p, slab( w, h, d, r ), frame, 0, y, 0 );
		add( p, face( w - 0.0022, h - 0.0022, r - 0.001 ), black, 0, y, d / 2 + 0.00005 );
		add( p, face( w - 0.0022, h - 0.0022, r - 0.001 ), back, 0, y, - d / 2 - 0.00005 ).rotation.y = Math.PI;
		if ( tex ) add( p, face( sw, sh, Math.max( r - 0.004, 0.001 ) ), display( tex, brightness ), 0, y, d / 2 + 0.00012 ).castShadow = false;
		for ( const [ bx, by, bh ] of [ [ w / 2, h * 0.14, 0.016 ], [ - w / 2, h * 0.2, 0.012 ], [ - w / 2, h * 0.1, 0.012 ] ] ) add( p, roundedBox( 0.0016, bh, d * 0.45, 0.0006, 4 ), frame, bx, y + by, 0 );
	};
	let H;
	if ( type === 'keypad' ) {
		const W = 0.05, T = 0.014; H = 0.118;
		add( g, slab( W, H, T, 0.009, 0.003 ), back, 0, H / 2, 0 );
		add( g, face( 0.043, 0.05, 0.003 ), black, 0, H - 0.033, T / 2 + 0.0001 );
		add( g, face( 0.037, 0.043, 0.001 ), display( canvas( 240, 280, ( c ) => {
			c.fillStyle = '#9fc4e8'; c.fillRect( 0, 0, 240, 280 ); text( c, '09:41', 120, 130, 70, '#10233a', 700 );
			text( c, 'Sun 27 Dec', 120, 170, 24, '#10233a' ); text( c, 'Menu', 40, 262, 24, '#10233a', 700 ); text( c, 'Names', 192, 262, 24, '#10233a', 700 );
		} ), brightness * 0.7 ), 0, H - 0.033, T / 2 + 0.0002 );
		const key = coat( 0xb9bcc2, 0.4 ), labels = [ '1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#' ];
		labels.forEach( ( s, i ) => {
			const x = ( i % 3 - 1 ) * 0.0145, y = 0.044 - Math.floor( i / 3 ) * 0.011;
			add( g, slab( 0.012, 0.0082, 0.0022, 0.003, 0.0006 ), key, x, y, T / 2 + 0.0004 );
			add( g, new THREE.PlaneGeometry( 0.006, 0.006 ), std( 0xffffff, 0.5, 0, { map: canvas( 64, 64, ( c ) => text( c, s, 32, 50, 52, '#111', 700 ) ), transparent: true } ), x, y, T / 2 + 0.0017 );
		} );
		for ( const [ x, c ] of [ [ - 0.015, 0x2f9e55 ], [ 0.015, 0xc8392f ] ] ) add( g, slab( 0.012, 0.007, 0.002, 0.003, 0.0005 ), coat( c ), x, 0.056, T / 2 + 0.0004 );
		add( g, new THREE.TorusGeometry( 0.0055, 0.0016, 10, 32 ), frame, 0, 0.056, T / 2 + 0.0006 );
	} else if ( type === 'fold' ) {
		const W = 0.072; H = 0.154;
		const ui = phoneUI( screen, ( W * 2 - 0.006 ) / ( H - 0.006 ) );
		for ( const s of [ - 1, 1 ] ) {
			const half = group( 'leaf' ); half.position.y = H / 2; half.rotation.y = - s * 0.22; g.add( half );
			const inner = group( 'slab' ); inner.position.x = s * W / 2; half.add( inner );
			leaf( inner, W, H, 0.0058, 0, 0, 0.007 );
			const t = ui.clone(); t.repeat.set( 0.5, 1 ); t.offset.x = s < 0 ? 0 : 0.5;
			add( inner, face( W - 0.003, H - 0.006, 0.001 ), display( t, brightness ), - s * 0.0015, 0, 0.0031 );
			if ( s < 0 ) lenses( inner, 0, H * 0.3, - 0.0040, 3 );
		}
	} else if ( type === 'flip' ) {
		const W = 0.072, h = 0.083; H = h * 2;
		const ui = phoneUI( screen, ( W - 0.006 ) / ( H - 0.008 ) );
		for ( const s of [ - 1, 1 ] ) {
			const half = group( 'leaf' ); half.position.y = h; half.rotation.x = s < 0 ? 0 : - 0.42; g.add( half );
			const inner = group( 'slab' ); inner.position.y = s * h / 2; half.add( inner );
			leaf( inner, W, h, 0.007, 0, 0, 0.008 );
			const t = ui.clone(); t.repeat.set( 1, 0.5 ); t.offset.y = s < 0 ? 0 : 0.5;
			add( inner, face( W - 0.006, h - 0.004, 0.001 ), display( t, brightness ), 0, - s * 0.002, 0.0037 );
			if ( s > 0 ) lenses( inner, - 0.016, 0.018, - 0.0046, 2 );
		}
		rod( g, V( - W / 2 + 0.004, h, - 0.003 ), V( W / 2 - 0.004, h, - 0.003 ), 0.0036, frame );
	} else {
		const W = 0.0715, T = 0.0079, bar = type === 'bar'; H = bar ? 0.14 : 0.149;
		const body = group( 'body' ); body.position.y = H / 2; g.add( body );
		const sw = W - 0.0064, sh = bar ? H - 0.034 : H - 0.0064;
		leaf( body, W, H, T, sw, sh, bar ? 0.009 : 0.0105, phoneUI( screen, sw / sh ) );
		const z = T / 2 + 0.0003;
		if ( type === 'slab' ) add( body, new THREE.CircleGeometry( 0.0018, 24 ), black, 0, sh / 2 - 0.005, z );
		if ( type === 'notch' ) add( body, face( 0.028, 0.0062, 0.0028 ), black, 0, sh / 2 - 0.003, z );
		if ( bar ) { add( body, face( 0.012, 0.0016, 0.0007 ), frame, 0, H / 2 - 0.009, z ); add( body, new THREE.RingGeometry( 0.0052, 0.0061, 40 ), frame, 0, - H / 2 + 0.0085, z ); }
		lenses( body, - 0.016, H / 2 - 0.028, - T / 2 - 0.001, type === 'slab' ? 3 : 2 );
		add( body, slab( 0.009, 0.0031, 0.001, 0.0015, 0.0002 ), black, 0, - H / 2, 0 ).rotation.x = Math.PI / 2;
	}
	return g;
}

/**
 * Cable along points, with a small connector at each end.
 * @param {THREE.Vector3[]} points  at least 2. Keep them on the surface the cable rests on (y = radius).
 */
export function cable( { points, color = 0xe8e8e4, radius = 0.0018, plugs = true } = {} ) {
	const g = group( 'Cable' ), sheath = std( color, 0.45 ), steel = std( 0xc8c8cc, 0.25, 1 );
	const pts = points || [ V( - 0.2, 0.002, 0 ), V( - 0.08, 0.002, 0.07 ), V( 0.04, 0.002, - 0.04 ), V( 0.2, 0.002, 0.03 ) ];
	wire( g, pts, radius, sheath, pts.length * 40 );
	if ( plugs ) for ( const [ e, n ] of [ [ pts[ 0 ], pts[ 1 ] ], [ pts.at( - 1 ), pts.at( - 2 ) ] ] ) {
		const p = group( 'plug' ); p.position.copy( e ); p.lookAt( e.clone().multiplyScalar( 2 ).sub( n ) ); g.add( p );
		add( p, slab( 0.011, 0.006, 0.02, 0.0028, 0.0008 ), sheath, 0, 0, 0.009 );
		add( p, slab( 0.0083, 0.0025, 0.0075, 0.0012, 0.0002 ), steel, 0, 0, 0.022 );
	}
	return g;
}

/**
 * @param {'wall'|'pad'|'powerbank'} [o.type='wall']  wall = mains adapter lying on its back with two round pins.
 */
export function charger( { type = 'wall', color = 0xf0efeb } = {} ) {
	const g = group( 'Charger-' + type ), body = coat( color, 0.3 ), dark = std( 0x1a1b1e, 0.5 ), steel = std( 0xd0cfcb, 0.25, 1 );
	if ( type === 'pad' ) {
		add( g, cyl( 0.048, 0.05, 0.009, 64 ), std( 0x8d8f94, 0.3, 1 ), 0, 0.0045 );
		add( g, cyl( 0.045, 0.045, 0.002, 64 ), std( 0x25262a, 0.85 ), 0, 0.0096 );
		add( g, new THREE.TorusGeometry( 0.017, 0.0008, 8, 64 ).rotateX( Math.PI / 2 ), body, 0, 0.0106 );
	} else if ( type === 'powerbank' ) {
		add( g, roundedBox( 0.068, 0.022, 0.138, 0.009 ), coat( 0x2b3542 ), 0, 0.011 );
		for ( let i = 0; i < 4; i ++ ) add( g, new THREE.SphereGeometry( 0.0012, 8, 6 ), glow( 0x58b8ff, i < 3 ? 2 : 0.05 ), - 0.009 + i * 0.006, 0.0222, 0.05 );
		for ( const x of [ - 0.014, 0.012 ] ) add( g, roundedBox( 0.012, 0.005, 0.002, 0.001, 4 ), dark, x, 0.011, 0.0692 );
	} else {
		add( g, roundedBox( 0.045, 0.045, 0.028, 0.008 ), body, 0, 0.0225 );
		add( g, roundedBox( 0.01, 0.0035, 0.001, 0.0005, 4 ), dark, 0, 0.0225, 0.0141 );
		for ( const x of [ - 0.0095, 0.0095 ] ) {
			add( g, cyl( 0.002, 0.002, 0.019 ).rotateX( Math.PI / 2 ), steel, x, 0.0225, - 0.0235 );
			add( g, new THREE.SphereGeometry( 0.002, 16, 8 ), steel, x, 0.0225, - 0.033 );
		}
	}
	return g;
}

/* ------------------------------------------------------------------ */
/* TV and fans                                                          */
/* ------------------------------------------------------------------ */
function landscape() {
	return canvas( 1024, 576, ( g ) => {
		const sky = g.createLinearGradient( 0, 0, 0, 400 ); sky.addColorStop( 0, '#2d6fb8' ); sky.addColorStop( 1, '#f4c58a' );
		g.fillStyle = sky; g.fillRect( 0, 0, 1024, 576 );
		[ [ 300, '#6b7d9c', 90 ], [ 370, '#46604f', 70 ], [ 450, '#22352a', 50 ] ].forEach( ( [ base, col, amp ], k ) => {
			g.fillStyle = col; g.beginPath(); g.moveTo( 0, 576 );
			for ( let x = 0; x <= 1024; x += 16 ) g.lineTo( x, base + Math.sin( x * 0.008 + k * 2 ) * amp + Math.sin( x * 0.031 + k ) * amp * 0.3 );
			g.lineTo( 1024, 576 ); g.fill();
		} );
	} );
}
/** Flat TV on two feet. inches = screen diagonal (16:9). on=false gives a dark glossy panel. */
export function tv( { inches = 55, on = true, brightness = 0.8, wall = false, draw } = {} ) {
	const g = group( 'TV' ), sw = inches * 0.0254 * 16 / Math.hypot( 16, 9 ), sh = sw * 9 / 16;
	const W = sw + 0.016, H = sh + 0.022, lift = wall ? 0 : 0.07, cy = lift + H / 2;
	const shell = std( 0x141416, 0.4, 0.3 );
	add( g, slab( W, H, 0.018, 0.006 ), shell, 0, cy );
	add( g, roundedBox( W * 0.6, H * 0.45, 0.04, 0.015 ), shell, 0, cy - H * 0.2, - 0.024 );
	const panel = on ? display( draw ? canvas( 1024, 576, draw ) : landscape(), brightness ) : coat( 0x040405, 0.08, { clearcoat: 1 } );
	add( g, new THREE.PlaneGeometry( sw, sh ), panel, 0, cy + 0.003, 0.0092 ).castShadow = false;
	add( g, new THREE.SphereGeometry( 0.0022, 8, 6 ), glow( on ? 0xffffff : 0xff2a1a, on ? 0.4 : 3 ), 0, cy - H / 2 + 0.006, 0.009 );
	if ( ! wall ) for ( const s of [ - 1, 1 ] ) {
		const x = s * W * 0.36;
		rod( g, V( x, lift + 0.02, - 0.01 ), V( x + s * 0.02, 0.008, 0.12 ), 0.008, shell );
		rod( g, V( x, lift + 0.02, - 0.01 ), V( x + s * 0.02, 0.008, - 0.11 ), 0.008, shell );
	}
	return g;
}

/** Flat pitched blade from radius r0 to r1 in the XZ plane, pointing +x. */
function blade( r0, r1, w0, w1, pitch ) {
	const s = new THREE.Shape(), tip = w1 / 2;
	s.moveTo( r0, - w0 / 2 ); s.lineTo( r1 - tip, - w1 / 2 ); s.quadraticCurveTo( r1, - w1 / 2, r1, 0 ); s.quadraticCurveTo( r1, w1 / 2, r1 - tip, w1 / 2 ); s.lineTo( r0, w0 / 2 );
	return new THREE.ExtrudeGeometry( s, { depth: 0.003, bevelEnabled: false, curveSegments: 16 } ).rotateX( - Math.PI / 2 ).rotateX( pitch );
}

/**
 * Ceiling fan. ORIGIN IS ON THE CEILING, it hangs down.
 * rpm: a real fan turns 200 to 400 rpm, which strobes in real-time video. Default 45 reads as turning; 0 = stopped.
 */
export function ceilingFan( { sweep = 1.2, drop = 0.35, blades = 3, color = 0x7a5236, rpm = 45 } = {} ) {
	const g = group( 'CeilingFan' ), paint = coat( color, 0.3 ), trim = std( 0xc9a35a, 0.3, 1 );
	const dome = ( r, h, flip ) => new THREE.LatheGeometry( [ [ 0, 0 ], [ r, 0 ], [ r * 0.92, h * 0.6 ], [ r * 0.4, h ], [ 0, h ] ].map( ( [ x, y ] ) => new THREE.Vector2( x, flip ? - y : y ) ).reverse(), 48 );
	add( g, dome( 0.065, 0.07, true ), paint, 0, 0 ).material.side = THREE.DoubleSide;
	rod( g, V( 0, - 0.05, 0 ), V( 0, - drop + 0.04, 0 ), 0.012, paint );
	const rotor = group( 'rotor' ); rotor.position.y = - drop; g.add( rotor );
	add( rotor, cyl( 0.08, 0.115, 0.04, 48 ), paint, 0, 0.035 );
	add( rotor, cyl( 0.115, 0.115, 0.035, 48 ), paint );
	add( rotor, cyl( 0.112, 0.07, 0.03, 48 ), paint, 0, - 0.032 );
	add( rotor, new THREE.TorusGeometry( 0.116, 0.004, 8, 64 ).rotateX( Math.PI / 2 ), trim, 0, 0.012 );
	const geo = blade( 0.17, sweep / 2, 0.11, 0.135, 0.17 );
	for ( let i = 0; i < blades; i ++ ) {
		const arm = group( 'arm' ); arm.rotation.y = i / blades * Math.PI * 2; rotor.add( arm );
		add( arm, geo, paint, 0, - 0.012 );
		add( arm, roundedBox( 0.12, 0.006, 0.05, 0.002, 4 ), trim, 0.15, - 0.012 );
	}
	g.userData.update = ( dt ) => { rotor.rotation.y += dt * rpm * Math.PI / 30; };
	return g;
}

/** Table fan, 0.4 m guard, about 0.6 m tall. */
export function tableFan( { color = 0x2f6f8f, rpm = 50 } = {} ) {
	const g = group( 'TableFan' ), paint = coat( color ), white = coat( 0xe6e6e2 ), steel = std( 0xcfd1d4, 0.25, 1 );
	add( g, cyl( 0.12, 0.14, 0.04, 48 ), white, 0, 0.02 );
	for ( let i = 0; i < 4; i ++ ) add( g, cyl( 0.009, 0.009, 0.008 ), paint, - 0.045 + i * 0.03, 0.042, 0.09 );
	rod( g, V( 0, 0.03, 0 ), V( 0, 0.36, - 0.04 ), 0.022, white );
	const head = group( 'head' ); head.position.set( 0, 0.4, 0 ); g.add( head );
	add( head, cyl( 0.055, 0.062, 0.12, 40 ).rotateX( Math.PI / 2 ), white, 0, 0, - 0.06 );
	const R = 0.2, ring = ( r, z, t ) => add( head, new THREE.TorusGeometry( r, t, 6, 72 ), steel, 0, 0, z );
	ring( R, 0.05, 0.004 ); ring( R * 0.94, 0.095, 0.0016 ); ring( R * 0.62, 0.11, 0.0016 ); ring( R * 0.94, 0.008, 0.0016 ); ring( R * 0.55, - 0.006, 0.0016 );
	for ( let i = 0; i < 40; i ++ ) {
		const a = i / 40 * Math.PI * 2, at = ( r, z ) => V( Math.cos( a ) * r, Math.sin( a ) * r, z );
		wire( head, [ at( 0.035, 0.118 ), at( R * 0.62, 0.11 ), at( R * 0.94, 0.095 ), at( R, 0.05 ) ], 0.0011, steel, 16 );
		wire( head, [ at( R, 0.05 ), at( R * 0.94, 0.008 ), at( 0.055, - 0.008 ) ], 0.0011, steel, 10 );
	}
	add( head, cyl( 0.038, 0.038, 0.008, 40 ).rotateX( Math.PI / 2 ), paint, 0, 0, 0.119 );
	const rotor = group( 'rotor' ); rotor.position.z = 0.05; head.add( rotor );
	add( rotor, cyl( 0.035, 0.035, 0.04 ).rotateX( Math.PI / 2 ), paint );
	const geo = blade( 0.025, 0.165, 0.05, 0.14, 0.45 ).rotateX( Math.PI / 2 );
	const vane = new THREE.MeshPhysicalMaterial( { color, roughness: 0.15, transparent: true, opacity: 0.75, side: THREE.DoubleSide } );
	for ( let i = 0; i < 3; i ++ ) add( rotor, geo, vane ).rotation.z = i / 3 * Math.PI * 2;
	g.userData.update = ( dt ) => { rotor.rotation.z -= dt * rpm * Math.PI / 30; };
	return g;
}

/* ------------------------------------------------------------------ */
/* Lights. Emissive surface always; a real light only if light: true.   */
/* ------------------------------------------------------------------ */
/** 1.2 m batten with a tube, horizontal, back against a wall. Centred on the origin. */
export function tubeLight( { length = 1.2, on = true, color = 0xf2f6ff, light = false } = {} ) {
	const g = group( 'TubeLight' ), white = coat( 0xe9e9e6 );
	add( g, roundedBox( length + 0.04, 0.06, 0.03, 0.006, 6 ), white, 0, 0, 0.015 );
	for ( const s of [ - 1, 1 ] ) add( g, roundedBox( 0.025, 0.042, 0.045, 0.006, 6 ), white, s * length / 2, 0, 0.05 );
	add( g, cyl( 0.014, 0.014, length - 0.02 ).rotateZ( Math.PI / 2 ), on ? std( 0xffffff, 0.3, 0, { emissive: color, emissiveIntensity: 2.2 } ) : coat( 0xdfe3e4 ), 0, 0, 0.053 ).castShadow = false;
	if ( on && light ) for ( const s of [ - 1, 1 ] ) { const l = new THREE.PointLight( color, 0.18, 0, 2 ); l.position.set( s * length * 0.3, 0, 0.2 ); g.add( l ); }
	return g;
}

/** Pear-shaped screw bulb, A60 size. Origin at the bottom of the screw cap, glass upward. */
export function bulb( { on = true, color = 0xffd9a0, light = false, intensity = 0.4 } = {} ) {
	const g = group( 'Bulb' ), steel = std( 0xc7c4bc, 0.35, 1 );
	for ( let i = 0; i < 5; i ++ ) add( g, new THREE.TorusGeometry( 0.0128, 0.0016, 8, 32 ).rotateX( Math.PI / 2 ), steel, 0, 0.008 + i * 0.0042 );
	add( g, cyl( 0.0125, 0.0125, 0.024 ), steel, 0, 0.017 );
	add( g, cyl( 0.006, 0.004, 0.005 ), std( 0x222222, 0.6 ), 0, 0.003 );
	const profile = [ [ 0.0135, 0.028 ], [ 0.016, 0.042 ], [ 0.026, 0.058 ], [ 0.03, 0.075 ], [ 0.027, 0.092 ], [ 0.017, 0.103 ], [ 0.0001, 0.108 ] ].map( ( p ) => new THREE.Vector2( ...p ) );
	const glass = on ? std( 0xfff4e4, 0.35, 0, { emissive: color, emissiveIntensity: 1.6 } ) : new THREE.MeshPhysicalMaterial( { color: 0xf4f4f0, roughness: 0.25, clearcoat: 1 } );
	add( g, new THREE.LatheGeometry( new THREE.SplineCurve( profile ).getPoints( 40 ), 40 ), glass ).castShadow = false;
	if ( on && light ) { const l = new THREE.PointLight( color, intensity, 0, 2 ); l.position.y = 0.08; g.add( l ); }
	return g;
}

/** Cone shade on a cord. ORIGIN IS ON THE CEILING. */
export function pendantLamp( { drop = 0.8, color = 0x2f4a3c, on = true, light = false } = {} ) {
	const g = group( 'Pendant' ), paint = coat( color, 0.3 );
	add( g, cyl( 0.05, 0.05, 0.025 ), paint, 0, - 0.012 );
	rod( g, V( 0, 0, 0 ), V( 0, - drop, 0 ), 0.003, std( 0x111111, 0.6 ) );
	const pts = [ [ 0.022, 0 ], [ 0.05, - 0.015 ], [ 0.1, - 0.07 ], [ 0.17, - 0.15 ] ].map( ( p ) => new THREE.Vector2( ...p ) );
	const shape = new THREE.SplineCurve( pts ).getPoints( 24 ).reverse();
	add( g, new THREE.LatheGeometry( shape, 56 ), paint, 0, - drop ).material.side = THREE.FrontSide;
	add( g, new THREE.LatheGeometry( shape, 56 ), std( 0xf3ead8, 0.6, 0, { side: THREE.BackSide, emissive: 0xffcf8a, emissiveIntensity: on ? 0.5 : 0 } ), 0, - drop );
	add( g, new THREE.TorusGeometry( 0.17, 0.0025, 8, 64 ).rotateX( Math.PI / 2 ), paint, 0, - drop - 0.15 );
	const b = bulb( { on, light } ); b.rotation.x = Math.PI; b.position.y = - drop - 0.01; g.add( b );
	return g;
}

/** Road light: tapered galvanised pole, curved arm, LED head. Arm reaches toward +x. */
export function streetLamp( { height = 7, arm = 1.4, on = false, light = false, color = 0xffe6c0 } = {} ) {
	const g = group( 'StreetLamp' ), zinc = std( 0x8f9598, 0.45, 0.85 ), dark = std( 0x5d6266, 0.5, 0.7 );
	add( g, cyl( 0.17, 0.2, 0.12, 24 ), concrete(), 0, 0.06 );
	add( g, cyl( 0.06, 0.1, height, 20 ), zinc, 0, height / 2 );
	add( g, roundedBox( 0.005, 0.3, 0.07, 0.002, 4 ), dark, 0.096, 0.6 );
	wire( g, [ V( 0, height - 0.05, 0 ), V( arm * 0.15, height + 0.35, 0 ), V( arm * 0.55, height + 0.55, 0 ), V( arm, height + 0.55, 0 ) ], 0.035, zinc );
	add( g, roundedBox( 0.55, 0.1, 0.24, 0.04 ), dark, arm + 0.22, height + 0.55 );
	add( g, new THREE.PlaneGeometry( 0.36, 0.17 ).rotateX( Math.PI / 2 ), on ? glow( color, 4 ) : coat( 0xbfc4c2, 0.1 ), arm + 0.26, height + 0.497 );
	if ( on && light ) {
		const l = new THREE.SpotLight( color, 250, 0, 1.1, 0.6, 2 ); l.position.set( arm + 0.26, height + 0.48, 0 ); l.target.position.set( arm + 0.26, 0, 0 ); g.add( l, l.target );
	}
	return g;
}

/* ------------------------------------------------------------------ */
/* Dish, antenna, tower, pump                                           */
/* ------------------------------------------------------------------ */
/** Offset-feed satellite dish on a short mast. diameter 0.6 = home TV, 1.8+ = ground station. */
export function satelliteDish( { diameter = 0.75, elevation = 40, color = 0xc9ccce } = {} ) {
	const g = group( 'Dish' ), R = diameter / 2, depth = diameter * 0.09;
	const paint = std( color, 0.45, 0.25, { side: THREE.DoubleSide } ), zinc = std( 0x80868a, 0.45, 0.85 ), dark = coat( 0x33363a );
	const hy = diameter * 1.1;
	add( g, roundedBox( 0.16, 0.012, 0.16, 0.003, 4 ), zinc, 0, 0.006 );
	rod( g, V( 0, 0, 0 ), V( 0, hy - R * 0.2, - R * 0.25 ), 0.022, zinc );
	const head = group( 'head' ); head.position.set( 0, hy, 0 ); head.rotation.x = - THREE.MathUtils.degToRad( elevation ); g.add( head );
	const prof = []; for ( let i = 0; i <= 24; i ++ ) { const r = R * i / 24; prof.push( new THREE.Vector2( r, depth * ( r / R ) ** 2 ) ); }
	add( head, new THREE.LatheGeometry( prof, 64 ).rotateX( Math.PI / 2 ), paint );
	add( head, new THREE.TorusGeometry( R, diameter * 0.008, 8, 72 ), paint, 0, 0, depth );
	add( head, roundedBox( R * 0.5, R * 0.6, 0.04, 0.01, 6 ), zinc, 0, 0, - 0.03 );
	const feed = V( 0, - R * 0.75, R * 1.15 );
	rod( head, V( 0, - R, depth ), feed, diameter * 0.012, zinc );
	for ( const s of [ - 1, 1 ] ) rod( head, V( s * R * 0.87, - R * 0.5, depth ), feed, diameter * 0.005, zinc );
	const lnb = group( 'lnb' ); lnb.position.copy( feed ); lnb.lookAt( 0, 0, 0 ); head.add( lnb );
	lnb.quaternion.setFromUnitVectors( V( 0, 0, 1 ), feed.clone().negate().normalize() );
	add( lnb, cyl( diameter * 0.045, diameter * 0.035, diameter * 0.12, 24 ).rotateX( Math.PI / 2 ), dark );
	wire( head, [ feed, feed.clone().add( V( 0, - 0.08 * diameter, - 0.1 * diameter ) ), V( 0, - R * 1.05, depth - 0.02 ), V( 0, - R * 0.2, - 0.06 ) ], 0.004, dark );
	return g;
}

/** Rooftop Yagi TV aerial. Points toward +z. */
export function yagiAntenna( { height = 2, elements = 10 } = {} ) {
	const g = group( 'Yagi' ), alu = std( 0xb9bec1, 0.35, 1 ), dark = coat( 0x222428 );
	rod( g, V( 0, 0, 0 ), V( 0, height, 0 ), 0.018, alu );
	const L = 0.11 * elements;
	rod( g, V( 0, height, - 0.25 ), V( 0, height, L - 0.25 ), 0.012, alu );
	for ( let i = 0; i < elements; i ++ ) {
		const z = - 0.25 + 0.02 + i * ( L - 0.04 ) / ( elements - 1 ), half = i === 0 ? 0.33 : 0.29 - i * 0.008;
		rod( g, V( - half, height + 0.015, z ), V( half, height + 0.015, z ), 0.006, alu, 8 );
		add( g, roundedBox( 0.03, 0.028, 0.02, 0.004, 3 ), dark, 0, height + 0.008, z );
	}
	wire( g, [ V( 0, height, - 0.14 ), V( 0.05, height - 0.15, - 0.06 ), V( 0.02, height * 0.5, 0.02 ), V( 0.02, 0.05, 0.02 ) ], 0.004, dark );
	return g;
}

/** Four-leg lattice cell tower with sector panels, microwave drums, ladder, warning lamp. Painted in red/white bands. */
export function cellTower( { height = 36, baseWidth = 4.2, topWidth = 1.2, bands = true } = {} ) {
	const g = group( 'CellTower' ), panels = Math.round( height / 2.2 );
	const red = std( 0xb23a2a, 0.55, 0.3 ), white = std( 0xd8d9d6, 0.55, 0.3 ), zinc = std( 0x8f9598, 0.45, 0.85 );
	const members = [ [], [] ];
	const w = ( y ) => THREE.MathUtils.lerp( baseWidth, topWidth, y / height ) / 2;
	const corner = ( k, y ) => V( ( k === 0 || k === 3 ? - 1 : 1 ) * w( y ), y, ( k < 2 ? 1 : - 1 ) * w( y ) );
	for ( let i = 0; i < panels; i ++ ) {
		const y0 = i * height / panels, y1 = ( i + 1 ) * height / panels, set = members[ bands ? Math.floor( i / panels * 7 ) % 2 : 1 ];
		for ( let k = 0; k < 4; k ++ ) {
			const n = ( k + 1 ) % 4;
			set.push( [ corner( k, y0 ), corner( k, y1 ), 0.06 ], [ corner( k, y0 ), corner( n, y1 ), 0.022 ], [ corner( n, y0 ), corner( k, y1 ), 0.022 ], [ corner( k, y1 ), corner( n, y1 ), 0.028 ] );
		}
	}
	const unit = cyl( 1, 1, 1, 6 ), o = new THREE.Object3D();
	members.forEach( ( list, m ) => {
		if ( ! list.length ) return;
		const inst = new THREE.InstancedMesh( unit, m === 0 ? red : white, list.length );
		list.forEach( ( [ a, b, r ], i ) => {
			const d = b.clone().sub( a ), len = d.length();
			o.position.copy( a ).addScaledVector( d, 0.5 ); o.quaternion.setFromUnitVectors( V( 0, 1, 0 ), d.normalize() ); o.scale.set( r, len, r ); o.updateMatrix(); inst.setMatrixAt( i, o.matrix );
		} );
		inst.castShadow = true; g.add( inst );
	} );
	for ( const s of [ - 0.2, 0.2 ] ) rod( g, V( s, 0, w( 0 ) ), V( s, height, w( height ) ), 0.02, zinc );
	for ( let y = 0.3; y < height; y += 0.3 ) rod( g, V( - 0.2, y, w( y ) ), V( 0.2, y, w( y ) ), 0.012, zinc, 6 );
	const top = height - 0.6, radome = coat( 0xe4e5e2, 0.45 );
	for ( let k = 0; k < 3; k ++ ) {
		const sec = group( 'sector' ); sec.rotation.y = k * Math.PI * 2 / 3; sec.position.y = top; g.add( sec );
		for ( const y of [ - 0.6, 0.6 ] ) rod( sec, V( 0, y, 0 ), V( 0, y, 1.35 ), 0.035, zinc );
		rod( sec, V( - 0.9, 0.6, 1.35 ), V( 0.9, 0.6, 1.35 ), 0.035, zinc );
		for ( const x of [ - 0.75, 0.75 ] ) {
			rod( sec, V( x, - 1, 1.35 ), V( x, 1.2, 1.35 ), 0.04, zinc );
			add( sec, roundedBox( 0.32, 1.9, 0.12, 0.05, 8 ), radome, x, 0.1, 1.46 ).rotation.x = 0.05;
			wire( sec, [ V( x, - 0.85, 1.46 ), V( x * 0.8, - 1.4, 1.1 ), V( 0, - 1.2, 0.6 ), V( 0, - 1.6, 0.4 ) ], 0.022, std( 0x151515, 0.6 ) );
		}
	}
	for ( const [ y, a, r ] of [ [ height * 0.78, 0.6, 0.45 ], [ height * 0.68, - 1.9, 0.6 ] ] ) {
		const drum = group( 'microwave' ); drum.position.y = y; drum.rotation.y = a; g.add( drum );
		add( drum, cyl( r, r, r * 0.6, 40 ).rotateX( Math.PI / 2 ), radome, 0, 0, w( y ) * 1.4 + r * 0.3 );
		rod( drum, V( 0, 0, 0 ), V( 0, 0, w( y ) * 1.4 ), 0.06, zinc );
	}
	rod( g, V( 0, height, 0 ), V( 0, height + 2, 0 ), 0.03, zinc );
	add( g, new THREE.SphereGeometry( 0.12, 16, 12 ), glow( 0xff2211, 3 ), 0, height + 2.05 );
	return g;
}

/** Two-sided fuel dispenser on a kerbed island, about 1.8 m tall. */
export function petrolPump( { color = 0x1f7a4d, price = '104.21', fuel = 'PETROL' } = {} ) {
	const g = group( 'PetrolPump' ), paint = paintedMetal( { color } ), white = paintedMetal( { color: 0xe7e8e4 } );
	const dark = std( 0x17181a, 0.55 ), rubber = std( 0x0e0e0f, 0.75 ), steel = std( 0xc4c7c9, 0.3, 1 );
	add( g, roundedBox( 1.6, 0.16, 0.85, 0.02, 8 ), concrete(), 0, 0.08 );
	add( g, roundedBox( 0.74, 0.1, 0.46, 0.01, 6 ), dark, 0, 0.21 );
	add( g, roundedBox( 0.7, 0.78, 0.42, 0.025 ), paint, 0, 0.65 );
	add( g, roundedBox( 0.7, 0.6, 0.36, 0.02 ), white, 0, 1.34 );
	add( g, roundedBox( 0.76, 0.2, 0.46, 0.04 ), paint, 0, 1.75 );
	const lcd = display( canvas( 512, 384, ( c ) => {
		c.fillStyle = '#b9ccb0'; c.fillRect( 0, 0, 512, 384 );
		[ [ 'AMOUNT  Rs', '500.00' ], [ 'LITRES', ( 500 / parseFloat( price ) ).toFixed( 2 ) ], [ 'RATE  Rs/L', price ] ].forEach( ( [ a, b ], i ) => {
			text( c, a, 24, 44 + i * 128, 30, '#1a2618', 700, 'left' ); text( c, b, 488, 112 + i * 128, 82, '#10180f', 700, 'right' );
		} );
	} ), 0.55 );
	const sign = std( 0xffffff, 0.3, 0, { map: canvas( 512, 128, ( c ) => { c.fillStyle = '#f4f4f0'; c.fillRect( 0, 0, 512, 128 ); text( c, fuel, 256, 90, 76, '#14532d', 700 ); } ) } );
	for ( const s of [ - 1, 1 ] ) {
		const side = group( 'side' ); side.rotation.y = s < 0 ? Math.PI : 0; g.add( side );
		add( side, roundedBox( 0.46, 0.38, 0.012, 0.004, 4 ), dark, 0, 1.38, 0.182 );
		add( side, new THREE.PlaneGeometry( 0.42, 0.315 ), lcd, 0, 1.385, 0.1885 );
		add( side, new THREE.PlaneGeometry( 0.56, 0.13 ), sign, 0, 1.75, 0.2305 );
		add( side, roundedBox( 0.5, 0.5, 0.006, 0.002, 4 ), white, 0, 0.66, 0.211 );
		for ( let i = 0; i < 6; i ++ ) add( side, roundedBox( 0.42, 0.008, 0.006, 0.002, 3 ), dark, 0, 0.3 + i * 0.022, 0.214 );
	}
	for ( const s of [ - 1, 1 ] ) {
		const x = s * 0.35;
		add( g, roundedBox( 0.04, 0.24, 0.14, 0.008, 6 ), dark, x + s * 0.02, 1.1 );
		const noz = group( 'nozzle' ); noz.position.set( x + s * 0.08, 1.14, 0 ); g.add( noz );
		add( noz, roundedBox( 0.07, 0.13, 0.05, 0.02, 8 ), coat( s < 0 ? 0x17181a : 0x1f7a4d ) );
		wire( noz, [ V( - s * 0.02, 0.04, 0 ), V( - s * 0.06, 0.08, 0 ), V( - s * 0.075, 0.02, 0 ) ], 0.012, steel, 24 );
		wire( noz, [ V( s * 0.035, - 0.02, 0 ), V( s * 0.045, - 0.09, 0 ), V( 0, - 0.11, 0 ), V( - s * 0.02, - 0.06, 0 ) ], 0.006, dark, 24 );
		wire( g, [ V( x + s * 0.09, 1.08, 0 ), V( x + s * 0.2, 0.75, 0.04 ), V( x + s * 0.19, 0.4, 0.08 ), V( x + s * 0.09, 0.34, 0.08 ), V( x - s * 0.01, 0.55, 0.06 ) ], 0.018, rubber );
	}
	return g;
}

/* ------------------------------------------------------------------ */
/* Building materials. UVs must be in metres (uvInMetres / roundedBox). */
/* ------------------------------------------------------------------ */
function hash( x, y ) {
	let h = Math.imul( x | 0, 374761393 ) ^ Math.imul( y | 0, 668265263 );
	h = Math.imul( h ^ ( h >>> 13 ), 1274126177 );
	return ( ( h ^ ( h >>> 16 ) ) >>> 0 ) / 4294967296;
}
/** Tileable value noise: f lattice cells across the tile. */
function noise( u, v, f, s = 0 ) {
	const x = u * f, y = v * f, xi = Math.floor( x ), yi = Math.floor( y );
	const a = ( x - xi ) ** 2 * ( 3 - 2 * ( x - xi ) ), b = ( y - yi ) ** 2 * ( 3 - 2 * ( y - yi ) );
	const c = ( i, j ) => hash( ( xi + i ) % f + s * 977, ( yi + j ) % f );
	return THREE.MathUtils.lerp( THREE.MathUtils.lerp( c( 0, 0 ), c( 1, 0 ), a ), THREE.MathUtils.lerp( c( 0, 1 ), c( 1, 1 ), a ), b );
}
const fbm = ( u, v, f, s = 0 ) => ( noise( u, v, f, s ) * 4 + noise( u, v, f * 2, s + 1 ) * 2 + noise( u, v, f * 4, s + 2 ) ) / 7;
function surface( { color, tile, bump, fn, size = 512 }, p = {} ) {
	const maps = proceduralMaps( { size, color, bump, repeat: [ 1 / tile[ 0 ], 1 / tile[ 1 ] ], fn } );
	return new THREE.MeshPhysicalMaterial( { ...maps, roughness: 1, specularIntensity: 0.5, ...p } );
}

/** Cast concrete: mottling, air holes, form-panel seams and tie holes. */
export function concrete( { color = 0x8d8a83, tile = 2.4, seams = true } = {} ) {
	return surface( { color, size: 1024, tile: [ tile, tile ], bump: 2.5, fn: ( u, v ) => {
		const m = fbm( u, v, 5, 3 ), f = fbm( u, v, 160, 7 ), pit = noise( u, v, 260, 11 ) > 0.83 ? 1 : 0;
		const seam = seams && Math.min( Math.abs( ( v * 2 ) % 1 - 0.5 ), Math.abs( u - 0.5 ) / 2 ) < 0.0016 ? 1 : 0;
		const tie = seams && Math.hypot( ( u * 4 ) % 1 - 0.5, ( v * 4 ) % 1 - 0.5 ) < 0.035 ? 1 : 0;
		return [ 0.5 + 0.2 * f - 0.4 * pit - 0.3 * seam - 0.5 * tie, 1 + 0.34 * ( m - 0.5 ) + 0.16 * ( f - 0.5 ) - 0.2 * pit - 0.14 * seam - 0.22 * tie, 0.85 ];
	} } );
}
/** Trowelled cement render: fine sand grain and sweeping trowel marks. */
export function cement( { color = 0x8b8a84, tile = 1.2 } = {} ) {
	return surface( { color, tile: [ tile, tile ], bump: 2, fn: ( u, v ) => {
		const warp = fbm( u, v, 4, 21 ), sweep = noise( ( u + warp * 0.4 ) % 1, ( v * 1 + warp * 0.9 ) % 1, 9, 23 ), grain = noise( u, v, 220, 25 );
		return [ 0.4 * sweep + 0.3 * grain, 1 + 0.2 * ( sweep - 0.5 ) + 0.18 * ( grain - 0.5 ) + 0.16 * ( warp - 0.5 ), 0.9 - 0.12 * sweep ];
	} } );
}
/** Running-bond brickwork. length and height of one brick face plus mortar joint, metres. */
export function brick( { color = 0x9c4a32, mortar = 0xb6b0a3, length = 0.23, height = 0.075, joint = 0.01 } = {} ) {
	const mc = new THREE.Color( mortar ).getHex( THREE.SRGBColorSpace ), M = [ mc >> 16 & 255, mc >> 8 & 255, mc & 255 ];
	const nx = 4, ny = 12, tw = ( length + joint ) * nx, th = ( height + joint ) * ny;
	return surface( { color, size: 1024, tile: [ tw, th ], bump: 6, fn: ( u, v ) => {
		const row = Math.floor( v * ny ), x = u * nx + ( row % 2 ) * 0.5, col = Math.floor( x ) % nx, fx = x - Math.floor( x ), fy = v * ny - row;
		const d = Math.min( Math.min( fx, 1 - fx ) * ( length + joint ), Math.min( fy, 1 - fy ) * ( height + joint ) ) - joint / 2 + ( fbm( u, v, 90, 31 ) - 0.5 ) * 0.004;
		const grain = noise( u, v, 300, 33 ), id = hash( col + 5, row + 9 ), blot = fbm( u, v, 24, 35 );
		if ( d < 0 ) { const k = 0.85 + 0.3 * grain; return [ 0.15 + 0.1 * grain, 1, 0.95, [ M[ 0 ] * k, M[ 1 ] * k, M[ 2 ] * k ] ]; }
		const face = clamp( d / 0.004, 0, 1 );
		return [ 0.25 + 0.55 * face + 0.2 * blot - 0.1 * grain, 0.78 + 0.42 * id + 0.35 * ( blot - 0.5 ) + 0.2 * ( grain - 0.5 ), 0.82 ];
	} } );
}
/** Painted plaster wall: soft orange-peel texture, faint patchiness. */
export function plaster( { color = 0xd9cdb4, tile = 1.5 } = {} ) {
	return surface( { color, tile: [ tile, tile ], bump: 1.4, fn: ( u, v ) => {
		const patch = fbm( u, v, 4, 41 ), peel = fbm( u, v, 90, 43 );
		return [ peel + 0.3 * patch, 1 + 0.08 * ( patch - 0.5 ) + 0.03 * ( peel - 0.5 ), 0.78 ];
	} } );
}
/** Glossy paint on sheet metal, with slight waviness. rust 0..1 adds flaking patches. */
export function paintedMetal( { color = 0x2b5f8a, rust = 0, tile = 0.8, roughness = 0.34 } = {} ) {
	const rc = [ 112, 62, 34 ];
	return surface( { color, tile: [ tile, tile ], bump: 0.8, fn: ( u, v ) => {
		const wave = fbm( u, v, 6, 51 ), dust = fbm( u, v, 40, 53 ), r = fbm( u, v, 12, 55 ) * 0.75 + noise( u, v, 96, 57 ) * 0.25;
		if ( rust > 0 && r > 0.78 - rust * 0.3 ) { const k = 0.6 + noise( u, v, 200, 59 ) * 0.8; return [ 0.2 * k, 1, 0.9, [ rc[ 0 ] * k, rc[ 1 ] * k, rc[ 2 ] * k ] ]; }
		return [ 0.6 + 0.4 * wave, 1 + 0.05 * ( dust - 0.5 ), clamp( roughness + 0.25 * ( dust - 0.5 ), 0.05, 1 ) ];
	} }, { clearcoat: 0.5, clearcoatRoughness: 0.15 } );
}
