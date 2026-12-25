'use strict';
const fs=require('fs'),assert=require('assert'),{machine}=require('./runner');
const target=process.argv[2]||'xo',m=machine(target,731),{cfg,e}=m;m.runTo('iteration');
const results=[];
for(const type of ['room','large']){
 m.terrain((x,y)=>type==='room'?!(x>=29&&x<33&&y>=15&&y<19):((x*37+y*91+(x^y)*13)&255)<160);
 if(cfg.filter==='smooth')e.m.set(e.m.slice(cfg.labels.terrain,cfg.labels['terrain-end']),cfg.labels['render-map']);
 m.set('center',32);m.set('floor',type==='room'?18:31);m.set('changed',0);
 const soil=m.soil(),before=m.stats().instructions;let steps=0;m.call('start-collapse');
 while(m.get('mode')){m.step();m.runTo('iteration');assert(++steps<100000);}
 assert.equal(m.soil(),soil);results.push({type,instructions:m.stats().instructions-before,secondsAt50000:(m.stats().instructions-before)/50000,steps});
}
const result={target,filter:cfg.filter,logical:[cfg.WIDTH,cfg.HEIGHT],display:[cfg.DISPLAY_WIDTH,cfg.DISPLAY_HEIGHT],rom:cfg.rom,results};
fs.writeFileSync(`build/${target}-${cfg.filter}-scaling.json`,JSON.stringify(result,null,2)+'\n');console.log(result);
