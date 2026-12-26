'use strict';
const assert=require('assert');
const dx=[1,1,0,-1,-1,-1,0,1],dy=[0,1,1,1,0,-1,-1,-1];
function expectedFrame(cfg,bit,ants,ground=cfg.GROUND){
 const width=cfg.DISPLAY_WIDTH||cfg.WIDTH,height=cfg.DISPLAY_HEIGHT||cfg.HEIGHT;
 const pixels=new Uint8Array(width*height),mask=new Uint8Array(cfg.TERRAIN_BYTES),scale=width/cfg.WIDTH;
 const read=(x,y)=>+bit((x+cfg.WIDTH)%cfg.WIDTH,Math.max(0,Math.min(cfg.HEIGHT-1,y)));
 for(let y=0;y<cfg.HEIGHT;y++)for(let x=0;x<cfg.WIDTH;x++){
  const c=read(x,y),n=read(x,y-1),s=read(x,y+1),w=read(x-1,y),e=read(x+1,y);
  const filter=cfg.filter==='smooth'&&n!==s&&w!==e;
  const corners=[filter&&w===n?w:c,filter&&n===e?e:c,filter&&w===s?w:c,filter&&s===e?e:c];
  for(let k=0;k<scale*scale;k++){const solid=scale===1?c:corners[k];pixels[(y*scale+Math.floor(k/scale))*width+x*scale+k%scale]=cfg.target==='xo'?(solid?2:y>=ground?3:0):solid;}
 }
 for(const a of ants)for(const[x,y]of [[a[0],a[1]],[(a[0]-dx[a[2]&7]+cfg.WIDTH)%cfg.WIDTH,a[1]-dy[a[2]&7]]]){
  assert(x>=0&&x<cfg.WIDTH&&y>=0&&y<cfg.HEIGHT,'ant outside logical world');
  const j=y*cfg.ROW_BYTES+(x>>3),b=128>>(x&7);assert(!(mask[j]&b),'ant body overlap');mask[j]|=b;
  for(let sy=0;sy<scale;sy++)for(let sx=0;sx<scale;sx++){const p=(y*scale+sy)*width+x*scale+sx;if(cfg.target==='xo')pixels[p]=1;else pixels[p]^=1;}
 }
 return {pixels,mask};
}
function checkDisplay(m){
 const {e,cfg}=m,ground=cfg.target==='xo'?m.get('display-ground'):m.get('ground-level'),{pixels,mask}=expectedFrame(cfg,m.bit,m.ants(),ground),scale=(cfg.DISPLAY_WIDTH||cfg.WIDTH)/cfg.WIDTH;
 assert.equal(e.p[0].length,(cfg.DISPLAY_WIDTH||cfg.WIDTH)*(cfg.DISPLAY_HEIGHT||cfg.HEIGHT));
 for(let j=0;j<pixels.length;j++){
  assert.equal(e.p[0][j],pixels[j]&1,'plane 1 at physical pixel '+j);
  assert.equal(e.p[1][j],pixels[j]>>1,'plane 2 at physical pixel '+j);
 }
 if(cfg.target==='xo')for(let j=0;j<mask.length;j++)assert.equal(e.m[cfg.labels['ant-mask']+j],mask[j],'logical ant mask byte '+j);
 if(cfg.target==='xo'&&m.get('mode')===0)assert.equal(m.get('display-ground'),m.get('ground-level'),'settled display ground');
 if(cfg.filter==='smooth')for(let j=0;j<cfg.TERRAIN_BYTES;j++)assert.equal(e.m[cfg.labels['render-map']+j],e.m[cfg.labels.terrain+j],'render cache byte '+j);
}
module.exports={checkDisplay,expectedFrame};
