'use strict';
const assert=require('assert'),{machine}=require('./runner'),{checkDisplay}=require('./xo-display');
const m=machine('xo'),{e,cfg}=m;m.runTo('iteration');checkDisplay(m);
// Terrain XORs must restore exact colors, including beneath a visible white ant.
const cells=[[0,0],[7,15],[8,16],[cfg.WIDTH-1,cfg.HEIGHT-1],...m.ants().flatMap(a=>[[a[0],a[1]],[a[0]-1,a[1]]])];
for(const [x,y]of cells){e.v[8]=x;e.v[9]=y;m.call('flip');checkDisplay(m);m.call('flip');checkDisplay(m);}
// Muting is edge-triggered, immediately stops playback, and survives reset.
assert.equal(m.get('muted'),1);assert.equal(e.st,0);
assert.deepStrictEqual([...e.pattern],[...e.m.slice(cfg.labels.waveform,cfg.labels.waveform+16)]);
e.keys.v=1;m.call('controls');assert.equal(m.get('muted'),0);m.call('controls');assert.equal(m.get('muted'),0);
e.keys={};m.call('controls');
let pitches=[];e.buzzPitch=p=>pitches.push(p);
for(const [tick,pitch]of [[8,120],[16,152],[17,80]]){
 m.set('tick',tick);e.v[0]=pitch;m.call('sound-event');assert.equal(e.pitch,pitch);assert.equal(e.st,2);
 const n=pitches.length;e.v[0]=pitch;m.call('sound-event');assert.equal(pitches.length,n,'duplicate cue within colony tick');
}
m.set('tick',19);e.v[0]=120;m.call('sound-event');assert.equal(pitches.length,3,'dig cue rate limit');
e.keys.v=1;m.call('controls');assert.equal(m.get('muted'),1);assert.equal(e.st,1);assert([...e.pattern].every(x=>x===0));
e.keys={};m.call('controls');e.keys.v=1;m.call('controls');e.keys={};m.call('controls');
assert.equal(m.get('muted'),0);e.pc=cfg.labels['reset-farm'];m.runTo('iteration');assert.equal(m.get('muted'),0);checkDisplay(m);
// Compare simulation state with and without sound; waveform never consumes RNG.
const a=machine('xo',19),b=machine('xo',19);a.runTo('iteration');b.runTo('iteration');b.set('muted',0);
for(let n=0;n<2000;n++){
 for(const t of [a,b]){t.set('tick',n&255);t.e.v[14]=0;t.call('unpack');t.call('worker');t.call('pack');}
 assert.deepStrictEqual(a.ants(),b.ants(),'audio changed ant decisions');
 assert.deepStrictEqual([...a.e.m.slice(a.cfg.labels.terrain,a.cfg.labels['terrain-end'])],[...b.e.m.slice(b.cfg.labels.terrain,b.cfg.labels['terrain-end'])],'audio changed terrain');
}
// Force a broad falling field and compare every completed collapse batch.
for(let y=0;y<cfg.HEIGHT;y++)for(let x=0;x<cfg.WIDTH;x++){
 const want=((x*37+y*91+(x^y)*13)&255)<160;
 if(want!==m.bit(x,y)){e.v[8]=x;e.v[9]=y;m.call('flip');}
}
checkDisplay(m);const soil=m.soil();m.set('center',0);m.set('floor',cfg.HEIGHT-1);m.set('changed',0);m.call('start-collapse');
let batches=0;while(m.get('mode')){m.step();m.runTo('iteration');checkDisplay(m);assert(++batches<100000);}
assert.equal(m.soil(),soil);
console.log('XO exact colors, terrain under ants, seams, reset, waveform/pitch, mute, audio-independent RNG and',batches,'collapse batches passed',m.stats());
