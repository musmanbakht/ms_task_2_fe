import { useRef, useState } from 'react';
import { ResponsiveContainer } from 'recharts';
import { FaDownload } from 'react-icons/fa';

export default function DownloadableChart({children,...props}) {
 const ref=useRef(null), [open,setOpen]=useState(false), [error,setError]=useState('');
 const download = (format) => {
  const svg=ref.current?.querySelector('svg.recharts-surface'); if(!svg){setError('Chart is not ready.');return;}
  const clone=svg.cloneNode(true); clone.setAttribute('xmlns','http://www.w3.org/2000/svg');
  const originals=svg.querySelectorAll('*'), copies=clone.querySelectorAll('*');
  const properties=['fill','stroke','stroke-width','stroke-dasharray','font-family','font-size','font-weight','text-anchor','opacity'];
  copies.forEach((el,i)=>{const style=getComputedStyle(originals[i]);properties.forEach(p=>{const v=style.getPropertyValue(p);if(v)el.style.setProperty(p,v);});});
  const width=svg.clientWidth || 800,height=svg.clientHeight || 400;clone.setAttribute('width',width);clone.setAttribute('height',height);
  const xml=new XMLSerializer().serializeToString(clone), url=URL.createObjectURL(new Blob([xml],{type:'image/svg+xml;charset=utf-8'}));
  const save=(href,ext)=>{const a=document.createElement('a');a.href=href;a.download=`chart.${ext}`;a.click();};
  if(format==='svg'){save(url,'svg');setTimeout(()=>URL.revokeObjectURL(url),1000);} else {const img=new Image();img.onload=()=>{const canvas=document.createElement('canvas');canvas.width=width*2;canvas.height=height*2;const context=canvas.getContext('2d');context.fillStyle='white';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(img,0,0,canvas.width,canvas.height);canvas.toBlob(blob=>{if(blob){const png=URL.createObjectURL(blob);save(png,'png');setTimeout(()=>URL.revokeObjectURL(png),1000);}else setError('Could not generate PNG.');});URL.revokeObjectURL(url);};img.onerror=()=>{URL.revokeObjectURL(url);setError('Could not generate PNG.');};img.src=url;} setOpen(false);
 };
 return <div ref={ref} className="relative w-full h-full"><div className="absolute right-1 top-1 z-10"><button type="button" aria-label="Download chart" aria-expanded={open} onClick={()=>setOpen(!open)} className="rounded bg-white p-2 text-gray-600 shadow hover:text-blue-700"><FaDownload /></button>{open && <div className="absolute right-0 mt-1 rounded bg-white shadow border z-20"><button className="block px-4 py-2 hover:bg-gray-100" onClick={()=>download('svg')}>SVG</button><button className="block px-4 py-2 hover:bg-gray-100" onClick={()=>download('png')}>PNG</button></div>}</div>{error && <span role="alert" className="absolute z-10 text-red-700 bg-white">{error}</span>}<ResponsiveContainer {...props}>{children}</ResponsiveContainer></div>;
}
