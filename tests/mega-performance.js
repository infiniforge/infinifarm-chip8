'use strict';
const fs=require('fs'),assert=require('assert'),{machine}=require('./runner');
const m=machine('megachip',731,false,{fastTimers:true}),{e,cfg}=m;m.runTo('iteration');const results=[];
function record(name,run){const start=m.stats().instructions;run();results.push({name,instructions:m.stats().instructions-start});}
record('4096 logical terrain reads',()=>{for(let j=0;j<4096;j++){e.v[8]=j*17%128;e.v[9]=j*13%96;m.call('read');}});
record('1024 paired terrain flips with dirty color writes',()=>{for(let j=0;j<512;j++){e.v[8]=j*17%128;e.v[9]=j*13%96;m.call('flip');m.call('flip');}});
const soil=m.soil();record('10000 scheduler iterations',()=>{for(let j=0;j<10000;j++){m.step();m.runTo('iteration');}});assert.equal(m.soil(),soil);
const result={target:'megachip',rom:cfg.rom,logical:[128,96],display:[256,192],ips:500000,timerHz:50,idleTimerPollsSkipped:true,results,...m.stats()};fs.writeFileSync('build/mega-performance.json',JSON.stringify(result,null,2)+'\n');console.log(result);
