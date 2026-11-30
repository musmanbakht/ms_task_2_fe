import maplibregl from 'maplibre-gl';

const HOTSPOT = ['match',['get','category'],'hotspot_99','#99000d','hotspot_95','#ef3b2c','hotspot_90','#fcae91','not_significant','#d9d9d9','coldspot_90','#bdd7e7','coldspot_95','#3182bd','coldspot_99','#08519c','#737373'];
export function boundsFor(geometry) { const numbers=geometry.coordinates.flat(Infinity);const x=[],y=[];for(let i=0;i<numbers.length;i+=2){x.push(numbers[i]);y.push(numbers[i+1]);}return [[Math.min(...x),Math.min(...y)],[Math.max(...x),Math.max(...y)]]; }
// Retry the panel itself on tile errors so failed requests receive a fresh map/source.
export function prepareHotspotFeatures(features, minimumCoverage = 0.8) {
 if (!Array.isArray(features) || !features.length) throw new Error('Hotspot fishnet data is missing.');
 if (features.some(f => !['Polygon','MultiPolygon'].includes(f.geometry?.type) || !f.geometry.coordinates?.length)) throw new Error('Hotspot fishnet geometry is missing or invalid.');
 const valid = features.filter(f => Number.isFinite(f.properties?.mining_fraction) && Number.isFinite(f.properties?.valid_coverage) && f.properties.valid_coverage >= minimumCoverage);
 const zeroMining = valid.length > 0 && valid.every(f => f.properties.mining_fraction === 0);
 return features.map(f => ({...f, properties:{...f.properties, export_zero_mining: zeroMining && valid.includes(f) && f.properties.reason === 'insufficient_cells_or_zero_variance'}}));
}
export async function renderPanel(options) {
 let last;
 for (let attempt=0; attempt<3; attempt++) {
  try { return await renderPanelOnce(options); }
  catch (error) { last=error; if (/cross-origin|scale bar/i.test(error.message)) throw error; }
 }
 throw new Error(`Map panel failed after three attempts: ${last?.message || 'unknown error'}`);
}
async function renderPanelOnce({ geometry, tile, features, width, height, type }) {
 const scale=width/500, left=Math.round(28*scale), right=Math.round(6*scale), top=Math.round(7*scale), bottom=Math.round(42*scale);
 const mapWidth=width-left-right, mapHeight=height-top-bottom;
 const element=document.createElement('div');Object.assign(element.style,{position:'fixed',left:'-10000px',top:'0',width:`${mapWidth}px`,height:`${mapHeight}px`});document.body.appendChild(element);
 let map;try {
  const source=tile?{type:'raster',tiles:[tile],tileSize:256}:{type:'geojson',data:{type:'FeatureCollection',features}};
  map=new maplibregl.Map({container:element,interactive:false,attributionControl:false,fadeDuration:0,canvasContextAttributes:{preserveDrawingBuffer:true,antialias:true},style:{version:8,transition:{duration:0,delay:0},sources:{data:source},layers:tile?[{id:'data',type:'raster',source:'data',paint:{'raster-opacity':1,'raster-fade-duration':0}}]:[{id:'data',type:'fill',source:'data',paint:{'fill-color':HOTSPOT,'fill-opacity':['case',['boolean',['get','export_zero_mining'],false],0,0.8],'fill-outline-color':'#888888'}},{id:'zero-grid',type:'line',source:'data',filter:['==',['get','export_zero_mining'],true],paint:{'line-color':'#888888','line-width':1}}]}});
  await new Promise((resolve,reject)=>{
   let fitted=false,done=false;
   const cleanup=()=>{clearTimeout(timer);map.off('load',onLoad);map.off('idle',onIdle);map.off('error',onError);};
   const finish=err=>{if(done)return;done=true;cleanup();err?reject(err):resolve();};
   const onError=e=>finish(e.error||new Error('Map layer failed to load'));
   const onLoad=()=>{map.resize();map.fitBounds(boundsFor(geometry),{padding:Math.round(Math.min(mapWidth,mapHeight)*0.025),duration:0});fitted=true;map.triggerRepaint();};
   const onIdle=()=>{if(fitted && map.isStyleLoaded() && map.isSourceLoaded('data') && map.areTilesLoaded())finish();};
   const timer=setTimeout(()=>finish(new Error('Map tiles did not finish loading.')),90000);
   map.on('error',onError);map.on('load',onLoad);map.on('idle',onIdle);
  });
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,width,height);
  ctx.save();ctx.translate(left,top);ctx.beginPath();const polys=geometry.type==='Polygon'?[geometry.coordinates]:geometry.coordinates;for(const poly of polys)for(const ring of poly){ring.forEach(([x,y],i)=>{const p=map.project([x,y]);i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y);});ctx.closePath();}ctx.clip('evenodd');ctx.drawImage(map.getCanvas(),0,0,mapWidth,mapHeight);ctx.restore();
  const sw=map.unproject([0,mapHeight]),ne=map.unproject([mapWidth,0]);
  const stepFor=span=>{const raw=span/4,power=10**Math.floor(Math.log10(raw));return [1,2,5,10].map(n=>n*power).find(n=>n>=raw);};
  const lonStep=stepFor(ne.lng-sw.lng),latStep=stepFor(ne.lat-sw.lat),font=type==='change' ? 15*width/1455 : Math.max(9,10*scale);ctx.font=`${font}px Arial`;ctx.strokeStyle='rgba(65,65,65,0.35)';ctx.lineWidth=Math.max(0.7,scale*0.7);ctx.fillStyle='#202020';
  for(let lon=Math.ceil(sw.lng/lonStep)*lonStep;lon<ne.lng;lon+=lonStep){const x=left+map.project([lon,0]).x,label=`${Math.abs(lon).toFixed(3)}°`,tw=ctx.measureText(label).width;if(x-tw/2<left || x+tw/2>left+mapWidth)continue;ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,top+mapHeight);ctx.stroke();ctx.textAlign='center';ctx.fillText(label,x,top+mapHeight+font+2*scale);}
  for(let lat=Math.ceil(sw.lat/latStep)*latStep;lat<ne.lat;lat+=latStep){const y=top+map.project([0,lat]).y,label=`${Math.abs(lat).toFixed(3)}°`,tw=ctx.measureText(label).width;if(y-tw/2<top || y+tw/2>top+mapHeight)continue;ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(left+mapWidth,y);ctx.stroke();ctx.save();ctx.translate(left-4*scale,y);ctx.rotate(-Math.PI/2);ctx.textAlign='center';ctx.fillText(label,0,0);ctx.restore();}
  ctx.fillStyle='#202020';ctx.textAlign='right';ctx.font=`bold ${font}px Arial`;ctx.fillText(ne.lat<=0?'S':sw.lat>=0?'N':'±',left-4*scale,top+font);ctx.fillText(sw.lng>=0?'E':ne.lng<=0?'W':'±',left+mapWidth,top+mapHeight+font+2*scale);
  ctx.strokeStyle='#626b73';ctx.strokeRect(left,top,mapWidth,mapHeight);
  try{canvas.toDataURL('image/png');}catch{throw new Error('Map tiles cannot be exported because of browser cross-origin restrictions.');}
  const mid=map.unproject([mapWidth/2,mapHeight/2]);const pixelsPerMeter=maplibregl.MercatorCoordinate.fromLngLat(mid).meterInMercatorCoordinateUnits()*512*2**map.getZoom();
  return {canvas,metersPerPixel:1/pixelsPerMeter};
 } finally {map?.remove();element.remove();}
}
export function pdfFromCanvas(canvas) {
 const bytes=Uint8Array.from(atob(canvas.toDataURL('image/jpeg',0.95).split(',')[1]),c=>c.charCodeAt(0));const enc=new TextEncoder();const chunks=[];let offset=0;const offsets=[0];const add=x=>{const b=typeof x==='string'?enc.encode(x):x;chunks.push(b);offset+=b.length;};
 add('%PDF-1.4\n');function obj(n,body){offsets[n]=offset;add(`${n} 0 obj\n${body}\nendobj\n`);}
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');obj(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 960 540] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');offsets[4]=offset;add(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`);add(bytes);add('\nendstream\nendobj\n');const stream='q 960 0 0 540 0 0 cm /Im0 Do Q';obj(5,`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);const start=offset;add('xref\n0 6\n0000000000 65535 f \n');for(let i=1;i<=5;i++)add(`${String(offsets[i]).padStart(10,'0')} 00000 n \n`);add(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`);return new Blob(chunks,{type:'application/pdf'});
}
