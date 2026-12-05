import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pwaAsset,iconPng,MANIFEST,ICON_SVG} from '../src/pwa.mjs';
import {HTML} from '../src/ui.mjs';
test('iOS home screen has opaque 180px PNG and standalone manifest',async()=>{
 assert.match(HTML,/rel="apple-touch-icon" sizes="180x180" href="\/apple-touch-icon.png\?v=2"/);
 assert.match(HTML,/rel="manifest"/);
 assert.match(ICON_SVG,/linearGradient/);assert.match(ICON_SVG,/rotate\(/);assert.ok(MANIFEST.icons.every(i=>i.src.endsWith('?v=2')));
 assert.equal(MANIFEST.display,'standalone');assert.equal(MANIFEST.start_url,'/');
 for(const n of [180,192,512]){const p=iconPng(n);const v=new DataView(p.buffer,p.byteOffset,p.byteLength);assert.equal(v.getUint32(16),n);assert.equal(v.getUint32(20),n);assert.equal(p[25],2);}
 assert.equal(pwaAsset('/apple-touch-icon.png').headers.get('Content-Type'),'image/png');
 assert.equal(pwaAsset('/api/today'),null);
});
