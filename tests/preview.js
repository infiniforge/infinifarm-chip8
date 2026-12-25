'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync('build/infinifarm.xo.html','utf8'),scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(x=>x[1]);
assert.equal(scripts.length,2);assert(!html.includes('@rom@'));assert(html.includes('Permission is hereby granted'));
const elements={},listeners={},timeouts=[],sources=[];let now=0,frame,machine,lastImage;
const canvas={width:128,height:64,getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:image=>lastImage=image.data})};
const document={hidden:false,querySelector:key=>key==='canvas'?canvas:elements[key]||(elements[key]={textContent:''}),addEventListener:(key,fn)=>listeners['document:'+key]=fn};
class AudioContext{
 constructor(){this.sampleRate=48000;this.currentTime=0;this.destination={};}
 resume(){return Promise.resolve();}
 createGain(){return {gain:{value:0,setTargetAtTime(v){this.value=v;}},connect(){}};}
 createBiquadFilter(){return {frequency:{},connect(){}};}
 createBuffer(n,count){const data=new Float32Array(count);return {getChannelData:()=>data};}
 createBufferSource(){const source={playbackRate:{},connect(){},start(){},stop(){}};sources.push(source);return source;}
}
const context={console,Uint8Array,Uint8ClampedArray,Float32Array,document,AudioContext,localStorage:{getItem:()=>null},requestAnimationFrame:fn=>frame=fn,setTimeout:(fn,delay)=>timeouts.push([now+delay,fn]),addEventListener:(key,fn)=>listeners[key]=fn};
context.window=context;vm.createContext(context);vm.runInContext(scripts[0],context);
const Original=context.Emulator;context.Emulator=function(){machine=new Original();return machine;};vm.runInContext(scripts[1],context);
const rom=fs.readFileSync('infinifarm.xo.ch8');assert.deepStrictEqual([...machine.m.slice(512,512+rom.length)],[...rom]);
function frames(n){for(let j=0;j<n;j++){now+=1000/60;for(let k=timeouts.length-1;k>=0;k--)if(timeouts[k][0]<=now)timeouts.splice(k,1)[0][1]();frame(now);}}
frames(370);assert.equal(elements['#status'].textContent,'');assert.equal(canvas.width,128);
const cfg=require('../build/xo.json'),{checkDisplay}=require('./xo-display');
const adapted={e:machine,cfg,bit:(x,y)=>!!(machine.m[cfg.labels.terrain+y*cfg.ROW_BYTES+(x>>3)]&(128>>(x&7))),ants:()=>{const a=[];for(let j=0;j<machine.m[cfg.labels.population];j+=4)a.push([...machine.m.slice(cfg.labels.ants+j,cfg.labels.ants+j+4)]);return a;}};
// Reach a scheduler boundary: frame callbacks can stop between overlay and pack.
let steps=0;while(machine.pc!==cfg.labels.iteration){machine.opcode();if(++steps%833===0){if(machine.dt>0)machine.dt--;if(machine.st>0)machine.st--;}assert(steps<50000);}
checkDisplay(adapted);
const colors=[[0,0,0],[255,255,255],[170,170,170],[85,85,85]];
// Pause through the real button/key latch, then compare every canvas RGBA pixel.
elements['#pause'].onclick();frames(8);assert.equal(machine.m[cfg.labels.paused],1);frames(1);
for(let j=0;j<8192;j++)assert.deepStrictEqual([...lastImage.slice(j*4,j*4+4)],[...colors[machine.p[0][j]+2*machine.p[1][j]],255]);
elements['#sound'].onclick();frames(8);assert.equal(machine.m[cfg.labels.muted],0);assert(sources.length>0);
elements['#pause'].onclick();frames(8);assert.equal(machine.m[cfg.labels.paused],0);
elements['#reset'].onclick();frames(310);assert.equal(machine.m[cfg.labels.muted],0);assert.equal(elements['#status'].textContent,'');
listeners.keydown({key:'F',preventDefault(){}});frames(12);listeners.keyup({key:'F',preventDefault(){}});frames(12);assert.equal(machine.m[cfg.labels.muted],1);
console.log('Self-contained XO preview: embedded ROM, actual ROM execution, canvas RGBA palette, pause/reset/sound and waveform wiring passed (DOM harness; no browser or speaker claim).');
