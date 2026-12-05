import {PNG_DATA} from './icon-data.mjs';

// A cyan rising arrow inside a speech bubble: comment-driven stock discovery.
// All assets are local and independent of the authenticated API.
export const MANIFEST={
 name:'AgoraMind',short_name:'AgoraMind',id:'/',start_url:'/',scope:'/',
 display:'standalone',background_color:'#10141b',theme_color:'#10141b',lang:'ja',
 icons:[{src:'/icon-192.png',sizes:'192x192',type:'image/png',purpose:'any'},
 {src:'/icon-512.png',sizes:'512x512',type:'image/png',purpose:'any maskable'}]
};
export const ICON_SVG='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#10141b"/><path d="M26 28H74V64H49L35 75V64H26Z" fill="none" stroke="#70d9ee" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M36 54L46 44L54 50L65 38M55 38H65V48" fill="none" stroke="#70d9ee" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export function iconPng(size){if(!Object.hasOwn(PNG_DATA,size))throw Error('invalid icon size');return Uint8Array.from(atob(PNG_DATA[size]),c=>c.charCodeAt(0));}
export function pwaAsset(path){
 if(path==='/manifest.webmanifest')return new Response(JSON.stringify(MANIFEST),{headers:{'Content-Type':'application/manifest+json; charset=utf-8','Cache-Control':'public, max-age=3600'}});
 if(path==='/favicon.svg')return new Response(ICON_SVG,{headers:{'Content-Type':'image/svg+xml','Cache-Control':'public, max-age=86400'}});
 const sizes={'/apple-touch-icon.png':180,'/icon-192.png':192,'/icon-512.png':512};
 if(Object.hasOwn(sizes,path))return new Response(iconPng(sizes[path]),{headers:{'Content-Type':'image/png','Cache-Control':'public, max-age=86400'}});
 return null;
}
