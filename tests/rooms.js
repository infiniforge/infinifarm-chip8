'use strict';
const assert=require('assert'),{machine}=require('./runner');
const target=process.argv[2]||'chip8';
for(const quirks of [false,true]){
const m=machine(target,731,quirks,{fastTimers:true}),{cfg,e}=m;
m.runTo('iteration');
const cx=cfg.WIDTH>>1,cy=cfg.HEIGHT>>1;
const dx=target==='megachip'?[-2,-1,0,1,2]:[-1,0,1];
const dy=target==='megachip'?[-1,0,1]:[-1,0];
for(const y of dy)for(const x of dx){
 m.terrain((xx,yy)=>xx===cx+x&&yy===cy+y);
 e.v[10]=cx;e.v[11]=cy;e.v[13]=42;e.v[14]=4;m.set('tick',0);
 m.call('chamber');
 assert.equal(e.v[13],42,`chamber skipped cell offset ${x},${y}`);
}
// Let each successful dig settle. The boundary case has an above-ground
// overhang, which must be skipped without abandoning the allowed cells.
for(const row of [cy,cfg.GROUND]){
 m.terrain((x,y)=>y>=cfg.GROUND-1);
 m.set('ground-level',cfg.GROUND);m.set('mode',0);m.set('population',4);
 if(target==='megachip')m.set('sky-level',cfg.GROUND);
 const soil=m.soil();
 for(let n=0;n<=cfg.CHAMBER_CELLS*2;n++){
  e.v[10]=cx;e.v[11]=row;e.v[13]=42;e.v[14]=0;m.set('tick',0);
  m.call('chamber');
  if(e.v[13]===255)break;
  // A later collapse can move the overhang. Check the actual excavation
  // source now, before the scheduler runs gravity.
  assert(e.v[9]>=cfg.GROUND-1,'chamber excavated open sky above local soil');
  assert(!m.bit(e.v[8],e.v[9]));
  let steps=0;
  while(m.get('mode')){m.step();m.runTo('iteration');assert(++steps<10000);}
 }
 for(const y of dy)for(const x of dx){
  if(row+y>=cfg.GROUND-1)assert(!m.bit(cx+x,row+y),`chamber left dirt at ${x},${y}`);
 }
 assert.equal(m.soil(),soil);
}
console.log(target,'quirks',quirks,'chamber digs the full',dx.length+'x'+dy.length,'room up to the ground boundary');
}
