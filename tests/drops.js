'use strict';
const assert=require('assert'),{machine}=require('./runner');
const target=process.argv[2]||'chip8';
for(const quirks of [false,true]){
 const m=machine(target,731,quirks,{fastTimers:true}),{cfg,e}=m;m.runTo('iteration');
 let cases=0;
 // Check both diagonal choices, the wrapping seam, byte seams and deep page crossings.
 for(const x of [0,7,cfg.WIDTH-1])for(const side of [-1,1])for(const bottom of [cfg.GROUND+4,cfg.HEIGHT-1]){
  const shaft=(x+side+cfg.WIDTH)%cfg.WIDTH,sx=(x+cfg.WIDTH/2)%cfg.WIDTH,sy=cfg.HEIGHT-1;
  m.terrain((xx,y)=>y>=cfg.GROUND&&!(xx===shaft&&y<bottom));
  m.set('ground-level',cfg.GROUND);if(target==='megachip')m.set('sky-level',cfg.GROUND);m.set('mode',0);m.set('surface-active',0);
  [sx,sy,0,255].forEach((v,k)=>e.m[cfg.labels.ants+k]=v);m.set('population',4);
  if(target==='megachip')m.call('mega-prepare',6000000);
  const map=Buffer.from(e.m.slice(cfg.labels.terrain,cfg.labels['terrain-end'])),soil=m.soil();
  e.v[6]=sx;e.v[7]=sy;e.v[8]=x;e.v[14]=0;m.call('drop-found');
  assert.equal(e.v[0],1);assert.equal(m.soil(),soil);assert(m.bit(shaft,bottom-1),'grain stopped before shaft bottom');
  assert(!m.bit(sx,sy));assert.equal(m.get('mode'),1,'underground grain failed to queue collapse');
  assert.equal(m.get('ground-level'),cfg.GROUND);assert.equal(m.get('surface-active'),1);
  let changes=0;for(let y=0;y<cfg.HEIGHT;y++)for(let xx=0;xx<cfg.WIDTH;xx++){
   const old=!!(map[y*cfg.ROW_BYTES+(xx>>3)]&(128>>(xx&7)));
   if(old!==m.bit(xx,y))changes++;
  }
  assert.equal(changes,2,'fall changed surrounding terrain before settling');
  let steps=0;while(m.get('mode')){m.step();m.runTo('iteration');assert(++steps<200000,'underground settling did not finish');assert.equal(m.soil(),soil);}
  assert.equal(m.get('ground-level'),cfg.GROUND,'deepest underground landing changed ground');
  if(target==='megachip')require('./mega-display').checkTerrain(m);
  cases++;
 }
 console.log(target,'quirks',quirks,cases,'diagonal shaft drops cross ground, wrap/byte/page edges, conserve soil and settle underground deposits');
}
