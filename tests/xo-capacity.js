'use strict';
const assert=require('assert'),{machine}=require('./runner'),{checkDisplay}=require('./xo-display');
const m=machine('xo',914),{e,cfg}=m;m.runTo('iteration');
e.v[14]=0;m.call('unpack');m.call('draw-ant');
m.set('population',cfg.MAXANTS*4);
for(let j=0;j<cfg.MAXANTS;j++){
 const p=cfg.labels.ants+j*4;
 [4+10*(j%12),24+8*Math.floor(j/12),0,255].forEach((v,k)=>e.m[p+k]=v);
 e.v[14]=j*4;m.call('unpack');m.call('draw-ant');
}
checkDisplay(m);const soil=m.soil(),initial=m.ants(),changed=new Set();let peak=48,min=48;
for(let n=0;n<10000;n++){
 m.step();m.runTo('iteration');
 const ants=m.ants();assert(ants.length>=1&&ants.length<=48);peak=Math.max(peak,ants.length);min=Math.min(min,ants.length);
 for(let j=0;j<ants.length;j++)if(ants[j][0]!==initial[j][0]||ants[j][1]!==initial[j][1])changed.add(j);
 if(n%100===0){checkDisplay(m);assert.equal(m.soil(),soil);}
}
assert(changed.has(47),'last ant record never moved');assert.equal(changed.size,48,'some worker slots never moved');
console.log('XO full 48-worker capacity, all records active, bounded population, soil and exact colors passed',{iterations:10000,peak,min,...m.stats()});
