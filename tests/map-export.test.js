import test from 'node:test';
import assert from 'node:assert/strict';
import { boundsFor, pdfFromCanvas } from '../src/components/MapExport/mapExport.js';

test('mine bounds support multipolygons',()=>{
 assert.deepEqual(boundsFor({type:'MultiPolygon',coordinates:[[[[1,2],[3,4],[1,2]]],[[[-1,5],[2,7],[-1,5]]]]}),[[-1,2],[3,7]]);
});
test('PDF contains 16:9 page and embedded image dimensions',async()=>{
 const canvas={width:3840,height:2160,toDataURL:()=>`data:image/jpeg;base64,${btoa('fake jpeg')}`};
 const pdf=pdfFromCanvas(canvas);const text=await pdf.text();
 assert.equal(pdf.type,'application/pdf');assert.match(text,/MediaBox \[0 0 960 540\]/);assert.match(text,/\/Width 3840 \/Height 2160/);assert.match(text,/%%EOF/);
});

test('zero mining is transparent only for sufficiently covered valid cells', async () => {
 const {prepareHotspotFeatures}=await import('../src/components/MapExport/mapExport.js');
 const cell=(fraction,coverage,reason)=>({type:'Feature',geometry:{type:'Polygon',coordinates:[[[0,0],[1,0],[0,0]]]},properties:{mining_fraction:fraction,valid_coverage:coverage,reason,category:'unavailable'}});
 const result=prepareHotspotFeatures([cell(0,1,'insufficient_cells_or_zero_variance'),cell(0,0.2,'insufficient_valid_coverage'),cell(null,0,'insufficient_valid_coverage')]);
 assert.deepEqual(result.map(f=>f.properties.export_zero_mining),[true,false,false]);
 assert.deepEqual(result.map(f=>f.properties.category),['unavailable','unavailable','unavailable']);
 assert.equal(prepareHotspotFeatures([cell(0,1,'insufficient_cells_or_zero_variance'),cell(.2,1,'insufficient_cells_or_zero_variance')])[0].properties.export_zero_mining,false);
 assert.throws(()=>prepareHotspotFeatures([]));
 assert.throws(()=>prepareHotspotFeatures([{geometry:null,properties:{}}]));
});
