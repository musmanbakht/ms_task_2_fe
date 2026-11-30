import test from 'node:test';
import assert from 'node:assert/strict';
import { vectorPanel } from '../src/components/MapExport/vectorExport.js';
class Element { constructor(name){this.name=name;this.attrs={};this.children=[];} setAttribute(k,v){this.attrs[k]=String(v);} append(child){this.children.push(child);} }
globalThis.document={createElementNS:(_namespace,name)=>new Element(name)};
const poly={type:'Polygon',coordinates:[[[29,-26],[29.05,-26],[29.05,-25.95],[29,-25.95],[29,-26]]]};
const polygonWithHole={type:'Polygon',coordinates:[poly.coordinates[0],[[29.01,-25.99],[29.02,-25.99],[29.02,-25.98],[29.01,-25.99]]]};
test('classification panel contains native paths with class colours and polygon holes',()=>{
 const panel=vectorPanel({geometry:poly,features:[{type:'Feature',geometry:polygonWithHole,properties:{class:3}}],width:480,height:400,type:'classification'});
 const svg=panel.canvas.svg,group=svg.children.find(c=>c.name==='g'), path=group.children[0];
 assert.equal(path.name,'path');assert.equal(path.attrs.fill,'#D7191C');assert.equal(path.attrs['fill-rule'],'evenodd');
 assert.equal((path.attrs.d.match(/M/g)||[]).length,2);
 assert.equal(svg.children.some(c=>c.name==='image'),false);
 assert.ok(panel.metersPerPixel>0);
});
test('zero mining fishnet stays transparent with boundary',()=>{
 const panel=vectorPanel({geometry:poly,features:[{type:'Feature',geometry:poly,properties:{category:'unavailable',export_zero_mining:true}}],width:480,height:400,type:'hotspot'});
 const path=panel.canvas.svg.children.find(c=>c.name==='g').children[0];assert.equal(path.attrs.fill,'none');assert.equal(path.attrs.stroke,'#888888');
});

test('UTM transformation matches a reference coordinate and preserves input geometry', async()=>{
 const {projectUtm}=await import('../src/components/MapExport/vectorExport.js');
 const [e,n]=projectUtm([29,-26]);assert.ok(Math.abs(e-700180.5402)<0.1);assert.ok(Math.abs(n-7122784.1642)<0.1);
 const before=JSON.stringify(polygonWithHole);const panel=vectorPanel({geometry:poly,features:[{type:'Feature',geometry:polygonWithHole,properties:{class:3}}],width:480,height:400,type:'classification'});
 assert.equal(JSON.stringify(polygonWithHole),before);
 const labels=panel.canvas.svg.children.filter(e=>e.name==='text').map(e=>e.textContent);
 assert.equal(labels.filter(text=>text==='E').length,1);assert.equal(labels.filter(text=>text==='N').length,1);assert.ok(labels.some(text=>/^\d{6,7} m$/.test(text))); assert.ok(labels.filter(text=>/^\d/.test(text)).every(text=>text.endsWith(' m'))); 
});
test('GeoJSON CRS is checked, with RFC 7946 default and incompatible CRS rejected',async()=>{
 const {assertWgs84GeoJSON}=await import('../src/components/MapExport/vectorExport.js');
 assert.doesNotThrow(()=>assertWgs84GeoJSON({type:'FeatureCollection',features:[]}));
 assert.doesNotThrow(()=>assertWgs84GeoJSON({crs:{properties:{name:'EPSG:4326'}}}));
 assert.throws(()=>assertWgs84GeoJSON({crs:{properties:{name:'EPSG:3857'}}}));
});
