'use strict';
// Differential checks against the last shipped scalar CHIP-8 collapse, plus
// independent pixel, soil and stability oracles.
const assert=require('assert'),fs=require('fs'),crypto=require('crypto'),path=require('path');
const {machine}=require('./runner');
const artifacts=process.argv[2];assert(artifacts,'Pass the baseline artifact directory (tools/test-collapse.sh).');
const pop=Array.from({length:256},(_,n)=>n.toString(2).replace(/0/g,'').length);
const dx=[1,1,0,-1,-1,-1,0,1],dy=[0,1,1,1,0,-1,-1,-1];
function create(baseline,quirks=false,clip=false){
 const previous=process.env.FARM_ARTIFACT_DIR;
 if(baseline)process.env.FARM_ARTIFACT_DIR=artifacts;else delete process.env.FARM_ARTIFACT_DIR;
 const m=machine('chip8',731,quirks);
 if(previous===undefined)delete process.env.FARM_ARTIFACT_DIR;else process.env.FARM_ARTIFACT_DIR=previous;
 m.runTo('iteration');m.e.clipQuirks=clip;
 const trace={draws:0,rng:[],rows:[],captureRows:false};const opcode=m.e.opcode;
 m.e.opcode=function(){
  const op=this.m[this.pc]<<8|this.m[this.pc+1];
  if(trace.captureRows&&this.pc===m.cfg.labels['prepare-row'])trace.rows.push(
   [m.get('row'),m.get('changed'),trace.rng.length,crypto.createHash('sha256').update(terrain(m)).digest('hex')]);
  if((op&0xf000)===0xd000)++trace.draws;
  opcode.call(this);
  if((op&0xf000)===0xc000)trace.rng.push(this.v[(op>>8)&15]);
 };
 m.trace=trace;return m;
}
function terrain(m){return Buffer.from(m.e.m.slice(m.cfg.labels.terrain,m.cfg.labels.terrain+256));}
function pixels(m){
 const bits=new Array(2048);for(let y=0;y<32;y++)for(let x=0;x<64;x++)bits[y*64+x]=+m.bit(x,y);
 for(const [x,y,state]of m.ants()){bits[y*64+x]^=1;bits[(y-dy[state&7])*64+(x-dx[state&7]+64)%64]^=1;}
 return bits;
}
function reset(m,fn,fields){
 m.terrain(fn);for(const [key,value]of Object.entries(fields))m.set(key,value);
 m.e.v.fill(0);m.e.p[0]=pixels(m);m.e.p[1]=new Array(2048).fill(0);
 m.trace.draws=0;m.trace.rng.length=0;m.trace.rows.length=0;
}
function equal(a,b,message){
 assert.deepStrictEqual(terrain(b),terrain(a),message+' terrain');
 for(const key of ['row','column','remaining','changed','mode'])assert.equal(b.get(key),a.get(key),message+' '+key);
 assert.deepStrictEqual(b.trace.rng,a.trace.rng,message+' random choices');
 assert.deepStrictEqual(Buffer.from(b.e.p[0]),Buffer.from(a.e.p[0]),message+' display');
 assert.deepStrictEqual(Buffer.from(b.e.p[0]),Buffer.from(pixels(b)),message+' independent pixel oracle');
 assert(b.trace.draws<=a.trace.draws,message+' draw calls regressed');
}
let chunks=0;
for(const quirks of [false,true])for(const clip of [false,true]){
 const a=create(true,quirks,clip),b=create(false,quirks,clip);
 // All 256 source bytes, eight lower-byte patterns, and both lower-byte
 // boundary flags. Rotate through interior and wrapped byte neighborhoods.
 for(let source=0;source<256;source++)for(const below of [0,1,85,127,128,170,254,255])for(let flags=0;flags<4;flags++){
  const left=[0,8,56][(source+below+flags)%3],index=left/8;
  const bytes=new Uint8Array(256);bytes[index]=source;
  bytes[8+(index+7)%8]=254|(flags&1);bytes[8+index]=below;bytes[8+(index+1)%8]=127|((flags&2)?128:0);
  const fn=(x,y)=>!!(bytes[y*8+(x>>3)]&(128>>(x&7)));
  const fields={column:left,row:0,floor:32,center:(source+flags)%64,remaining:8,changed:0,mode:1};
  reset(a,fn,fields);reset(b,fn,fields);
  for(let n=0;n<8;n++)a.call('collapse-step');b.call('collapse-step');
  equal(a,b,`byte ${source}/${below}/${flags} q=${quirks} clip=${clip}`);++chunks;
 }
 // Partial leading/trailing bytes, the bottom source row and cone apexes.
 for(const row of [0,30])for(const offset of [1,3,7])for(const count of [1,8-offset])for(const left of [0,8,56])for(const source of [0,1,85,128,170,255]){
  const start=left+offset,n=Math.min(count,8-offset),bytes=new Uint8Array(256);
  bytes[row*8+left/8]=source;for(let j=0;j<8;j++)bytes[(row+1)*8+j]=(j*73+source)&255;
  const fn=(x,y)=>!!(bytes[y*8+(x>>3)]&(128>>(x&7)));
  const fields={column:start,row,floor:row?32:2,center:(start+count)%64,remaining:count,changed:0,mode:1};
  reset(a,fn,fields);reset(b,fn,fields);for(let j=0;j<n;j++)a.call('collapse-step');b.call('collapse-step');
  equal(a,b,`partial ${row}/${start}/${count}/${source} q=${quirks} clip=${clip}`);++chunks;
 }
 console.log('Chunk differential passed', {quirks,clip,chunks});
}
function settled(m){
 const floor=m.get('floor'),center=m.get('center');const dist=x=>Math.min((x-center+64)%64,(center-x+64)%64);
 for(let y=0;y<Math.min(floor,31);y++)for(let x=0;x<64;x++)if(m.bit(x,y)&&dist(x)<=floor-y)
  for(const d of [-1,0,1]){const nx=(x+d+64)%64;if(dist(nx)<=floor-y-1)assert(m.bit(nx,y+1),'unsettled grain');}
}
function complete(m){
 let iterations=0;const before=m.stats().instructions;
 while(m.get('mode')){m.step();m.runTo('iteration');assert(++iterations<100000,'collapse failed to terminate');
  if(iterations%31===0)assert.deepStrictEqual(Buffer.from(m.e.p[0]),Buffer.from(pixels(m)),'chunk display/map mismatch');}
 return {instructions:m.stats().instructions-before,draws:m.trace.draws,iterations};
}
const scenes=[
 {name:'large random cone',floor:31,center:32,fn:(x,y)=>((x*37+y*91+(x^y)*13)&255)<160},
 {name:'room cave-in',floor:19,center:32,fn:(x,y)=>y>=10&&!(x>=30&&x<=34&&y>=14&&y<=17)},
 {name:'broad cavity',floor:25,center:32,fn:(x,y)=>y>=10&&!(x>=10&&x<=54&&y>=14&&y<=20)},
 {name:'full-top sparse fallback',sparse:true,fn:(x,y)=>!(x===10&&y>10)},
];
let seed=72;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed>>>24;};
for(let j=0;j<32;j++){
 const threshold=[32,96,160,224][j%4];
 const cells=Uint8Array.from({length:2048},()=>rand()<threshold);
 scenes.push({name:'seeded '+j,floor:j+1,center:[0,7,8,31,32,55,56,63][j%8],fn:(x,y)=>!!cells[y*64+x]});
}
const results=[];
for(const quirks of [false,true])for(const scene of scenes){
 const a=create(true,quirks,quirks),b=create(false,quirks,quirks);
 for(const m of [a,b]){
  reset(m,scene.fn,{changed:0,mode:scene.sparse?2:0,'sparse-column':0,'best-score':0,'best-column':0});m.trace.captureRows=true;
  if(!scene.sparse){m.set('center',scene.center);m.set('floor',scene.floor);m.call('start-collapse');}
 }
 const total=a.soil(),before=complete(a),after=complete(b);
 equal(a,b,scene.name);assert.deepStrictEqual(b.trace.rows,a.trace.rows,scene.name+' complete row/sweep history');
 assert.equal(b.soil(),total,scene.name+' soil conservation');assert.deepStrictEqual(b.ants(),a.ants());settled(b);
 if(!quirks&&scenes.indexOf(scene)<4)results.push({name:scene.name,before,after,instructionReductionPercent:+((1-after.instructions/before.instructions)*100).toFixed(2),drawReductionPercent:before.draws?+((1-after.draws/before.draws)*100).toFixed(2):0});
 if(scene.name==='room cave-in'){
  assert(b.bit(b.ants()[0][0],b.ants()[0][1]),'fixture must bury the worker');
  let escaped=false;
  for(let n=0;n<1024;n++){
   b.step();b.runTo('iteration');const [x,y,state]=b.ants()[0];
   if(!b.bit(x,y)&&!b.bit((x-dx[state&7]+64)%64,y-dy[state&7])){escaped=true;break;}
  }
  assert(escaped,'worker cannot excavate its body after the cave-in');assert.equal(b.soil(),total);
 }
}
const report={baselineCommit:'6cfdd78',target:'chip8',chunkCases:chunks,completeCollapses:scenes.length*2,rom:JSON.parse(fs.readFileSync('build/chip8.json')).rom,results};
fs.writeFileSync('build/collapse-performance.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
