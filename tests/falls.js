'use strict';
const {machine}=require('./runner'),assert=require('assert');
const target=process.argv[2]||'chip8',m=machine(target),{e,cfg}=m;m.runTo('iteration');
let draws=0,cases=0;const op=e.opcode;e.opcode=function(){if((e.m[e.pc]&0xf0)===0xd0)++draws;op.call(e);};
for(const clip of [false,true]){
 e.clipQuirks=clip;
 for(let x=0;x<cfg.WIDTH;x++)for(const y of [0,1,cfg.HEIGHT/2,cfg.HEIGHT-2])for(const dx of [-1,0,1]){
  const nx=(x+dx+cfg.WIDTH)%cfg.WIDTH;
  const base=Array.from({length:cfg.WIDTH*cfg.HEIGHT},(_,j)=>(j^(j>>3))&1),expected=base.slice();
  expected[y*cfg.WIDTH+x]^=1;expected[(y+1)*cfg.WIDTH+nx]^=1;
  e.p[0]=base;e.p[1]=new Array(base.length).fill(0);e.v[8]=x;e.v[9]=y;e.v[4]=nx;e.v[5]=y+1;
  const before=draws;m.call('draw-fall');assert.deepStrictEqual([...e.p[0]],expected);
  assert.equal(draws-before,Math.abs(nx-x)>1?2:1);++cases;
 }
}
console.log(target,cases,'batched falling-grain sprite cases passed for clipping and wrapping.');
