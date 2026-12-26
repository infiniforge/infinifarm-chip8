'use strict';
const {machine}=require('./runner'),assert=require('assert');
const target=process.argv[2]||'chip8';
const dx=[0,-1,1];
function heights(m){return Array.from({length:m.cfg.WIDTH},(_,x)=>{for(let y=0;y<m.cfg.HEIGHT;y++)if(m.bit(x,y))return y;return m.cfg.HEIGHT;});}
function settle(m){let n=0,soil=m.soil(),last=m.get('ground-level');while(m.get('mode')){m.step();m.runTo('iteration');assert(++n<200000,'surface settlement did not terminate');assert.equal(m.soil(),soil,'soil changed between scheduler steps');const ground=m.get('ground-level');if(ground!==last){assert(m.get('collapse-bottom')>0,'ground changed without moved terrain');const center=m.get('center');m.e.v[8]=center;m.call('ground-at');assert.equal(ground,m.e.v[9],'ground does not match the first occupied center cell');last=ground;}}if(m.cfg.target==='megachip')assert.equal(m.get('sky-level'),m.get('ground-level'));return n;}
function place(m,x,j=0){
 const {cfg,e}=m,sx=(x+cfg.WIDTH/2+j%8)&cfg.XM,sy=cfg.HEIGHT-1-j%3;
 assert(m.bit(sx,sy),'excavation source must exist');
 [sx,sy,0,255].forEach((v,k)=>e.m[cfg.labels.ants+k]=v);m.set('population',4);
 e.v[6]=sx;e.v[7]=sy;e.v[8]=x;e.v[14]=0;
 const before=m.soil(),ground=m.get('ground-level'),map=Buffer.from(e.m.slice(cfg.labels.terrain,cfg.labels['terrain-end']));m.call('drop-found');
 assert.equal(e.v[0],1);assert.equal(m.soil(),before);assert.equal(m.get('ground-level'),ground,'deposit directly changed ground');
 const added=[];for(let y=0;y<cfg.HEIGHT;y++)for(let xx=0;xx<cfg.WIDTH;xx++)if(m.bit(xx,y)&&!(map[y*cfg.ROW_BYTES+(xx>>3)]&(128>>(xx&7))))added.push([xx,y]);
 assert.equal(added.length,1);const [lx,ly]=added[0];
 assert.equal(m.get('mode'),1);assert.equal(m.get('surface-active'),1);
 assert.equal(m.get('center'),lx);assert.equal(m.get('floor'),Math.min(cfg.HEIGHT,ly+2));
 const iterations=settle(m);
 return iterations;
}
for(const quirks of [false,true]){
 const m=machine(target,731,quirks,{fastTimers:true}),{cfg,e}=m;m.runTo('iteration');
 // Direct terrain-derived height, including a bottom-only and empty column.
 const profile=Array.from({length:cfg.WIDTH},(_,x)=>x===0?cfg.HEIGHT:x===cfg.WIDTH-1?cfg.HEIGHT-1:(x%Math.min(20,cfg.HEIGHT)));
 m.terrain((x,y)=>y>=profile[x]);
 for(let x=0;x<cfg.WIDTH;x++){e.v[8]=x;m.call('ground-at');assert.equal(e.v[9],profile[x]);}
 // An ordinary collapse without movement leaves the shared reference unchanged.
 for(const ground of [2,cfg.GROUND+3,cfg.HEIGHT-1,cfg.HEIGHT]){
  m.terrain((x,y)=>y>=ground);m.set('ground-level',cfg.GROUND);if(target==='megachip')m.set('sky-level',cfg.GROUND);m.set('center',7);m.set('floor',Math.min(cfg.HEIGHT,ground+2));m.set('changed',0);m.call('start-collapse');settle(m);
  assert.equal(m.get('ground-level'),cfg.GROUND);assert.equal(m.get('surface-active'),0);
 }
 // Consecutive grains in one column form supported slopes, not vertical spires.
 let total=0;
 for(const x of [0,7,cfg.WIDTH-1]){
  m.terrain((x,y)=>y>=cfg.GROUND);m.set('mode',0);m.set('ground-level',cfg.GROUND);if(target==='megachip')m.set('sky-level',cfg.GROUND);
  for(let j=0;j<24;j++){
   total+=place(m,x,j);
   const h=heights(m);
   for(let col=0;col<cfg.WIDTH;col++){
    assert(Math.abs(h[col]-h[(col+1)%cfg.WIDTH])<=1,`steep surface ${col}: ${h[col]},${h[(col+1)%cfg.WIDTH]}`);
    if(h[col]<cfg.HEIGHT-1)for(const d of dx)assert(m.bit((col+d+cfg.WIDTH)%cfg.WIDTH,h[col]+1),`unsupported surface ${col},${h[col]}`);
   }
  }
 }
 // Empty and bottom-only columns use an exclusive floor of HEIGHT safely.
 m.terrain((x,y)=>x===cfg.WIDTH/2&&y===cfg.HEIGHT-1);m.set('mode',0);m.set('ground-level',cfg.HEIGHT);if(target==='megachip')m.set('sky-level',cfg.HEIGHT);total+=place(m,0);
 assert(m.bit(0,cfg.HEIGHT-1));assert.equal(m.soil(),1);
 m.terrain((x,y)=>y===cfg.HEIGHT-1);m.set('mode',0);m.set('ground-level',cfg.HEIGHT-1);if(target==='megachip')m.set('sky-level',cfg.HEIGHT-1);total+=place(m,0);
 // Every successful deposit queues settling, regardless of ground reference.
 for(const landing of [cfg.GROUND-1,cfg.GROUND,cfg.GROUND+1,cfg.HEIGHT-1]){
  m.terrain((x,y)=>y>=landing+1||(x===cfg.WIDTH/2&&y===cfg.HEIGHT-1));
  m.set('ground-level',cfg.GROUND);if(target==='megachip')m.set('sky-level',cfg.GROUND);m.set('mode',0);m.set('surface-active',0);
  const sx=cfg.WIDTH/2,sy=cfg.HEIGHT-1;
  [sx,sy,0,255].forEach((v,k)=>e.m[cfg.labels.ants+k]=v);m.set('population',4);
  e.v[6]=sx;e.v[7]=sy;e.v[8]=0;e.v[14]=0;
  const soil=m.soil();m.call('drop-found');assert.equal(e.v[0],1);assert.equal(m.soil(),soil);
  assert(m.bit(0,landing),'soil must still be deposited');
  assert.equal(m.get('mode'),1,'every deposit must queue collapse');
  assert.equal(m.get('surface-active'),1);
  total+=settle(m);
 }
 // A grain can continue into a lower valley rather than stopping at the first cone floor.
 const valley=x=>{const d=Math.min(x,cfg.WIDTH-x);return Math.min(cfg.HEIGHT-3,cfg.GROUND+Math.min(d,6));};
 m.terrain((x,y)=>y>=valley(x));m.set('mode',0);m.set('ground-level',cfg.GROUND);if(target==='megachip')m.set('sky-level',cfg.GROUND);total+=place(m,0);
 const h=heights(m);for(let col=0;col<cfg.WIDTH;col++)assert(Math.abs(h[col]-h[(col+1)%cfg.WIDTH])<=1);
 console.log(target,'quirks',quirks,'column probes, no-movement ground preservation, 72 deposits/seams and downhill continuation passed', {settlementIterations:total,...m.stats()});
}
