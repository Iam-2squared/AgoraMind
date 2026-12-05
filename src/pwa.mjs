import {PNG_DATA} from './icon-data.mjs';

// Dark metallic rocket icon.
// All assets are local and independent of the authenticated API.
export const MANIFEST={
 name:'AgoraMind',short_name:'AgoraMind',id:'/',start_url:'/',scope:'/',
 display:'standalone',background_color:'#10141b',theme_color:'#10141b',lang:'ja',
 icons:[{src:'/icon-192.png?v=2',sizes:'192x192',type:'image/png',purpose:'any'},
 {src:'/icon-512.png?v=2',sizes:'512x512',type:'image/png',purpose:'any maskable'}]
};
import {ICON_SVG} from './icon-design.mjs';
export {ICON_SVG};
export function iconPng(size){if(!Object.hasOwn(PNG_DATA,size))throw Error('invalid icon size');return Uint8Array.from(atob(PNG_DATA[size]),c=>c.charCodeAt(0));}
export function pwaAsset(path){
 if(path==='/manifest.webmanifest')return new Response(JSON.stringify(MANIFEST),{headers:{'Content-Type':'application/manifest+json; charset=utf-8','Cache-Control':'public, max-age=3600'}});
 if(path==='/favicon.svg')return new Response(ICON_SVG,{headers:{'Content-Type':'image/svg+xml','Cache-Control':'public, max-age=86400'}});
 const sizes={'/apple-touch-icon.png':180,'/icon-192.png':192,'/icon-512.png':512};
 if(Object.hasOwn(sizes,path))return new Response(iconPng(sizes[path]),{headers:{'Content-Type':'image/png','Cache-Control':'public, max-age=86400'}});
 return null;
}
