'use strict';
const assert=require('assert'),{machine}=require('./runner');
const target=process.argv[2]||'chip8';
for(const quirks of [false,true]){
 const m=machine(target,731,quirks,{fastTimers:true}),{cfg,e}=m;m.runTo('iteration');
 const depths=[0,1,2,3,cfg.GROUND,cfg.GROUND+7,cfg.HEIGHT-1,cfg.HEIGHT];
 let checked=0;
 for(const ground of depths){
  m.set('ground-level',ground);
  for(let packed=0;packed<255;packed++){
   const x=(packed*13)%cfg.WIDTH,y=(packed*7)%cfg.HEIGHT;
   e.v[10]=x;e.v[11]=y;e.v[13]=packed;e.pc=cfg.labels['target-delta'];m.runTo('target-delta-end');
   const tx=(packed>>4)*(cfg.WIDTH/16)+cfg.WIDTH/32;
   let dx=(tx-x+cfg.WIDTH)%cfg.WIDTH;if(dx>=cfg.WIDTH/2)dx-=cfg.WIDTH;
   let surface=0;while(surface<cfg.HEIGHT&&!m.bit(tx,surface))surface++;
   const base=surface<cfg.HEIGHT?surface+2:Math.min(cfg.HEIGHT-1,ground+2);
   const ty=Math.min(cfg.HEIGHT-1,base+(packed&15)*2*(cfg.HEIGHT/32));
   assert.equal(e.v[6],dx&255,'wrapped target X');
   assert.equal(e.v[7],(ty-y)&255,`target depth ground=${ground} packed=${packed}`);
   assert.equal(e.v[10],x);assert.equal(e.v[11],y);assert.equal(e.v[13],packed);
   checked++;
  }
 }
 // An actual collapse completion must feed the next target calculation.
 const raised=cfg.GROUND-3;
 m.terrain((x,y)=>y>raised||(x===7&&y===raised-1));
 m.set('ground-level',cfg.GROUND);if(target==='megachip')m.set('sky-level',cfg.GROUND);
 m.set('center',7);m.set('floor',raised+1);m.set('changed',0);m.call('start-collapse');
 e.pc=cfg.labels.iteration;let steps=0;
 while(m.get('mode')){m.step();m.runTo('iteration');assert(++steps<100000);}
 assert.equal(m.get('ground-level'),raised,'ground uses the first occupied row below sky');
 e.v[10]=7;e.v[11]=raised+2;e.v[13]=0;e.pc=cfg.labels['target-delta'];m.runTo('target-delta-end');
 assert.equal(e.v[7],1,'target follows its local settled surface plus two');
 console.log(target,'quirks',quirks,checked,'local-surface-plus-two targets, clamping, depth scaling, wrapping and post-collapse refresh passed');
}
