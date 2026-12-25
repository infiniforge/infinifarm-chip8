'use strict';
const assert=require('assert');
const dx=[1,1,0,-1,-1,-1,0,1],dy=[0,1,1,1,0,-1,-1,-1];
function checkDisplay(m){
 const {e,cfg}=m,l=cfg.labels,mask=new Uint8Array(cfg.TERRAIN_BYTES);
 for(const a of m.ants()){
  for(const [x,y]of [[a[0],a[1]],[(a[0]-dx[a[2]&7]+cfg.WIDTH)%cfg.WIDTH,a[1]-dy[a[2]&7]]]){
   assert(x>=0&&x<cfg.WIDTH&&y>=0&&y<cfg.HEIGHT,'ant outside display');
   const j=y*cfg.ROW_BYTES+(x>>3),bit=128>>(x&7);
   assert(!(mask[j]&bit),'ant bodies overlap');mask[j]|=bit;
  }
 }
 for(let y=0;y<cfg.HEIGHT;y++)for(let b=0;b<cfg.ROW_BYTES;b++){
  const j=y*cfg.ROW_BYTES+b,t=e.m[l.terrain+j],s1=e.m[l['soil-texture1']+j],
   a1=y>=cfg.GROUND?255:0,a2=a1;
  assert.equal(s1,0,'soil must have no texture');
  assert.equal(e.m[l['air-texture1']+j],a1,'tunnels must have no texture');
  const base1=(255^t)&a1,base2=t|((255^t)&a2);
  assert.equal(e.m[l['base-plane1']+j],base1,'base plane 1 at byte '+j);
  assert.equal(e.m[l['base-plane2']+j],base2,'base plane 2 at byte '+j);
  assert.equal(e.m[l['ant-mask']+j],mask[j],'ant overlay at byte '+j);
  for(let k=0;k<8;k++){
   const bit=128>>k,p=y*cfg.WIDTH+b*8+k,ant=!!(mask[j]&bit);
   assert.equal(e.p[0][p],+(ant||!!(base1&bit)),'plane 1 at pixel '+p);
   assert.equal(e.p[1][p],+(!ant&&!!(base2&bit)),'plane 2 at pixel '+p);
  }
 }
}
module.exports={checkDisplay};
