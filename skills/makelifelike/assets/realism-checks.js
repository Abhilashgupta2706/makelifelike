/**
 * realism-checks.js  (part of the makelifelike skill)
 * Static scene checks. No rendering. Pass your own THREE (r188): checkScene(THREE, scene, camera, opts?)
 * Returns [{ id, severity: 'error'|'warn'|'info', object, message, fix }]. Units are metres, +Y is up.
 *
 * Name meshes/groups after the element ("door", "coffee_table", "chair-seat.001") to get size checks.
 * Sizes assume the object's local +Y is up. Opt out per object with userData:
 *   element ('door')  force the size entry     noCheck   skip this subtree
 *   floating          meant to be in the air   sunk      meant to be partly buried
 *   identicalOk       repeats are intended     flatOk    constant roughness is intended
 *   noShadow          shadows not wanted       ground    this is the ground
 *   fill (on a light) not a second sun         aerial / macro (on the camera)
 * opts: { groundY, tolerance = 0.15, sizes }
 */
import table from './element-sizes.json' with { type: 'json' };

const R = 'references/';
const METHOD = R + 'elements/INDEX.md#Method for any element (listed or not)';
const SKIP = /^(sky|skydome|contactshadows)$/i;
const GROUND = /\b(ground|floor|terrain|road)\b/;
const AIRBORNE = /\b(sky|sun|moon|star|cloud|bird|aircraft|plane|a320|satellite|cubesat|lamp|light|fan|ceiling|shower head|rain|snow|smoke|flame|dust|wire|frond|leaf)\b/;
const BURIED = /\b(rock|boulder|tree|palm|conifer|root|trunk|pole|post|bollard|plant|grass|shrub|bush|hedge|foundation|ocean|water|river|sea|boat|ship|kerb|curb)\b/;
const FILLER = new Set( [ 'mesh', 'group', 'grp', 'obj', 'object', 'geo', 'model', 'left', 'right', 'front', 'back', 'l', 'r' ] );

const words = ( s ) => String( s || '' ).replace( /([a-z])([A-Z])/g, '$1 $2' ).toLowerCase().replace( /[^a-z0-9]+/g, ' ' ).trim();

