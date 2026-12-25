'use strict';
const assert=require('assert'),{machine}=require('./runner');
const target=process.argv[2]||'chip8';
for(const quirks of [false,true]){
 const m=machine(target,731,quirks,{fastTimers:true}),{cfg,e}=m;m.runTo('iteration');
 function settle(){let steps=0;while(m.get('mode')){m.step();m.runTo('iteration');assert(++steps<1000000);}}
 // Record the deepest landing across several sweeps, never an intermediate one.
 for(const support of [cfg.GROUND-3,cfg.GROUND+4]){
  m.terrain((x,y)=>y>=support||(x===7&&y===1));m.set('ground-level',cfg.GROUND);if(target==='megachip')m.set('sky-level',cfg.GROUND);
  m.set('center',7);m.set('floor',support);m.set('changed',0);m.call('start-collapse');settle();
  assert(m.bit(7,support-1));assert.equal(m.get('ground-level'),Math.min(cfg.GROUND,support-1));
 }
 // New deposited grain counts as part of its surface collapse even if already supported.
 const raised=cfg.GROUND-3;
 m.terrain((x,y)=>y>=raised);m.set('ground-level',cfg.GROUND);if(target==='megachip')m.set('sky-level',cfg.GROUND);e.v[8]=7;e.v[9]=raised;m.call('surface-trigger');settle();
 assert.equal(m.get('ground-level'),raised);
 // A later deeper collapse cannot lower the reference again.
 m.terrain((x,y)=>y>=cfg.GROUND+4||(x===7&&y===1));m.set('center',7);m.set('floor',cfg.GROUND+4);m.set('changed',0);m.call('start-collapse');settle();
 assert.equal(m.get('ground-level'),raised);
 if(target==='megachip'){
  // Clear sky/tunnel samples in the changed band and compare the full framebuffer.
  // Repaint using current terrain, then raise the shared reference once more.
  m.call('mega-prepare',6000000);
  m.set('ground-level',raised-2);m.call('mega-sky',6000000);
  assert.equal(m.get('sky-level'),m.get('ground-level'));
  require('./mega-display').checkTerrain(m);
  assert.equal(e.m[cfg.labels['mega-frame']+(raised-2)*512],2,'underground must begin at shared ground row');
  assert.equal(e.m[cfg.labels['mega-frame']+(raised-3)*512],1,'row above ground must remain blue');
 }
 // Rejected occupied landings must release a stale worker target for a new route.
 m.terrain((x,y)=>y>=cfg.GROUND);m.set('mode',0);
 [7,cfg.GROUND-1,0,42].forEach((v,k)=>e.m[cfg.labels.ants+k]=v);m.set('population',4);
 e.v[6]=32;e.v[7]=cfg.HEIGHT-1;e.v[8]=7;e.v[13]=42;e.v[14]=0;
 const soil=m.soil();m.call('drop-found');assert.equal(e.v[0],0);assert.equal(e.v[13],255);assert.equal(m.soil(),soil);
 console.log(target,'quirks',quirks,'deepest-landing monotonic ground, shared Mega sky boundary and occupied-drop target recovery passed');
}
