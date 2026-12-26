'use strict';
const assert=require('assert'),{machine}=require('./runner');
const target=process.argv[2]||'chip8';
for(const quirks of [false,true]){
const m=machine(target,731,quirks),{cfg,e}=m;
m.runTo('iteration');
const x=cfg.WIDTH>>1,y=cfg.GROUND-1;
m.terrain((xx,yy)=>yy>=cfg.GROUND||(xx===x&&yy===y));
m.set('ground-level',cfg.GROUND);m.set('mode',0);m.set('tick',0);
e.v[8]=x;e.v[9]=y;e.v[14]=0;
const soil=m.soil();
m.call('dig-ready');
assert.equal(e.v[0],1,'surface dirt should be excavated when the collapse landing is lower');
assert(!m.bit(x,y),'surface dirt was not excavated');
assert.equal(m.soil(),soil,'surface excavation did not conserve soil');
assert.equal(m.get('mode'),1);
m.set('mode',0);e.v[8]=x;e.v[9]=y-1;e.v[14]=0;
m.call('dig-ready');
assert.equal(e.v[0],0,'open sky above local soil must not be excavated');
assert.equal(m.soil(),soil);
e.v[8]=x;e.v[9]=cfg.GROUND;e.v[14]=0;
m.call('dig-ready');
assert.equal(e.v[0],1,'ground itself must remain diggable');
assert(!m.bit(x,cfg.GROUND));
assert.equal(m.soil(),soil);
console.log(target,'quirks',quirks,'surface soil dig, sky protection and soil conservation passed');
}
