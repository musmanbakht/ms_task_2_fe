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
