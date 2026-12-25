'use strict';
const fs=require('fs'),assert=require('assert'),{machine}=require('./runner');
const target=process.argv[2]||'chip8',label=process.argv[3]||'current',m=machine(target),{e,cfg}=m;
let draws=0,spriteBytes=0,idle=0,opcodes={},routineCalls={};
let pace=-1;for(let p=cfg.labels.iteration;p<cfg.labels.controls;p+=2)if((e.m[p]<<8|e.m[p+1])===0xf007)pace=p;
const opcode=e.opcode;
e.opcode=function(){if(e.pc>=pace&&e.pc<pace+6)++idle;const op=e.m[e.pc]<<8|e.m[e.pc+1];if((op&0xf000)===0xd000){++draws;spriteBytes+=op&15;}if((op&0xf000)===0x2000){const p=op&0xfff;routineCalls[p]=(routineCalls[p]||0)+1;}opcodes[op]=(opcodes[op]||0)+1;opcode.call(e);};
m.runTo('iteration');
function record(name,run){const before=m.stats().instructions,d0=draws,s0=spriteBytes,idle0=idle;run();return {name,instructions:m.stats().instructions-before,activeInstructions:m.stats().instructions-before-(idle-idle0),draws:draws-d0,spriteBytes:spriteBytes-s0};}
const results=[];
// Fixed work, independent of timer delays or colony population.
results.push(record('4096 terrain reads',()=>{for(let j=0;j<4096;j++){e.v[8]=(j*17)%cfg.WIDTH;e.v[9]=(j*13)%cfg.HEIGHT;m.call('read');}}));
results.push(record('2048 terrain flips',()=>{for(let j=0;j<2048;j++){e.v[8]=(j*17)%cfg.WIDTH;e.v[9]=(j*13)%cfg.HEIGHT;m.call('flip');}}));
// 5,000 complete colony cycles; no time-loop instructions in the metric.
const initialSoil=m.soil();let cycles=0,iterations=0,lastTick=m.get('tick');
const before=m.stats().instructions,drawBefore=draws,idleBefore=idle;
while(cycles<5000){m.step();m.runTo('iteration');++iterations;assert(iterations<1000000);if(m.get('tick')!==lastTick){lastTick=m.get('tick');++cycles;}}
assert.equal(m.soil(),initialSoil);
results.push({name:'5000 colony cycles',instructions:m.stats().instructions-before,activeInstructions:m.stats().instructions-before-(idle-idleBefore),draws:draws-drawBefore,iterations,soil:m.soil(),population:m.get('population')/4});
const colonyState={tick:m.get('tick'),population:m.get('population'),ants:m.ants(),terrain:Buffer.from(e.m.slice(cfg.labels.terrain,cfg.labels.terrain+cfg.WIDTH*cfg.HEIGHT/8)).toString('hex')};
results.push(record('large fixed collapse',()=>{
 m.terrain((x,y)=>((x*37+y*91+(x^y)*13)&255)<160);
 if(cfg.filter==='smooth')e.m.set(e.m.slice(cfg.labels.terrain,cfg.labels['terrain-end']),cfg.labels['render-map']);
 const total=m.soil();m.set('center',cfg.WIDTH/2);m.set('floor',cfg.HEIGHT-1);m.set('changed',0);m.call('start-collapse');
 let n=0;while(m.get('mode')){m.step();m.runTo('iteration');assert(++n<1000000,'collapse timeout');}
 assert.equal(m.soil(),total);
}));
const ranges=Object.entries(cfg.labels).filter(([name,p])=>p<cfg.labels.point).sort((a,b)=>a[1]-b[1]);
const hot=ranges.map(([name,p],i)=>({name,instructions:Object.entries(e.profile_data).reduce((n,[pc,c])=>n+(+pc>=p&&+pc<(ranges[i+1]?.[1]||cfg.labels.point)?c:0),0)})).sort((a,b)=>b.instructions-a.instructions).slice(0,12);
const calls=Object.entries(routineCalls).map(([p,c])=>({name:ranges.find(x=>x[1]===+p)?.[0]||p,calls:c})).sort((a,b)=>b.calls-a.calls).slice(0,12);
const state={tick:m.get('tick'),population:m.get('population'),ants:m.ants(),terrain:Buffer.from(e.m.slice(cfg.labels.terrain,cfg.labels.terrain+cfg.WIDTH*cfg.HEIGHT/8)).toString('hex')};
const out={target,label,rom:cfg.rom,results,hot,calls,colonyState,state};
fs.writeFileSync(`build/${target}-profile-${label}.json`,JSON.stringify(out,null,2));
console.log(JSON.stringify(out,null,2));
