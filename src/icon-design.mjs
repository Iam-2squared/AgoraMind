// Original vector artwork. No external images, image-generation service or AI calls.
const circle=(cx,cy,r)=>Array.from({length:40},(_,i)=>[cx+r*Math.cos(i*Math.PI/20),cy+r*Math.sin(i*Math.PI/20)]);
const rotate=([x,y])=>[50+(x-50)*Math.cos(.56)-(y-50)*Math.sin(.56),50+(x-50)*Math.sin(.56)+(y-50)*Math.cos(.56)];
const metal=[[0,'#4c535e'],[.17,'#aab4c0'],[.27,'#d1dae2'],[.4,'#727d88'],[.56,'#3b434d'],[.79,'#202731'],[1,'#697786']];
const fin=[[0,'#8c98a5'],[.28,'#505b68'],[.68,'#202630'],[1,'#4e5965']];
export const layers=[
 {points:[[40,53],[30,65],[28,76],[42,69],[46,59]],stops:fin},
 {points:[[60,53],[70,65],[72,76],[58,69],[54,59]],stops:fin},
 {points:[[45,70],[55,70],[55,78],[45,78]],stops:[[0,'#7b8795'],[.45,'#252e38'],[1,'#566472']]},
 {points:[[46,79],[50,88],[54,79],[50,81]],stops:[[0,'#195b76'],[.5,'#73d7f4'],[1,'#164457']]},
 {points:[[50,13],[44,20],[39,30],[36,42],[36,54],[40,66],[44,72],[56,72],[60,66],[64,54],[64,42],[61,30],[56,20]],stops:metal},
 {points:[[50,13],[44,20],[39,30],[36,42],[38,37],[44,24]],stops:[[0,'#dce4eb'],[1,'#8293a4']]},
 {points:[[39,63],[44,71],[56,71],[61,63],[59,66],[41,66]],stops:[[0,'#a3afba'],[.5,'#222a33'],[1,'#5c6b7b']]},
 {points:circle(50,40,7.6),stops:[[0,'#d0dae5'],[.45,'#657684'],[1,'#1c2530']]},
 {points:circle(50,40,5.7),stops:[[0,'#152937'],[.55,'#101a26'],[1,'#2e6075']]},
 {points:circle(48.5,38.2,1.5),stops:[[0,'#81cce3'],[1,'#4d829b']]}
].map(s=>({...s,min:Math.min(...s.points.map(p=>p[0])),max:Math.max(...s.points.map(p=>p[0]))}));
export const background=[[0,'#151a22'],[.56,'#0d1118'],[1,'#07090e']];
const hex=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
function color(stops,t){
 t=Math.min(1,Math.max(0,t));
 let n=1;while(n<stops.length-1&&t>stops[n][0])n++;
 const [a,ac]=stops[n-1], [b,bc]=stops[n], f=(t-a)/(b-a);
 const p=hex(ac),q=hex(bc);return p.map((v,i)=>v+(q[i]-v)*f);
}
function inside(points,x,y){
 let hit=false;
 for(let i=0,j=points.length-1;i<points.length;j=i++){
  const [a,b]=points[i],[c,d]=points[j];
  if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit;
 }
 return hit;
}
export function pixel(x,y){
 let c=color(background,Math.hypot((x-47)/72,(y-43)/72));
 const dx=x-50,dy=y-50;
 const px=50+dx*Math.cos(.56)+dy*Math.sin(.56),py=50-dx*Math.sin(.56)+dy*Math.cos(.56);
 for(const s of layers)if(inside(s.points,px,py))c=color(s.stops,(px-s.min)/(s.max-s.min));
 return c;
}
const stopsSvg=stops=>stops.map(([n,c])=>'<stop offset="'+n+'" stop-color="'+c+'"/>').join('');
export const ICON_SVG='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="bg" cx=".47" cy=".43" r=".72">'+stopsSvg(background)+'</radialGradient>'+layers.map((s,i)=>'<linearGradient id="m'+i+'" x1="0" y1="0" x2="1" y2="0">'+stopsSvg(s.stops)+'</linearGradient>').join('')+'</defs><rect width="100" height="100" fill="url(#bg)"/><g transform="rotate(32.0856 50 50)">'+layers.map((s,i)=>'<polygon points="'+s.points.map(p=>p.map(n=>n.toFixed(2)).join(',')).join(' ')+'" fill="url(#m'+i+')"/>').join('')+'</g></svg>';
