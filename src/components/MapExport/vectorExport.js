import { geoMercator, geoPath, geoTransform } from 'd3';

const NS='http://www.w3.org/2000/svg';
const elem=(name,attrs={})=>{const e=document.createElementNS(NS,name);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,String(v)));return e;};
const colors=['#0064C8','#B4B4B4','#006400','#D7191C'];
const changeColors=['#1f78b4','#a6cee3','#6baed6','#08519c','#e6ab02','#d2b48c','#e6c56e','#a6611a','#74c476','#d95f02','#008000','#e31a1c','#6a51a3','#fd8d3c','#31a354','#ff0000'];
let panelSequence=0;
const hot={hotspot_99:'#99000d',hotspot_95:'#ef3b2c',hotspot_90:'#fcae91',not_significant:'#d9d9d9',coldspot_90:'#bdd7e7',coldspot_95:'#3182bd',coldspot_99:'#08519c',unavailable:'#737373'};

export function vectorPanel({geometry,features,width,height,type}) {
 if(!features?.length)throw Error('No vector polygons are available for this map.');
 const unit=width/500,left=Math.round(28*unit),right=Math.round(6*unit),top=Math.round(7*unit),bottom=Math.round(42*unit),mw=width-left-right,mh=height-top-bottom,pad=Math.round(Math.min(mw,mh)*0.025);
 const raw=geoMercator().scale(1).translate([0,0]), coords=geometry.coordinates.flat(Infinity), points=[];
 for(let i=0;i<coords.length;i+=2) points.push(raw([coords[i],coords[i+1]]));
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]), xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys);
 const zoom=Math.min((mw-2*pad)/(xmax-xmin),(mh-2*pad)/(ymax-ymin));
 const projection=geoMercator().scale(zoom).translate([left+mw/2-zoom*(xmin+xmax)/2,top+mh/2-zoom*(ymin+ymax)/2]);
 // Project coordinates directly so GeoJSON ring orientation is preserved without spherical complement clipping.
 const stream=geoTransform({point(lon,lat){const [x,y]=projection([lon,lat]);this.stream.point(x,y);}});
 const path=geoPath(stream).digits(null), svg=elem('svg',{width,height,viewBox:`0 0 ${width} ${height}`});
 svg.append(elem('rect',{width,height,fill:'white'}));
 const clipId=`roi-${panelSequence++}`;const defs=elem('defs'),clip=elem('clipPath',{id:clipId});clip.append(elem('path',{d:path({type:'Feature',geometry}), 'clip-rule':'evenodd'}));defs.append(clip);svg.append(defs);
 const group=elem('g',{'clip-path':`url(#${clipId})`});
 for(const feature of features){if(!['Polygon','MultiPolygon'].includes(feature.geometry?.type))throw Error('Unsupported vector geometry.');const value=feature.properties?.class,cat=feature.properties?.category,empty=feature.properties?.export_zero_mining;const fill=type==='hotspot'?(empty?'none':hot[cat]||hot.unavailable):(type==='change'?changeColors[value]:colors[value]);if(!fill)throw Error(`Unknown classification value ${value}.`);group.append(elem('path',{d:path(feature),fill,'fill-rule':'evenodd',...(type==='hotspot'?{'fill-opacity':empty?1:0.8,stroke:'#888888','stroke-width':0.6}:{stroke:'none'})}));}
 svg.append(group);
 const sw=projection.invert([left,top+mh]),ne=projection.invert([left+mw,top]);const step=span=>{const raw=span/4,p=10**Math.floor(Math.log10(raw));return [1,2,5,10].map(n=>n*p).find(n=>n>=raw);};
 const font=Math.max(9,10*unit);const addText=(text,x,y,extra={})=>{const t=elem('text',{x,y,'font-family':'Arial','font-size':font,fill:'#202020',...extra});t.textContent=text;svg.append(t);};
 for(let lon=Math.ceil(sw[0]/step(ne[0]-sw[0]))*step(ne[0]-sw[0]);lon<ne[0];lon+=step(ne[0]-sw[0])){const x=projection([lon,sw[1]])[0];if(x-left<30*unit||left+mw-x<30*unit)continue;svg.append(elem('path',{d:`M${x},${top}V${top+mh}`,stroke:'#777','stroke-opacity':0.4,'stroke-width':0.7}));addText(`${Math.abs(lon).toFixed(3)}°${lon>=0?'E':'W'}`,x,top+mh+font+2*unit,{'text-anchor':'middle'});}
 for(let lat=Math.ceil(sw[1]/step(ne[1]-sw[1]))*step(ne[1]-sw[1]);lat<ne[1];lat+=step(ne[1]-sw[1])){const y=projection([sw[0],lat])[1];if(y-top<35*unit||top+mh-y<35*unit)continue;svg.append(elem('path',{d:`M${left},${y}H${left+mw}`,stroke:'#777','stroke-opacity':0.4,'stroke-width':0.7}));addText(`${Math.abs(lat).toFixed(3)}°${lat>=0?'N':'S'}`,0,0,{transform:`translate(${left-4*unit} ${y}) rotate(-90)`,'text-anchor':'middle'});}
 svg.append(elem('rect',{x:left,y:top,width:mw,height:mh,fill:'none',stroke:'#626b73'}));
 const lat=projection.invert([left+mw/2,top+mh/2])[1];const metersPerPixel=40075016.68557849*Math.cos(lat*Math.PI/180)/(2*Math.PI*projection.scale());
 return {canvas:{svg,width,height},metersPerPixel};
}

