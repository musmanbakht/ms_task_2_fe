import { geoPath, geoTransform } from 'd3';
import proj4 from 'proj4';

proj4.defs('EPSG:32735', '+proj=utm +zone=35 +south +datum=WGS84 +units=m +no_defs');
export const projectUtm = coordinates => proj4('EPSG:4326', 'EPSG:32735', coordinates);
export function assertWgs84GeoJSON(data) {
 const name = data?.crs?.properties?.name;
 if (data?.crs && (!name || !/^(EPSG:4326|urn:ogc:def:crs:EPSG::4326|OGC:CRS84|urn:ogc:def:crs:OGC:1\.3:CRS84)$/i.test(name))) throw Error('Vector GeoJSON has an unsupported coordinate reference system.');
}


const NS='http://www.w3.org/2000/svg';
const elem=(name,attrs={})=>{const e=document.createElementNS(NS,name);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,String(v)));return e;};
const colors=['#0064C8','#B4B4B4','#006400','#D7191C'];
const changeColors=['#1f78b4','#a6cee3','#6baed6','#08519c','#e6ab02','#d2b48c','#e6c56e','#a6611a','#74c476','#d95f02','#008000','#e31a1c','#6a51a3','#fd8d3c','#31a354','#ff0000'];
let panelSequence=0;
const hot={hotspot_99:'#99000d',hotspot_95:'#ef3b2c',hotspot_90:'#fcae91',not_significant:'#d9d9d9',coldspot_90:'#bdd7e7',coldspot_95:'#3182bd',coldspot_99:'#08519c',unavailable:'#737373'};

export function vectorPanel({geometry,features,width,height,type}) {
 if(!features?.length)throw Error('No vector polygons are available for this map.');
 const unit=width/500,left=Math.round(28*unit),right=Math.round(6*unit),top=Math.round(7*unit),bottom=Math.round(42*unit),mw=width-left-right,mh=height-top-bottom,pad=Math.round(Math.min(mw,mh)*0.025);
 const coords=geometry.coordinates.flat(Infinity), points=[];
 for(let i=0;i<coords.length;i+=2) { const point=projectUtm([coords[i],coords[i+1]]);if(!point.every(Number.isFinite))throw Error('Invalid geographic coordinates.');points.push(point); }
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys);
 const zoom=Math.min((mw-2*pad)/(xmax-xmin),(mh-2*pad)/(ymax-ymin));
 if(!Number.isFinite(zoom)||zoom<=0)throw Error('Invalid projected mine extent.');
 const centerE=(xmin+xmax)/2,centerN=(ymin+ymax)/2;
 const toCanvas=([e,n])=>[left+mw/2+(e-centerE)*zoom,top+mh/2-(n-centerN)*zoom];
 const stream=geoTransform({point(lon,lat){const [x,y]=toCanvas(projectUtm([lon,lat]));this.stream.point(x,y);}});
 const path=geoPath(stream).digits(null), svg=elem('svg',{width,height,viewBox:`0 0 ${width} ${height}`});
 svg.append(elem('rect',{width,height,fill:'white'}));
 const clipId=`roi-${panelSequence++}`;const defs=elem('defs'),clip=elem('clipPath',{id:clipId});clip.append(elem('path',{d:path({type:'Feature',geometry}), 'clip-rule':'evenodd'}));defs.append(clip);svg.append(defs);
 const group=elem('g',{'clip-path':`url(#${clipId})`});
 for(const feature of features){if(!['Polygon','MultiPolygon'].includes(feature.geometry?.type))throw Error('Unsupported vector geometry.');const value=feature.properties?.class,cat=feature.properties?.category,empty=feature.properties?.export_zero_mining;const fill=type==='hotspot'?(empty?'none':hot[cat]||hot.unavailable):(type==='change'?changeColors[value]:colors[value]);if(!fill)throw Error(`Unknown classification value ${value}.`);group.append(elem('path',{d:path(feature),fill,'fill-rule':'evenodd',...(type==='hotspot'?{'fill-opacity':empty?1:0.8,stroke:'#888888','stroke-width':0.6}:{stroke:'none'})}));}
 svg.append(group);
 const emin=centerE-mw/(2*zoom),emax=centerE+mw/(2*zoom),nmin=centerN-mh/(2*zoom),nmax=centerN+mh/(2*zoom);
 const font=type==='change' ? 15*width/1455 : Math.max(9,10*unit);const addText=(text,x,y,extra={})=>{const t=elem('text',{x,y,'font-family':'Arial','font-size':font,fill:'#202020',...extra});t.textContent=text;svg.append(t);};
 for(let e=Math.ceil(emin/1000)*1000;e<emax;e+=1000){const x=toCanvas([e,centerN])[0];if(x-left<30*unit||left+mw-x<30*unit)continue;svg.append(elem('path',{d:`M${x},${top}V${top+mh}`,stroke:'#777','stroke-opacity':0.4,'stroke-width':0.7}));addText(`${Math.round(e)} m`,x,top+mh+font+2*unit,{'text-anchor':'middle'});}
 for(let n=Math.ceil(nmin/1000)*1000;n<nmax;n+=1000){const y=toCanvas([centerE,n])[1];if(y-top<35*unit||top+mh-y<35*unit)continue;svg.append(elem('path',{d:`M${left},${y}H${left+mw}`,stroke:'#777','stroke-opacity':0.4,'stroke-width':0.7}));addText(`${Math.round(n)} m`,0,0,{transform:`translate(${left-4*unit} ${y}) rotate(-90)`,'text-anchor':'middle'});}
 addText('N',left-4*unit,top+font,{'text-anchor':'end','font-weight':'bold'});
 addText('E',left+mw,top+mh+font+2*unit,{'text-anchor':'end','font-weight':'bold'});
 svg.append(elem('rect',{x:left,y:top,width:mw,height:mh,fill:'none',stroke:'#626b73'}));
 // Compute the local UTM grid scale from a small meridional displacement on WGS 84.
 const [lon,lat]=proj4('EPSG:32735','EPSG:4326',[centerE,centerN]),phi=lat*Math.PI/180,delta=0.00001;
 const eccentricity2=0.00669437999014,meridionalRadius=6378137*(1-eccentricity2)/Math.pow(1-eccentricity2*Math.sin(phi)**2,1.5);
 const displaced=projectUtm([lon,lat+delta*180/Math.PI]);
 const gridScale=Math.hypot(displaced[0]-centerE,displaced[1]-centerN)/(meridionalRadius*delta);
 const metersPerPixel=1/(zoom*gridScale);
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
