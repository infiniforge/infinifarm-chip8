'use strict';
const fs=require('fs'),assert=require('assert'),{machine}=require('./runner'),{checkDisplay}=require('./mega-display');
const results=[];
for(const ips of [250000,500000])for(const quirks of [false,true]){
 const m=machine('megachip',731,quirks,{ips}),{e}=m;m.runTo('splash-visible');const visible=m.stats().emulatedSeconds,splash=[...e.mega.front];m.runTo('startup-ready');const prepared=m.stats().emulatedSeconds;assert.deepStrictEqual([...e.mega.front],splash);m.runTo('simulation-start');const start=m.stats().emulatedSeconds;assert(start-visible>=5);if(prepared-visible>5.1)assert(start-prepared<.01);m.runTo('iteration');checkDisplay(m);results.push({ips,quirks,preparationSeconds:prepared-visible,firstFarmSeconds:m.stats().emulatedSeconds,frames:e.mega.presents});
}
fs.writeFileSync('build/mega-startup.json',JSON.stringify(results,null,2)+'\n');console.log(results);
