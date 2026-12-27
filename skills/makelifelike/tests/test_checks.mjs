// Run: node tests/test_checks.mjs
// three is found at $THREE_PATH (the three package folder), default ./node_modules/three.
import assert from 'node:assert/strict';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readFileSync, existsSync } from 'node:fs';
import { checkScene } from '../assets/realism-checks.js';

const dir = resolve( process.env.THREE_PATH || 'node_modules/three' );
const THREE = await import( pathToFileURL( join( dir, 'build/three.module.js' ) ).href );

// table integrity: enough names, unique, every source heading exists
const root = new URL( '..', import.meta.url );
const { sizes } = JSON.parse( readFileSync( new URL( 'assets/element-sizes.json', root ) ) );
const names = sizes.flatMap( ( e ) => e.names );
assert.ok( names.length >= 60 && new Set( names ).size === names.length );
for ( const e of sizes ) {

	const [ file, heading ] = e.source.split( '#' );
	assert.ok( existsSync( new URL( file, root ) ) && readFileSync( new URL( file, root ), 'utf8' ).includes( `\n## ${ heading }\n` ), e.source );
	assert.ok( e.min <= e.max );

}

const tex = new THREE.Texture();
const mat = ( o = {} ) => new THREE.MeshStandardMaterial( { color: 0x808080, roughness: 0.6, metalness: 0, ...o } );
function box( name, w, h, d, x, y, z, material = mat() ) {

	const m = new THREE.Mesh( new THREE.BoxGeometry( w, h, d ), material );
	m.name = name; m.position.set( x, y, z ); m.castShadow = m.receiveShadow = true;
	return m;

}

function base() {

	const scene = new THREE.Scene();
	const ground = box( 'ground', 20, 0.1, 20, 0, - 0.05, 0, mat( { roughnessMap: tex } ) );
	ground.castShadow = false;
	const sun = new THREE.DirectionalLight( 0xffffff, 3 ); sun.name = 'Sun'; sun.castShadow = true;
	const camera = new THREE.PerspectiveCamera( 38, 16 / 9 ); camera.position.set( 0, 1.6, 6 );
	scene.add( ground, sun );
	return { scene, camera, ground, sun };

}

// clean scene
{

	const { scene, camera } = base();
	const door = box( 'Door_01', 0.9, 2.1, 0.05, - 2, 1.05, 0, mat( { roughnessMap: tex } ) ); door.rotation.y = 0.7;
	const table = box( 'coffeeTable', 1, 0.42, 0.6, 1, 0.21, 0 );
	const cup = box( 'cup', 0.08, 0.1, 0.08, 1, 0.47, 0 ); // rests on the table
	const metal = box( 'bracket', 0.1, 0.1, 0.1, 3, 0.05, 0, mat( { metalness: 1 } ) );
	scene.add( door, table, cup, metal );
	assert.deepEqual( checkScene( THREE, scene, camera ), [] );

}

// known faults
{

	const { scene, camera, ground, sun } = base();
	ground.receiveShadow = false;
	sun.castShadow = false;
	const sun2 = new THREE.DirectionalLight( 0xffffff, 2 ); sun2.name = 'Sun2';
	camera.position.y = 12; camera.fov = 100; camera.updateProjectionMatrix();
	const geo = new THREE.BoxGeometry( 0.2, 0.2, 0.2 ), shared = mat();
	for ( let i = 0; i < 6; i ++ ) {

		const m = new THREE.Mesh( geo, shared );
		m.name = 'crate' + i; m.position.set( i, 0.1, - 3 ); m.castShadow = true;
		scene.add( m );

	}

	const noShadow = box( 'noshadow', 0.2, 0.2, 0.2, 8, 0.1, 0 ); noShadow.castShadow = false;
	const scaled = new THREE.Group(); scaled.name = 'fridge'; scaled.add( box( '', 0.6, 1.6, 0.6, 0, 0.8, 0 ) );
	scaled.scale.setScalar( 2 ); scaled.position.set( - 6, 0, 0 );
	scene.add(
		sun2, noShadow, scaled,
		box( 'door', 0.9, 4, 0.05, - 3, 2, 0 ),
		box( 'floaty', 0.3, 0.3, 0.3, 3, 1, 0 ),
		box( 'sunken', 0.3, 0.3, 0.3, 5, 0, 0 ),
		box( 'halfmetal', 0.2, 0.2, 0.2, - 8, 0.1, 0, mat( { metalness: 0.5 } ) ),
		box( 'wall', 4, 3, 0.2, 0, 1.5, - 8 ),
		box( 'coal', 0.2, 0.2, 0.2, - 1, 0.1, 3, mat( { color: 0x000000 } ) ),
		box( 'paper', 0.2, 0.2, 0.2, 1, 0.1, 3, mat( { color: 0xffffff } ) )
	);

	const found = checkScene( THREE, scene, camera );
	const has = ( id, object ) => assert.ok( found.some( ( f ) => f.id === id && f.object === object ), `missing ${ id } on ${ object }` );
	has( 'size', 'door' ); has( 'size', 'fridge' );
	has( 'floating', 'floaty' ); has( 'ground-intersect', 'sunken' );
	has( 'identical-copies', 'crate0' ); has( 'metalness', 'halfmetal' );
	has( 'constant-roughness', 'wall' ); has( 'pure-albedo', 'coal' ); has( 'pure-albedo', 'paper' );
	has( 'missing-shadows', 'Sun' ); has( 'missing-shadows', 'ground' ); has( 'missing-shadows', 'noshadow' );
	has( 'multiple-suns', 'Sun2' ); has( 'camera-height', 'PerspectiveCamera#' + camera.id ); has( 'camera-fov', 'PerspectiveCamera#' + camera.id );
	assert.equal( found.length, 17, JSON.stringify( found, null, 1 ) );
	for ( const f of found ) assert.ok( /Read references\/.+#.+\./.test( f.fix ) && f.severity && f.message );

}

console.log( 'test_checks: ok' );
