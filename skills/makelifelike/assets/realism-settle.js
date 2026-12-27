/**
 * realism-settle.js  (part of the makelifelike skill)
 * Put things on their supports by measuring the real surfaces, not bounding boxes. Units are metres, +Y is up.
 *
 *   restGap(THREE, object, supports)  -> smallest vertical distance from object down to the supports.
 *                                        > 0 floating, < 0 sunk into them, null = nothing underneath.
 *   settle(THREE, object, supports)   -> moves the object so that gap is 0; returns how far it moved down.
 *   checkResting(THREE, [[object, supports], ...], tolerance = 0.001) -> [{ object, gap }] that fail.
 *
 * supports: a mesh or group, or an array of them (table top, plate, floor, the fruit already placed).
 * Settle from the bottom up: the plate onto the table first, then what lies on the plate.
 * Limits: vertical only (it does not push overlapping neighbours apart sideways, or tip things over),
 * and it ignores things meant to hang. Support faces must face upward.
 */
export function restGap( THREE, object, supports, { samples = 600 } = {} ) {

	const list = [ supports ].flat();
	object.updateWorldMatrix( true, true );
	for ( const s of list ) s.updateWorldMatrix( true, true );

	const points = [], v = new THREE.Vector3();
	object.traverse( ( m ) => {

		const pos = m.isMesh && m.geometry.attributes.position;
		if ( pos ) for ( let i = 0; i < pos.count; i ++ ) points.push( m.getVertexPosition( i, v ).applyMatrix4( m.matrixWorld ).clone() );

	} );
	if ( ! points.length ) return null;

	const box = new THREE.Box3().setFromPoints( points );
	// only the lower half can touch first on any support that is flatter than the object is tall
	const low = points.filter( ( p ) => p.y <= ( box.min.y + box.max.y ) / 2 );
	const step = Math.max( 1, Math.floor( low.length / samples ) );
	const ray = new THREE.Raycaster(), down = new THREE.Vector3( 0, - 1, 0 ), origin = new THREE.Vector3();
	let gap = null;
	for ( let i = 0; i < low.length; i += step ) {

		const p = low[ i ];
		ray.set( origin.set( p.x, box.max.y + 1e-4, p.z ), down );
		const hit = ray.intersectObjects( list, true )[ 0 ];
		if ( hit && ( gap === null || p.y - hit.point.y < gap ) ) gap = p.y - hit.point.y;

	}

	return gap;

}

export function settle( THREE, object, supports, options ) {

	const gap = restGap( THREE, object, supports, options );
	if ( gap === null ) return null;
	const world = object.getWorldPosition( new THREE.Vector3() );
	world.y -= gap;
	object.position.copy( object.parent ? object.parent.worldToLocal( world ) : world );
	object.updateWorldMatrix( true, true );
	return gap;

}

export function checkResting( THREE, pairs, tolerance = 0.001 ) {

	return pairs.map( ( [ object, supports ] ) => ( { object, gap: restGap( THREE, object, supports ) } ) )
		.filter( ( r ) => r.gap === null || Math.abs( r.gap ) > tolerance );

}
