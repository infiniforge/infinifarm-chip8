'use strict';
const fs=require('fs'), vm=require('vm'), assert=require('assert'), path=require('path');
const root=path.resolve(__dirname,'..');
function machine(target='chip8',seed=731,quirks=false,options={}){
 let rng=seed>>>0;
 const math=Object.create(Math);math.random=()=>{rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return (rng>>>0)/4294967296;};
 const ctx={console,Math:math,Uint8Array,localStorage:{getItem:()=>null},haltBreakpoint:x=>{throw Error(x);}};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(root,'vendor/octo/emulator.js'),'utf8'),ctx);
 const artifacts=process.env.FARM_ARTIFACT_DIR;
 const e=new ctx.Emulator(), cfg=JSON.parse(fs.readFileSync(artifacts?path.join(artifacts,target+'.json'):path.join(root,'build',target+'.json')));
 e.enableXO=['xo','megachip'].includes(target);e.maxSize=['xo','megachip'].includes(target)?65024:3584;
 // Octo non-XO init allocates low-res pixels; hires instruction resizes them.
 e.shiftQuirks=quirks;e.loadStoreQuirks=quirks;e.logicQuirks=quirks;
 e.init({rom:[...fs.readFileSync(path.join(artifacts||root,{chip8:'infinifarm.ch8',schip:'infinifarm.schip.ch8',xo:'infinifarm.xo.ch8',megachip:'infinifarm.megachip.ch8'}[target]))]});
 if(target==='megachip')require('../tools/mega-emulator').installMega(e);
 const baseOpcode=op=>{
  const h=op>>12,n=op&15,lo=op&255;
  if(op===0x00e0||op===0x00ee)return true;
  if([1,2,3,4,6,7,10,11,12].includes(h))return true;
  if(h===5||h===9)return n===0;
  if(h===8)return [0,1,2,3,4,5,6,7,14].includes(n);
  if(h===13)return n!==0;
  if(h===14)return [0x9e,0xa1].includes(lo);
  return h===15&&[0x07,0x0a,0x15,0x18,0x1e,0x29,0x33,0x55,0x65].includes(lo);
 };
 const coldRanges=['cold-clock','cold-splash'].filter(n=>cfg.labels[n]!==undefined).map(n=>[cfg.labels[n],cfg.labels[n+'-end']]);
 const ranges=[[0x200,0x202],[Math.max(0x202,cfg.labels.main),(cfg.labels['code-end']||cfg.labels.point)],...coldRanges.filter(([start])=>start>=cfg.labels.point)];
 if(target==='chip8'||target==='schip'||target==='xo'||target==='megachip')for(const [start,end]of ranges)for(let p=start;p<end;p+=2){
  const op=e.m[p]<<8|e.m[p+1];
  if((target==='xo'&&op===0xf000)||(target==='megachip'&&(op&0xff00)===0x0100)){p+=2;continue;}
  assert((target==='megachip'&&(op===0x0011||(op&0xff00)===0x0200||(op&0xff00)===0x0300||(op&0xff00)===0x0400||op===0x0601||op===0x0700))||baseOpcode(op)||(target!=='chip8'&&(op===0x00ff||(op&0xf000)===0xd000))||(target==='xo'&&((op&0xfcff)===0xf001||op===0xf002||(op&0xf0ff)===0xf03a||(op&0xf00f)===0x5002||(op&0xf00f)===0x5003)),`incompatible opcode ${op.toString(16)} at ${p.toString(16)}`);
 }
 let instructions=0,maxStack=0,reads=0,writes=0,clockUnits=0,timerTicks=0,booted=false,fastForwardedTicks=0;
 const ips=options.ips||(target==='megachip'?500000:60000),timerHz=target==='megachip'?50:60;
 const advanceClock=units=>{
  clockUnits+=units;
  while(timerTicks<Math.floor(clockUnits/ips)){++timerTicks;if(e.dt>0)--e.dt;if(e.st>0)--e.st;}
 };
 const step=()=>{
  const p=e.pc,op=e.m[p]<<8|e.m[p+1];
  if(options.fastTimers&&p===cfg.labels['cycle-wait']&&e.dt>0){const ticks=e.dt;advanceClock((timerTicks+ticks)*ips-clockUnits);fastForwardedTicks+=ticks;}
  if(p===cfg.labels.iteration)booted=true;
  assert(!booted||!coldRanges.some(([a,b])=>p>=a&&p<b),'startup code reentered after boot');
  const normal=p===0x200||(p>=cfg.labels.main&&p<(cfg.labels['code-end']||cfg.labels.point));
  assert(normal||!booted&&coldRanges.some(([a,b])=>p>=a&&p<b),`PC out of executable: ${p.toString(16)}`);
  const n=op&0xf, x=(op>>8)&15;
  if((op&0xf0ff)===0xf055){
   assert((['xo','megachip'].includes(target)?((e.i>=cfg.labels.globals&&e.i+x<cfg.labels['xo-state-end'])||(e.i>=cfg.labels.ants&&e.i+x<cfg.labels['ants-end'])||(e.i>=cfg.labels.terrain&&e.i+x<cfg.labels['terrain-end'])||(target==='xo'&&e.i>=cfg.labels['ant-mask']&&e.i+x<cfg.end)||(target==='megachip'&&e.i>=cfg.labels['mega-frame']&&e.i+x<cfg.end)):(e.i>=cfg.labels.globals&&e.i+x<cfg.end)),`write outside mutable memory ${e.i.toString(16)}`);writes+=x+1;
  }
  if((op&0xf0ff)===0xf065 || (op&0xf000)===0xd000 || op===0xf002){
   const length=target==='megachip'&&(op&0xf000)===0xd000?e.mega.width*e.mega.height:op===0xf002?16:(op&0xf000)===0xd000?(n||32)*(e.plane===3?2:1):x+1;
   assert(e.i>=0&&e.i+length<=e.m.length,`read out of RAM ${e.i}`);reads+=length;
  }
  if(target==='xo'&&(op&0xf00f)===0x5002){const count=Math.abs(x-((op>>4)&15))+1;assert(e.i>=cfg.labels['ant-mask']&&e.i+count<=(cfg.labels['delta-plane1']||cfg.end),'range write outside ant mask');writes+=count;}
  e.opcode();++instructions;maxStack=Math.max(maxStack,e.r.length);assert(maxStack<=16);
  advanceClock(timerHz);
  if(target==='megachip'&&op===0x00e0&&e.mega.enabled)advanceClock((ips-clockUnits%ips)%ips);
  if(options.drawWait&&(op&0xf000)===0xd000)advanceClock((ips-clockUnits%ips)%ips);
 };
 const call=(name,limit=200000)=>{
  const pc=e.pc,stack=[...e.r];e.r.push(0xfffe);e.pc=cfg.labels[name];
  let i=0;while(e.pc!==0xfffe){step();assert(++i<limit,`timeout in ${name}`);}
  e.pc=pc;assert.deepStrictEqual([...e.r],stack);return i;
 };
 const runTo=(label,limit=target==='megachip'?4000000:500000)=>{let n=0;while(e.pc!==cfg.labels[label]){step();assert(++n<limit,`timeout before ${label} pc=${e.pc.toString(16)}`);}if(label==='iteration')booted=true;return n;};
 const get=name=>e.m[cfg.labels[name]], set=(name,value)=>e.m[cfg.labels[name]]=value;
 const bit=(x,y)=>!!(e.m[cfg.labels.terrain+y*cfg.WIDTH/8+(x>>3)]&(128>>(x&7)));
 const soil=()=>{let n=0;for(let y=0;y<cfg.HEIGHT;++y)for(let x=0;x<cfg.WIDTH;++x)n+=bit(x,y);return n;};
 const terrain=(fn)=>{for(let y=0;y<cfg.HEIGHT;++y)for(let b=0;b<cfg.WIDTH/8;++b){let v=0;for(let k=0;k<8;++k)if(fn(b*8+k,y))v|=128>>k;e.m[cfg.labels.terrain+y*cfg.WIDTH/8+b]=v;}};
 const ants=()=>{let a=[];for(let j=0;j<get('population');j+=4){const p=cfg.labels.ants+j;a.push([...e.m.slice(p,p+4)]);}return a;};
 return {e,cfg,step,call,runTo,get,set,bit,soil,terrain,ants,stats:()=>({instructions,maxStack,reads,writes,fastForwardedTicks,emulatedSeconds:clockUnits/(timerHz*ips),timerTicks})};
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
