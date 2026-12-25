'use strict';
const fs=require('fs'),assert=require('assert'),{machine}=require('./runner');
const target=process.argv[2]||'chip8';
for(const ips of [200,1000,12000,50000,60000])for(const quirks of [false,true]){
 const m=machine(target,731,quirks,{ips}),{e,cfg}=m;
 let draws=0;const op=e.opcode;e.opcode=function(){if((e.m[e.pc]&0xf0)===0xd0)++draws;op.call(e);};
 e.clipQuirks=quirks;
 assert.equal(cfg.labels['cold-clock']%2,0);assert.equal(cfg.labels['cold-splash']%2,0);
 m.runTo('splash-visible');
 const shown=m.stats().emulatedSeconds,splashDraws=draws;
 assert.equal(splashDraws,18);
 const expected=new Array(64*32).fill(0),bitmap=fs.readFileSync('assets/splash-48x32.bin');
 for(let y=0;y<32;y++)for(let x=0;x<48;x++)expected[y*64+8+x]=+(!!(bitmap[y*6+(x>>3)]&(128>>(x&7))));
 assert.deepStrictEqual([...e.p[0]].slice(0,2048),expected,'splash differs from VMU artwork');
 m.runTo('startup-ready');
 const prepared=m.stats().emulatedSeconds;
 assert.equal(draws,splashDraws,'preparation changed visible splash');
 assert.deepStrictEqual([...e.p[0]].slice(0,2048),expected,'splash was damaged during preparation');
 const soil=m.soil(),center=cfg.WIDTH/2,shaftEnd=cfg.GROUND+8*(cfg.HEIGHT/32);
 const field=new Array(cfg.WIDTH*cfg.HEIGHT).fill(0);
 for(let y=0;y<cfg.HEIGHT;y++)for(let x=0;x<cfg.WIDTH;x++){
  const shaft=x===center&&y>=cfg.GROUND&&y<=shaftEnd;
  const chamber=x>=center-1&&x<=center+1&&y>shaftEnd&&y<=shaftEnd+2;
  const expectedSoil=y>=cfg.GROUND&&!shaft&&!chamber;
  assert.equal(m.bit(x,y),expectedSoil,'initial terrain differs from specification');
  field[y*cfg.WIDTH+x]=+expectedSoil;
 }
 const headY=cfg.GROUND+6*(cfg.HEIGHT/32);
 field[headY*cfg.WIDTH+center]^=1;field[headY*cfg.WIDTH+center-1]^=1;
 m.runTo('simulation-start');
 const start=m.stats().emulatedSeconds;
 assert(start-shown>=5,'simulation started before five seconds');
 if(prepared-shown>=5.1)assert(start-prepared<30/ips,'extra startup delay after slow preparation');
 else assert(start-shown<5.15,'excess delay after fast preparation');
 m.runTo('iteration');
 assert.equal(m.soil(),soil);assert.equal(m.get('population'),4);
 if(cfg.DISPLAY_WIDTH>cfg.WIDTH)require('./scaled-display').checkDisplay(m);
 else assert.deepStrictEqual([...e.p[0]],field,'initial farm display mismatch');
 assert.equal(draws-splashDraws,target==='chip8'?33:41,'unexpected transition draw count');
 // Reset after unused ant records contain arbitrary previous worker data.
 for(let i=4;i<cfg.MAXANTS*4;i++)e.m[cfg.labels.ants+i]=(i*71)&255;
 const transition=draws-splashDraws;
 const instructions=m.stats().instructions;e.pc=cfg.labels['reset-farm'];
 m.runTo('iteration');
 assert.equal(m.get('population'),4);assert.equal(m.soil(),soil);
 if(cfg.DISPLAY_WIDTH>cfg.WIDTH)require('./scaled-display').checkDisplay(m);
 else assert.deepStrictEqual([...e.p[0]],field,'reset farm display mismatch');
 assert(m.stats().instructions-instructions<(target==='xo'?250000:20000),'reset replayed startup wait');
 console.log(target,{ips,quirks,splashDraws,preparationSeconds:+(prepared-shown).toFixed(3),minimumVisibleSeconds:+(start-shown).toFixed(3),transitionDraws:transition});
}
