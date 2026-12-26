'use strict';
const assert=require('assert'),{machine}=require('./runner'),{checkTerrain,checkDisplay}=require('./mega-display');
const m=machine('megachip',731,false,{fastTimers:true}),{e,cfg}=m;
m.runTo('splash-visible');const splash=[...e.mega.front],shown=m.stats().emulatedSeconds;assert.equal(e.mega.presents,1);
m.runTo('startup-ready');assert.deepStrictEqual([...e.mega.front],splash,'preparation changed splash');const ready=m.stats().emulatedSeconds;
m.runTo('simulation-start');assert(m.stats().emulatedSeconds-shown>=5);if(ready-shown>=5.1)assert(m.stats().emulatedSeconds-ready<.01,'extra wait after preparation');m.runTo('iteration');checkDisplay(m);assert.equal(e.mega.palette[1],0x87ceebff);assert.equal(e.mega.palette[2],0x3b2416ff,'tunnels must be dark brown');assert.equal(e.mega.palette[4],0xe53935ff);assert((e.mega.palette[16]>>>24)>(e.mega.palette[51]>>>24),'soil must darken with depth');
const oldPc=e.pc;for(let target=0;target<255;target++){e.v[10]=64;e.v[11]=48;e.v[13]=target;e.pc=cfg.labels['target-delta'];m.runTo('target-delta-end');assert.equal(e.v[7],(Math.min(95,Math.max(0,m.get('ground-level')-2)+(target&15)*6)-48)&255,'Mega target depth scaling');}e.pc=oldPc;
for(const[x,y]of [[0,0],[7,15],[8,16],[127,95],[127,79],[0,80]])for(let j=0;j<2;j++){e.v[8]=x;e.v[9]=y;m.call('flip');checkTerrain(m);m.call('mega-present');checkDisplay(m);}
assert.equal(m.get('muted'),0);let expectedEvents=e.mega.pcmEvents.length;
for(const[name,reloads]of [['mega-spawn',[0xc0,0xc8,0xd0]],['mega-despawn',[0xd8,0xd0,0xc8]]]){
 m.call(name);assert.equal(e.mega.pcmEvents.length,++expectedEvents);const pcm=e.mega.pcm;assert.equal(pcm.rate,16000);assert.equal(pcm.length,2700);assert.equal(pcm.loop,false);
 for(let n=0;n<3;n++){let falls=0;for(let j=36;j<864;j++)if(pcm.data[n*900+j]<128&&pcm.data[n*900+j-1]>=128)falls++;const measured=falls*16000/828,reference=146539.3/(256-reloads[n]);assert(Math.abs(measured-reference)<reference*.03,'VMU pitch mismatch');}
}
m.set('sound-left',3);m.set('sound-delay',3);e.dt=0;m.call('mega-sound-clock');assert.equal(e.mega.pcm,null);
e.keys.v=1;m.call('controls');assert.equal(m.get('muted'),1);assert.equal(e.mega.pcm,null);m.call('controls');assert.equal(m.get('muted'),1);m.call('mega-spawn');assert.equal(e.mega.pcmEvents.length,expectedEvents);e.keys={};m.call('controls');e.keys.v=1;m.call('controls');e.keys={};m.call('controls');assert.equal(m.get('muted'),0);
function ant(j,x,y,state=0){const p=cfg.labels.ants+j*4;[x,y,state,255].forEach((v,k)=>e.m[p+k]=v);}
// Actual room hatching and retirement must request their respective cues.
m.set('population',4);ant(0,20,40);m.terrain((x,y)=>!(x>=19&&x<=21&&y>=39&&y<=41));m.set('mode',0);let grew=false;
for(let n=0;n<100;n++){m.call('habitat');if(m.get('population')===8){grew=true;break;}}assert(grew);assert.equal(e.mega.pcmEvents.length,++expectedEvents);
ant(0,20,40,192);ant(1,40,40);let died=false;
for(let n=0;n<5000;n++){e.v[14]=0;m.call('unpack');m.call('worker');m.call('pack');if(m.get('population')===4){died=true;break;}ant(0,20,40,192);m.set('mode',0);}assert(died);assert.equal(e.mega.pcmEvents.length,++expectedEvents);
e.pc=cfg.labels['reset-farm'];m.runTo('iteration');checkDisplay(m);assert.equal(m.get('muted'),0);
// Every sprite orientation/frame and screen boundary remains clipped safely.
for(let phase=0;phase<2;phase++)for(let direction=0;direction<8;direction++)for(const[x,y]of [[0,0],[127,0],[0,95],[127,95]]){ant(0,x,y,direction);m.set('tick',phase);m.call('mega-present');checkDisplay(m);}
console.log('Mega splash/preparation, RGB terrain, page seams, 64 sprite boundary cases, VMU PCM pitches, real birth/retirement cues and mute/reset passed',m.stats());