// Record the existing canvas layout drawing commands as native SVG elements.
export function createSvgCanvas(width,height) {
 const svg=elem('svg',{xmlns:NS,width,height,viewBox:`0 0 ${width} ${height}`});
 const measure=document.createElement('canvas').getContext('2d');
 const ctx={fillStyle:'#000',strokeStyle:'#000',lineWidth:1,font:'10px Arial',textAlign:'left',path:'',
  fillRect(x,y,w,h){svg.append(elem('rect',{x,y,width:w,height:h,fill:this.fillStyle}));},
  strokeRect(x,y,w,h){svg.append(elem('rect',{x,y,width:w,height:h,fill:'none',stroke:this.strokeStyle,'stroke-width':this.lineWidth}));},
  fillText(text,x,y,maxWidth){const size=this.font.match(/([\d.]+)px/)?.[1]||10;const t=elem('text',{x,y,fill:this.fillStyle,'font-family':'Arial','font-size':size,'font-weight':this.font.includes('bold')?'bold':'normal','text-anchor':this.textAlign==='center'?'middle':this.textAlign==='right'?'end':'start'});if(maxWidth&&this.measureText(text).width>maxWidth){t.setAttribute('textLength',maxWidth);t.setAttribute('lengthAdjust','spacingAndGlyphs');}t.textContent=text;svg.append(t);},
  measureText(text){measure.font=this.font;return measure.measureText(text);},
  beginPath(){this.path='';},moveTo(x,y){this.path+=`M${x},${y}`;},lineTo(x,y){this.path+=`L${x},${y}`;},closePath(){this.path+='Z';},fill(){svg.append(elem('path',{d:this.path,fill:this.fillStyle}));},stroke(){svg.append(elem('path',{d:this.path,fill:'none',stroke:this.strokeStyle,'stroke-width':this.lineWidth}));},
  drawImage(panel,x,y,w,h){const copy=panel.svg.cloneNode(true);copy.setAttribute('x',x);copy.setAttribute('y',y);copy.setAttribute('width',w);copy.setAttribute('height',h);svg.append(copy);}
 };
 return {width,height,svg,getContext:()=>ctx};
}
export function serializeSvg(svg){return new XMLSerializer().serializeToString(svg);}
export async function vectorPdf(svg,width,height){const { jsPDF }=await import('jspdf');await import('svg2pdf.js');const pdf=new jsPDF({orientation:'landscape',unit:'pt',format:[960,540],compress:true});await pdf.svg(svg,{x:0,y:0,width:960,height:540});return pdf.output('blob');}
export async function svgPng(svg,width,height){const url=URL.createObjectURL(new Blob([serializeSvg(svg)],{type:'image/svg+xml'}));try{return await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;canvas.getContext('2d').drawImage(img,0,0,width,height);canvas.toBlob(blob=>blob?resolve(blob):reject(Error('PNG generation failed')),'image/png');};img.onerror=()=>reject(Error('Unable to render SVG as PNG.'));img.src=url;});}finally{URL.revokeObjectURL(url);}}
