'use strict';
const assert=require('assert'),{machine}=require('./runner'),{checkTerrain,checkDisplay}=require('./mega-display');
const m=machine('megachip',916,false,{fastTimers:true}),{e,cfg}=m;m.runTo('iteration');m.set('population',252);
for(let j=0;j<63;j++){const p=cfg.labels.ants+j*4;[4+8*(j%15),38+12*Math.floor(j/15),0,255].forEach((v,k)=>e.m[p+k]=v);}
m.call('mega-present');checkDisplay(m);const soil=m.soil(),visited=new Set();
for(let n=0;n<10000;n++){if(m.get('mode')===0)visited.add(m.get('cursor')/4);m.step();m.runTo('iteration');assert(m.get('population')>=4&&m.get('population')<=252);if(n%500===0){assert.equal(m.soil(),soil);checkTerrain(m);}}
assert.equal(visited.size,63,'some packed record offsets never scheduled');m.call('mega-present');checkDisplay(m);console.log('Mega 63-record capacity, scheduling, soil, framebuffer and native sprite bounds passed',m.stats());
