'use strict';
const fs=require('fs'), vm=require('vm'), assert=require('assert'), path=require('path');
const root=path.resolve(__dirname,'..');
function machine(target='chip8',seed=731,quirks=false){
 let rng=seed>>>0;
 const math=Object.create(Math);math.random=()=>{rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return (rng>>>0)/4294967296;};
 const ctx={console,Math:math,Uint8Array,localStorage:{getItem:()=>null},haltBreakpoint:x=>{throw Error(x);}};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(root,'vendor/octo/emulator.js'),'utf8'),ctx);
 const e=new ctx.Emulator(), cfg=JSON.parse(fs.readFileSync(path.join(root,'build',target+'.json')));
 e.enableXO=target==='xo';e.maxSize=target==='xo'?65024:3584;
 // Octo non-XO init allocates low-res pixels; hires instruction resizes them.
 e.shiftQuirks=quirks;e.loadStoreQuirks=quirks;e.logicQuirks=quirks;
 e.init({rom:[...fs.readFileSync(path.join(root,{chip8:'infinifarm.ch8',schip:'infinifarm.schip.ch8',xo:'infinifarm.xo.ch8'}[target]))]});
 let instructions=0,maxStack=0,reads=0,writes=0;
 const step=()=>{
  const p=e.pc,op=e.m[p]<<8|e.m[p+1];
  assert(p>=0x200&&p<cfg.labels.point,`PC out of executable: ${p.toString(16)}`);
  const n=op&0xf, x=(op>>8)&15;
  if((op&0xf0ff)===0xf055){
   assert(e.i>=cfg.labels.globals&&e.i+x<cfg.end,`write outside mutable memory ${e.i.toString(16)}`);writes+=x+1;
  }
  if((op&0xf0ff)===0xf065 || (op&0xf000)===0xd000 || op===0xf002){
   const length=op===0xf002?16:(op&0xf000)===0xd000?(n||32)*(e.plane===3?2:1):x+1;
   assert(e.i>=0&&e.i+length<=e.m.length,`read out of RAM ${e.i}`);reads+=length;
  }
  if(target==='chip8') assert(![0x00ff,0x00fe,0xf002].includes(op)&& (op&0xf0ff)!==0xf001&&(op&0xf0ff)!==0xf03a&& !((op&0xf000)===0xd000&&n===0),`extension ${op.toString(16)}`);
  e.opcode();++instructions;maxStack=Math.max(maxStack,e.r.length);assert(maxStack<=16);
  if(instructions%1000===0){if(e.dt>0)--e.dt;if(e.st>0)--e.st;}
 };
 const call=(name,limit=200000)=>{
  const pc=e.pc,stack=[...e.r];e.r.push(0xfffe);e.pc=cfg.labels[name];
  let i=0;while(e.pc!==0xfffe){step();assert(++i<limit,`timeout in ${name}`);}
  e.pc=pc;assert.deepStrictEqual([...e.r],stack);return i;
 };
 const runTo=(label,limit=500000)=>{let n=0;while(e.pc!==cfg.labels[label]){step();assert(++n<limit,`timeout before ${label} pc=${e.pc.toString(16)}`);}return n;};
 const get=name=>e.m[cfg.labels[name]], set=(name,value)=>e.m[cfg.labels[name]]=value;
 const bit=(x,y)=>!!(e.m[cfg.labels.terrain+y*cfg.WIDTH/8+(x>>3)]&(128>>(x&7)));
 const soil=()=>{let n=0;for(let y=0;y<cfg.HEIGHT;++y)for(let x=0;x<cfg.WIDTH;++x)n+=bit(x,y);return n;};
 const terrain=(fn)=>{for(let y=0;y<cfg.HEIGHT;++y)for(let b=0;b<cfg.WIDTH/8;++b){let v=0;for(let k=0;k<8;++k)if(fn(b*8+k,y))v|=128>>k;e.m[cfg.labels.terrain+y*cfg.WIDTH/8+b]=v;}};
 const ants=()=>{let a=[];for(let j=0;j<get('population');j+=4){const p=cfg.labels.ants+j;a.push([...e.m.slice(p,p+4)]);}return a;};
 return {e,cfg,step,call,runTo,get,set,bit,soil,terrain,ants,stats:()=>({instructions,maxStack,reads,writes})};
}
module.exports={machine};
if(require.main===module){
 const target=process.argv[2]||'chip8',m=machine(target),{e,cfg}=m;
 m.runTo('iteration');
 console.log(target,'boot soil',m.soil(),'ants',m.ants());
 let expected=m.soil(), cycles=0, min=100,max=0,slides=0,lastMode=0;
 const start=Date.now();
 while(cycles<2000){
  m.step();m.runTo('iteration');
  const ants=m.ants();
  assert(ants.length>=1&&ants.length<=cfg.MAXANTS);
  for(const a of ants)assert(a[0]<cfg.WIDTH&&a[1]<cfg.HEIGHT,`bounds ${a}`);
  if(m.get('mode')&&!lastMode)++slides;lastMode=m.get('mode');
  if(e.pc===cfg.labels.iteration && m.get('cursor')===0 && m.get('mode')===0){
   ++cycles; min=Math.min(min,ants.length);max=Math.max(max,ants.length);
   if(cycles%100===0){assert.equal(m.soil(),expected,'soil conservation');console.log(target,'cycles',cycles,'population',ants.length,'slides',slides);}
  }
 }
 console.log({target,cycles,min,max,slides,seconds:(Date.now()-start)/1000,...m.stats()});
}
