import {deflateSync} from 'node:zlib';
import {writeFileSync} from 'node:fs';
const segments=[
 [[26,28],[74,28]],[[74,28],[74,64]],[[74,64],[49,64]],[[49,64],[35,75]],[[35,75],[35,64]],[[35,64],[26,64]],[[26,64],[26,28]],
 [[36,54],[46,44]],[[46,44],[54,50]],[[54,50],[65,38]],[[55,38],[65,38]],[[65,38],[65,48]]
];
function onStroke(x,y){
 for(const [[ax,ay],[bx,by]] of segments){
  const dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)));
  if((x-ax-t*dx)**2+(y-ay-t*dy)**2<=6.25)return true;
 }
 return false;
}
function crc32(bytes){
 let c=0xffffffff;
 for(const b of bytes){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}
 return (c^0xffffffff)>>>0;
}
function chunk(type,data){
 const label=Buffer.from(type),body=Buffer.concat([label,data]),out=Buffer.alloc(data.length+12);
 out.writeUInt32BE(data.length,0);body.copy(out,4);out.writeUInt32BE(crc32(body),8+data.length);return out;
}
const cache=new Map();
function iconPng(size){
 if(![180,192,512].includes(size))throw Error('invalid icon size');
 if(cache.has(size))return cache.get(size);
 const raw=Buffer.alloc(size*(1+size*3)),bg=[16,20,27],fg=[112,217,238];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  let coverage=0;
  for(const oy of [.25,.75])for(const ox of [.25,.75])if(onStroke((x+ox)*100/size,(y+oy)*100/size))coverage+=.25;
  const i=y*(size*3+1)+1+x*3;
  for(let c=0;c<3;c++)raw[i+c]=Math.round(bg[c]+coverage*(fg[c]-bg[c]));
 }
 const header=Buffer.alloc(13);header.writeUInt32BE(size,0);header.writeUInt32BE(size,4);header[8]=8;header[9]=2;
 const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
 cache.set(size,png);return png;
}

writeFileSync(new URL('../src/icon-data.mjs',import.meta.url),'// Generated icon PNGs.\nexport const PNG_DATA='+JSON.stringify(Object.fromEntries([180,192,512].map(n=>[n,iconPng(n).toString('base64')])))+';\n');
