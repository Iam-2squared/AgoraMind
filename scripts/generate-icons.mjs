import {deflateSync} from 'node:zlib';
import {writeFileSync} from 'node:fs';
import {pixel} from '../src/icon-design.mjs';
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
 const raw=Buffer.alloc(size*(1+size*3));
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const sum=[0,0,0];
  for(const oy of [.25,.75])for(const ox of [.25,.75]){
   const v=pixel((x+ox)*100/size,(y+oy)*100/size);
   for(let c=0;c<3;c++)sum[c]+=v[c];
  }
  const i=y*(size*3+1)+1+x*3;
  for(let c=0;c<3;c++)raw[i+c]=Math.round(sum[c]/4);
 }
 const header=Buffer.alloc(13);header.writeUInt32BE(size,0);header.writeUInt32BE(size,4);header[8]=8;header[9]=2;
 const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
 cache.set(size,png);return png;
}

writeFileSync(new URL('../src/icon-data.mjs',import.meta.url),'// Generated icon PNGs.\nexport const PNG_DATA='+JSON.stringify(Object.fromEntries([180,192,512].map(n=>[n,iconPng(n).toString('base64')])))+';\n');
