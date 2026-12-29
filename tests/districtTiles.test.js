import test from 'node:test';
import assert from 'node:assert/strict';
import {parseDistrictTile,districtCell,GRID,FINE,TILE_METRES} from '../src/districtTiles.js';

test('reads a tile with distinct ground and obstacle grids',()=>{
 const n=GRID*GRID,buffer=new ArrayBuffer(4+12*n+FINE*FINE),bytes=new Uint8Array(buffer);bytes.set([68,75,84,49]);new Float32Array(buffer,4,n)[0]=23.5;bytes[4+12*n]=1;
 const tile=parseDistrictTile(buffer);assert.equal(tile.heights[0],23.5);assert.equal(tile.blocked[0],1);assert.throws(()=>parseDistrictTile(new ArrayBuffer(4)),/Invalid/);
});
test('selects cells in the appropriate tile and grid',()=>{
 const tile={};const tiles=new Map([['2_3',tile]]);assert.equal(districtCell(tiles,2*TILE_METRES+5,4*TILE_METRES-5,10).index,0);assert.equal(districtCell(tiles,2*TILE_METRES+5,4*TILE_METRES-5,30).index,0);assert.equal(districtCell(tiles,0,0),null);
});
