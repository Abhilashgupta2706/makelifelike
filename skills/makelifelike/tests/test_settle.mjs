// node test_settle.mjs   (THREE_PATH env: path to a three package, default node_modules/three)
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { settle, restGap, checkResting } from '../assets/realism-settle.js';

const THREE = await import( pathToFileURL( path.resolve( process.env.THREE_PATH || 'node_modules/three', 'build/three.module.js' ) ) );
const table = new THREE.Mesh( new THREE.BoxGeometry( 1, 0.1, 1 ) ); table.position.y = 0.7; // top at 0.75
const fruit = new THREE.Mesh( new THREE.SphereGeometry( 0.04, 48, 32 ) ); fruit.position.set( 0.1, 0.9, 0 );
assert.ok( Math.abs( restGap( THREE, fruit, table ) - 0.11 ) < 1e-3 ); // floating
settle( THREE, fruit, table );
assert.ok( Math.abs( fruit.position.y - 0.79 ) < 1e-3 );
fruit.position.y = 0.76; // sunk
settle( THREE, fruit, table );
assert.ok( Math.abs( fruit.position.y - 0.79 ) < 1e-3 );
// a second fruit on the first, inside a rotated and scaled parent
const group = new THREE.Group(); group.position.set( 0, 2, 0 ); group.rotation.y = 1; group.scale.setScalar( 2 );
const top = new THREE.Mesh( new THREE.SphereGeometry( 0.02, 48, 32 ) ); group.add( top );
group.updateMatrixWorld(); top.position.copy( group.worldToLocal( new THREE.Vector3( 0.1, 1.2, 0 ) ) );
settle( THREE, top, [ table, fruit ] );
assert.ok( Math.abs( top.getWorldPosition( new THREE.Vector3() ).y - 0.87 ) < 2e-3 );
const off = fruit.clone(); off.position.set( 3, 1, 3 );
assert.equal( restGap( THREE, off, table ), null );
assert.equal( checkResting( THREE, [ [ fruit, table ], [ off, table ] ] ).length, 1 );
console.log( 'ok' );
