'use strict';
const assert=require('assert'),{machine}=require('./runner');
const target=process.argv[2]||'chip8';
for(const quirks of [false,true]){
 const m=machine(target,731,quirks,{fastTimers:true}),{cfg,e}=m;m.runTo('iteration');
 function prepareFrame(){if(target==='megachip')m.call('mega-prepare',6000000);}
 function settle(){
  let last=m.get('ground-level'),values=[last],changedWhileRunning=false,steps=0;
  while(m.get('mode')){
   m.step();m.runTo('iteration');assert(++steps<1000000,'collapse did not terminate');
   const next=m.get('ground-level');
   if(next!==last){
    assert(m.get('collapse-bottom')>0,'ground changed without collapse movement');
    if(m.get('mode')!==0)changedWhileRunning=true;
    values.push(next);last=next;
   }
  }
  if(target==='megachip'){
   assert.equal(m.get('sky-level'),m.get('ground-level'));
   require('./mega-display').checkTerrain(m);
  }
  return {values,changedWhileRunning};
 }

 // A high landing surface moves ground up; a lower one moves it down. The
 // topmost post-collapse soil cell, rather than the support or start row, wins.
 for(const support of [cfg.GROUND-3,cfg.GROUND+4]){
  m.terrain((x,y)=>(y>=support&&x!==7)||(x===7&&(y===1||y===support)));
  m.set('ground-level',cfg.GROUND);if(target==='megachip')m.set('sky-level',cfg.GROUND);prepareFrame();
  m.set('center',7);m.set('floor',support);m.set('changed',0);m.call('start-collapse');
  const result=settle(),expected=support-1;
  assert(result.changedWhileRunning,'ground update was deferred until collapse completion');
  assert(m.bit(7,expected));assert.equal(m.get('ground-level'),expected);
  assert(result.values.includes(expected));
  if(support<cfg.GROUND)assert(expected<cfg.GROUND,'high surface must raise the ground reference');
  else assert(expected>cfg.GROUND,'low surface must lower the ground reference');
 }

 // An empty column probe keeps the previous ground reference. Nonempty terrain
 // elsewhere cannot make an empty center column overwrite that value.
 const retained=cfg.GROUND+3;
 m.terrain((x,y)=>x===12&&y>=cfg.GROUND);m.set('ground-level',retained);
 if(target==='megachip')m.set('sky-level',retained);prepareFrame();
 m.set('center',10);e.v[8]=10;m.call('refresh-ground');
 assert.equal(m.get('ground-level'),retained,'empty center column must retain ground');
 e.v[8]=10;m.call('ground-at');assert.equal(e.v[9],cfg.HEIGHT,'empty column probe sentinel');

 // A column with only a bottom-edge cell is an open shaft, not a surface.
 // Reject it so one transient collapse does not move the whole sky boundary.
 const bottomOnly=cfg.GROUND+2;
 m.terrain((x,y)=>x===10&&y===cfg.HEIGHT-1);m.set('ground-level',bottomOnly);
 if(target==='megachip')m.set('sky-level',bottomOnly);prepareFrame();
 e.v[8]=10;m.call('refresh-ground',6000000);
 assert.equal(m.get('ground-level'),bottomOnly,'bottom-only shaft pulled ground to the screen edge');
 if(target==='megachip')require('./mega-display').checkTerrain(m);

 // A disconnected underground mass below a cavity cannot replace the first
 // soil cell visible from sky.
 const top=2,cavityStart=4,cavityEnd=8;
 m.terrain((x,y)=>x===7&&(y===top||y>=cavityEnd));
 m.set('ground-level',cfg.GROUND+4);if(target==='megachip')m.set('sky-level',cfg.GROUND+4);prepareFrame();
 m.set('center',7);e.v[8]=7;m.call('refresh-ground',6000000);
 assert.equal(m.get('ground-level'),top,'underground cavity changed the sky-facing ground level');
 for(let y=cavityStart;y<cavityEnd;y++)assert(!m.bit(7,y),'cavity was unexpectedly filled');
 if(target==='megachip')require('./mega-display').checkTerrain(m);

 // Rejected occupied landings preserve soil and release the stale target.
 m.terrain((x,y)=>y>=cfg.GROUND);m.set('mode',0);m.set('ground-level',cfg.GROUND);
 [7,cfg.GROUND-1,0,42].forEach((v,k)=>e.m[cfg.labels.ants+k]=v);m.set('population',4);
 e.v[6]=32;e.v[7]=cfg.HEIGHT-1;e.v[8]=7;e.v[13]=42;e.v[14]=0;
 const soil=m.soil();m.call('drop-found');assert.equal(e.v[0],0);assert.equal(e.v[13],255);assert.equal(m.soil(),soil);
 console.log(target,'quirks',quirks,'rising/falling ground, empty columns and underground cavities passed'+(target==='megachip'?' with Mega repaint':''));
}
