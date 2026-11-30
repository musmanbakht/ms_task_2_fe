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