export function checkScene( THREE, scene, camera, opts = {} ) {

	const out = [];
	const add = ( id, severity, object, message, heading, fix ) =>
		out.push( { id, severity, object: label( object ), message, fix: `${ fix } Read ${ heading }.` } );
	const label = ( o ) => o.name || `${ o.type }#${ o.id }`;
	const tol = opts.tolerance ?? 0.15;

	const byName = new Map();
	for ( const e of ( opts.sizes || table ).sizes ) for ( const n of e.names ) byName.set( n, e );
	const lookup = ( o ) => {

		if ( o.userData.element ) return byName.get( words( o.userData.element ) );
		const w = words( o.name ).split( ' ' );
		for ( ;; ) {

			const hit = byName.get( w.join( ' ' ) );
			if ( hit ) return hit;
			const last = w[ w.length - 1 ];
			if ( w.length > 1 && ( /^\d+$/.test( last ) || FILLER.has( last ) ) ) w.pop();
			else if ( w.length > 1 && FILLER.has( w[ 0 ] ) ) w.shift();
			else return null;

		}

	};

	scene.updateMatrixWorld( true );
	camera?.updateMatrixWorld( true );

	const meshes = [], lights = [], named = [];
	const walk = ( o ) => {

		if ( ! o.visible || o.userData.noCheck || SKIP.test( o.name ) ) return;
		if ( o.isDirectionalLight ) lights.push( o );
		if ( o.isMesh && ! [ o.material ].flat().some( ( m ) => m.isShaderMaterial || m.side === THREE.BackSide ) ) meshes.push( o );
		if ( o !== scene && ( o.name || o.userData.element ) ) named.push( o );
		o.children.forEach( walk );

	};

	walk( scene );
	const meshSet = new Set( meshes );
	const boxOf = ( o ) => {

		const box = new THREE.Box3();
		o.traverseVisible( ( m ) => {

			if ( ! meshSet.has( m ) ) return;
			if ( m.isInstancedMesh ) m.computeBoundingBox(); else if ( ! m.geometry.boundingBox ) m.geometry.computeBoundingBox();
			box.union( ( m.isInstancedMesh ? m.boundingBox : m.geometry.boundingBox ).clone().applyMatrix4( m.matrixWorld ) );

		} );
		return box;

	};

	const size = new THREE.Vector3();

	/* ground: tagged or named, else a large flat mesh */
	const isGround = ( m ) => {

		if ( m.userData.ground || GROUND.test( words( m.name ) ) && ! lookup( m ) ) return true;
		boxOf( m ).getSize( size );
		return ! m.name && size.x >= 4 && size.z >= 4 && size.y < 0.05;

	};

	const grounds = meshes.filter( isGround );
	const flat = grounds.map( boxOf ).filter( ( b ) => b.max.y - b.min.y < 0.2 );
	const groundY = opts.groundY ?? ( flat.length ? Math.max( ...flat.map( ( b ) => b.max.y ) ) : null );

	/* 1. real-world sizes, measured in the object's own axes so rotation does not inflate them */
	for ( const o of named ) {

		const e = lookup( o );
		if ( ! e ) continue;
		const inv = o.matrixWorld.clone().invert(), local = new THREE.Box3(), m4 = new THREE.Matrix4();
		o.traverseVisible( ( m ) => {

			if ( ! meshSet.has( m ) ) return;
			m.geometry.computeBoundingBox();
			local.union( m.geometry.boundingBox.clone().applyMatrix4( m4.multiplyMatrices( inv, m.matrixWorld ) ) );

		} );
		if ( local.isEmpty() ) continue;
		const s = local.getSize( size ).multiply( o.getWorldScale( new THREE.Vector3() ) );
		const x = Math.abs( s.x ), y = Math.abs( s.y ), z = Math.abs( s.z );
		const world = boxOf( o );
		let v;
		if ( e.dim === 'y' ) v = y;
		else if ( e.dim === 'long' ) v = Math.max( x, z );
		else if ( e.dim === 'short' ) v = Math.min( x, z );
		else if ( e.dim === 'max' ) v = Math.max( x, y, z );
		else if ( groundY === null ) continue;
		else v = ( e.dim === 'top' ? world.max.y : ( world.min.y + world.max.y ) / 2 ) - groundY;

		if ( v < e.min * ( 1 - tol ) || v > e.max * ( 1 + tol ) ) {

			const what = { y: 'height', long: 'length', short: 'thickness/width', max: 'largest dimension', top: 'top above ground', mid: 'centre above ground' }[ e.dim ];
			const want = e.min === e.max ? `about ${ e.min }` : `${ e.min } to ${ e.max }`;
			add( 'size', 'error', o, `${ what } is ${ +v.toFixed( 3 ) } m, real ${ e.names[ 0 ] } is ${ want } m.`, e.source, 'Rescale to real size (1 unit = 1 m).' );

		}

	}

	/* 2. floating or sunk. A unit is a top-level object; container groups are opened. */
	const units = [];
	const collect = ( o ) => {

		if ( ! o.visible || o.userData.noCheck || SKIP.test( o.name ) ) return;
		const container = o.isScene || o.isGroup && ( ! o.name || /\b(scene|world|room|interior|environment|root|props)\b/.test( words( o.name ) ) );
		if ( container ) return o.children.forEach( collect );
		const box = boxOf( o );
		if ( ! box.isEmpty() ) units.push( { o, box } );

	};

	collect( scene );
	for ( const { o, box } of units ) {

		if ( grounds.includes( o ) || groundY === null ) continue;
		const n = words( `${ o.name } ${ o.userData.element || '' }` ), h = box.max.y - box.min.y;
		const sink = groundY - box.min.y;
		if ( sink > Math.max( 0.02, 0.03 * h ) && ! o.userData.sunk && ! BURIED.test( n ) ) {

			add( 'ground-intersect', 'error', o, `goes ${ sink.toFixed( 3 ) } m below the ground.`, METHOD, 'Raise it so its base meets the ground, or set userData.sunk.' );

		} else if ( - sink > 0.01 && ! o.userData.floating && ! AIRBORNE.test( n ) ) {

			const near = box.clone().expandByScalar( 0.01 );
			if ( ! units.some( ( u ) => u.o !== o && ! grounds.includes( u.o ) && near.intersectsBox( u.box ) ) ) {

				add( 'floating', 'error', o, `hangs ${ ( - sink ).toFixed( 3 ) } m above the ground, touching nothing.`, METHOD, 'Rest it on its support, or set userData.floating.' );

			}

		}

	}

	/* 3. identical copies: same geometry, material, world rotation and scale */
	const groups = new Map();
	const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), im = new THREE.Matrix4();
	const pose = () => [ q.x, q.y, q.z, q.w, s.x, s.y, s.z ].map( ( v ) => v.toFixed( 3 ) ).join();
	const count = ( key, mesh ) => ( groups.get( key ) || groups.set( key, [] ).get( key ) ).push( mesh );
	for ( const m of meshes ) {

		if ( m.userData.identicalOk ) continue;
		const base = m.geometry.uuid + [ m.material ].flat().map( ( x ) => x.uuid ).join();
		if ( m.isInstancedMesh ) {

			for ( let i = 0; i < m.count; i ++ ) {

				m.getMatrixAt( i, im );
				im.premultiply( m.matrixWorld ).decompose( p, q, s );
				count( m.uuid + pose(), m );

			}

		} else {

			m.matrixWorld.decompose( p, q, s );
			count( base + pose(), m );

		}

	}

	// five or more, so four table legs or wheels do not count
	for ( const g of groups.values() ) if ( g.length >= 5 ) {

		add( 'identical-copies', 'warn', g[ 0 ], `${ g.length } copies share the same rotation and scale.`, METHOD, 'Vary rotation and scale per copy, or set userData.identicalOk for manufactured repeats.' );

	}

	/* 4. materials */
	const seen = new Set();
	const PBR = R + 'materials.md#2. The PBR rules';
	for ( const mesh of meshes ) {

		boxOf( mesh ).getSize( size );
		const d = size.toArray().sort( ( a, b ) => b - a );
		const large = d[ 0 ] * d[ 1 ] >= 1;
		for ( const m of [ mesh.material ].flat() ) {

			if ( large && m.isMeshStandardMaterial && ! m.roughnessMap && ! mesh.userData.flatOk && ! ( m.transmission > 0 ) && m.roughness > 0.05 && ! seen.has( 'r' + m.uuid ) ) {

				seen.add( 'r' + m.uuid );
				add( 'constant-roughness', 'warn', mesh, `large surface with one roughness value (${ m.roughness }) and no roughnessMap.`, R + 'materials.md#7. Imperfection and wear', 'Add a roughnessMap with real variation.' );

			}

			if ( seen.has( m.uuid ) ) continue;
			seen.add( m.uuid );
			if ( m.isMeshStandardMaterial && ! m.metalnessMap && m.metalness > 0.05 && m.metalness < 0.95 ) {

				add( 'metalness', 'error', mesh, `metalness ${ m.metalness } is neither 0 nor 1.`, PBR, 'Use 1 for bare metal, 0 for everything else (paint and rust are 0).' );

			}

			const c = m.color;
			if ( c && ! m.map && ! mesh.isInstancedMesh && ! mesh.geometry.attributes.color && ! ( m.transmission > 0 ) && m.isMeshStandardMaterial ) {

				const hi = Math.max( c.r, c.g, c.b ), lo = Math.min( c.r, c.g, c.b );
				if ( hi < 0.005 || lo > 0.98 ) add( 'pure-albedo', 'error', mesh, `albedo is pure ${ hi < 0.005 ? 'black' : 'white' }.`, R + 'materials.md#3. Measured base colours', 'Use a measured base colour (charcoal about 0.02, white paint about 0.8 linear).' );

			}

		}

	}

	/* 5. lights and shadows */
	const LIGHT = R + 'lighting.md#3. Sun and sky';
	const strongest = Math.max( 0, ...lights.map( ( l ) => l.intensity ) );
	const suns = lights.filter( ( l ) => ! l.userData.fill && l.intensity > 0 && l.intensity >= 0.25 * strongest );
	if ( suns.length > 1 ) add( 'multiple-suns', 'error', suns[ 1 ], `${ suns.length } directional lights act as suns (double shadows).`, R + 'elements/sky-weather.md#Sun', 'Keep one sun; fill with the sky or environment map.' );
	if ( suns.length && ! suns.some( ( l ) => l.castShadow ) ) add( 'missing-shadows', 'error', suns[ 0 ], 'the sun casts no shadow.', LIGHT, 'Set sun.castShadow = true and renderer.shadowMap.enabled = true.' );
	const shadowing = suns.length || meshes.some( ( m ) => m.castShadow );
	if ( shadowing ) for ( const m of meshes ) {

		if ( m.userData.noShadow || [ m.material ].flat().some( ( x ) => x.transparent || x.transmission > 0 || x.isMeshBasicMaterial ) ) continue;
		if ( grounds.includes( m ) ) {

			if ( ! m.receiveShadow ) add( 'missing-shadows', 'error', m, 'ground does not receive shadows.', LIGHT, 'Set receiveShadow = true.' );

		} else if ( ! m.castShadow ) add( 'missing-shadows', 'warn', m, 'mesh does not cast shadows.', LIGHT, 'Set castShadow = true (and receiveShadow).' );

	}

	/* 6. camera */
	if ( camera?.isPerspectiveCamera && ! camera.userData.macro ) {

		const LENS = R + 'camera-atmosphere-grade.md#1. Lens and position';
		const fov = camera.getEffectiveFOV();
		if ( fov < 10 || fov > 65 ) add( 'camera-fov', 'warn', camera, `vertical fov ${ +fov.toFixed( 1 ) } degrees is an unusual lens.`, LENS, 'Use about 16 (85 mm) to 53 (24 mm).' );
		if ( groundY !== null && ! camera.userData.aerial ) {

			const h = camera.getWorldPosition( p ).y - groundY;
			if ( h < 0.1 || h > 3 ) add( 'camera-height', 'warn', camera, `camera is ${ h.toFixed( 2 ) } m above the ground.`, LENS, 'Stand it at a real height (about 1.5 to 1.7 m eye level), or set userData.aerial / macro.' );

		}

	}

	return out;

}
