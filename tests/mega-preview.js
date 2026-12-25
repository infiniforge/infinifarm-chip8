'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('assert'),{checkDisplay}=require('./mega-display');
const html=fs.readFileSync('build/infinifarm.megachip.html','utf8'),scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(x=>x[1]);assert.equal(scripts.length,3);assert(html.includes('Permission is hereby granted'));
const elements={},listeners={},sources=[];let now=0,frame,machine,lastImage;
const canvas={width:256,height:192,getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:image=>lastImage=image.data})};
const document={hidden:false,querySelector:key=>key==='canvas'?canvas:elements[key]||(elements[key]={textContent:''}),addEventListener:(key,fn)=>listeners['document:'+key]=fn};
class AudioContext{constructor(){this.destination={};}resume(){return Promise.resolve();}createBuffer(n,length,rate){const data=new Float32Array(length);return {rate,getChannelData:()=>data};}createBufferSource(){const source={connect(){},start(){},stop(){this.stopped=true;}};sources.push(source);return source;}createGain(){return {gain:{},connect(){}};}}
const context={console,Uint8Array,Uint32Array,Uint8ClampedArray,Float32Array,document,AudioContext,localStorage:{getItem:()=>null},requestAnimationFrame:fn=>frame=fn,addEventListener:(key,fn)=>listeners[key]=fn};context.window=context;vm.createContext(context);vm.runInContext(scripts[0],context);vm.runInContext(scripts[1],context);const Original=context.Emulator;context.Emulator=function(){machine=new Original();return machine;};vm.runInContext(scripts[2],context);
const cfg=require('../build/megachip.json'),rom=fs.readFileSync('infinifarm.megachip.ch8');assert.deepStrictEqual([...machine.m.slice(512,512+rom.length)],[...rom]);
function frames(n){for(let j=0;j<n;j++){now+=20;frame(now);}}
function call(label){const pc=machine.pc;machine.r.push(65534);machine.pc=cfg.labels[label];let n=0;while(machine.pc!==65534){machine.opcode();assert(++n<200000);}machine.pc=pc;}
frames(330);assert.equal(elements['#status'].textContent,'');assert(machine.mega.presents>2);
elements['#pause'].onclick();frames(10);assert.equal(machine.m[cfg.labels.paused],1);
call('mega-present');const get=n=>machine.m[cfg.labels[n]],m={cfg,e:machine,get,bit:(x,y)=>!!(machine.m[cfg.labels.terrain+y*cfg.ROW_BYTES+(x>>3)]&(128>>(x&7))),ants:()=>Array.from({length:get('population')/4},(_,j)=>[...machine.m.slice(cfg.labels.ants+j*4,cfg.labels.ants+j*4+4)])};checkDisplay(m);frames(1);
for(let p=0;p<49152;p++){const c=machine.mega.palette[machine.mega.front[p]];assert.deepStrictEqual([...lastImage.slice(p*4,p*4+4)],[c>>>24,(c>>>16)&255,(c>>>8)&255,255]);}
elements['#sound'].onclick();call('mega-spawn');assert.equal(sources.at(-1).buffer.rate,16000);assert.equal(sources.at(-1).buffer.getChannelData(0).length,4752);assert.equal(sources.at(-1).loop,false);
listeners.keydown({key:'F',preventDefault(){}});frames(10);listeners.keyup({key:'F',preventDefault(){}});frames(10);assert.equal(get('muted'),1);assert(sources.at(-1).stopped);
elements['#reset'].onclick();frames(330);assert.equal(get('muted'),1);assert.equal(get('paused'),0);assert.equal(elements['#status'].textContent,'');
console.log('Mega local preview: actual ROM, RGB canvas, pause/reset, PCM audio buffer, one-shot and mute wiring passed (DOM harness; device viewing/listening still required).');
