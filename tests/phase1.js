'use strict';
const {machine}=require('./runner'),assert=require('assert');
const target=process.argv[2]||'chip8';
function setup(seed=731,quirks=false){let m=machine(target,seed,quirks);m.runTo('iteration');return m;}
function ant(m,j,x,y,s=0,t=255){const p=m.cfg.labels.ants+4*j;[x,y,s,t].forEach((v,k)=>m.e.m[p+k]=v);}
function occupancy(m,x,y){m.e.v[8]=x;m.e.v[9]=y;m.call('occupied');return m.e.v[0];}
function runCollapse(m,limit=1000000){let iterations=0,soil=m.soil();while(m.get('mode')){m.step();m.runTo('iteration');assert(++iterations<limit,'collapse failed to terminate');}assert.equal(m.soil(),soil);return iterations;}
for(const quirks of [false,true]){
 const m=setup(731,quirks),{cfg,e}=m;
 assert.equal(m.soil(),cfg.WIDTH*(cfg.HEIGHT-cfg.GROUND)-(6*(cfg.HEIGHT/32)+2*(cfg.HEIGHT/32)+1)-6);
 // Check every terrain bit and mask against independent JS addressing.
 for(let y=0;y<cfg.HEIGHT;y++)for(let x=0;x<cfg.WIDTH;x++){
  e.v[8]=x;e.v[9]=y;m.call('read');assert.equal(!!e.v[0],m.bit(x,y));
 }
 // Actual flip must update the exact logical cell, including byte/row seams.
 for(const [x,y]of [[0,0],[7,15],[8,16],[cfg.WIDTH-1,cfg.HEIGHT-1]]){
  let old=m.bit(x,y),n=m.soil();e.v[8]=x;e.v[9]=y;m.call('flip');assert.equal(m.bit(x,y),!old);assert.equal(m.soil(),n+(old?-1:1));m.call('flip');
 }
 m.set('population',8);ant(m,0,0,10,0);ant(m,1,20,20,2);e.v[14]=4;
 assert.equal(occupancy(m,0,10),1);assert.equal(occupancy(m,cfg.WIDTH-1,10),1);assert.equal(occupancy(m,2,10),0);
 // Birth requires 3x3 vacancy, with a blocked corner preventing 4x4 collapse.
 m.terrain((x,y)=>!(x>=19&&x<=21&&y>=19&&y<=21));m.set('population',4);ant(m,0,20,20,0);m.set('mode',0);
 let grew=false;
 for(let n=0;n<100;n++){m.call('habitat');if(m.get('population')===8){grew=true;break;}}
 assert(grew,'no birth in eligible room');
 // Last worker is immortal; a two-worker colony can lose an elderly worker.
 m.set('population',8);ant(m,0,20,20,192);ant(m,1,30,20,0);
 let died=false;
 for(let n=0;n<5000;n++){e.v[14]=0;m.call('unpack');m.call('worker');m.call('pack');if(m.get('population')===4){died=true;break;}ant(m,0,20,20,192);m.set('mode',0);}
 assert(died,'elderly workers never retire');
 m.set('population',4);m.terrain(()=>false);ant(m,0,20,20,192);
 for(let n=0;n<1024;n++){e.v[14]=0;m.call('unpack');m.call('worker');m.call('pack');assert.equal(m.get('population'),4);}
 // A buried head and tail can each be excavated without losing soil.
 const buriedY=cfg.GROUND+10;
 m.set('mode',0);m.set('tick',0);ant(m,0,20,buriedY,0);
 m.terrain((x,y)=>y>=m.cfg.GROUND&&!(y===buriedY&&x===19));
 let soil=m.soil();e.v[14]=0;m.call('unpack');m.call('worker');assert(!m.bit(20,buriedY),'buried head did not excavate');assert.equal(m.soil(),soil);
 // Cascade tests: random terrain, bank/byte seams, floor 10 and bottom edge.
 let state=72;
 const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state>>>24;};
 for(let t=0;t<24;t++){
  m.terrain((x,y)=>rand()<[32,96,160,224][t%4]);
  m.set('center',t%2?cfg.WIDTH-1:cfg.WIDTH/2);m.set('floor',t%3===0?10:t%3===1?cfg.HEIGHT-1:cfg.HEIGHT);m.set('changed',0);m.call('start-collapse');
  runCollapse(m);
  const floor=m.get('floor'),center=m.get('center');
  const dist=x=>{let n=(x-center+cfg.WIDTH)%cfg.WIDTH;return Math.min(n,cfg.WIDTH-n);};
  for(let y=0;y<Math.min(floor,cfg.HEIGHT-1);y++)for(let x=0;x<cfg.WIDTH;x++)if(m.bit(x,y)&&dist(x)<=floor-y){
   for(let d=-1;d<=1;d++){let nx=(x+d+cfg.WIDTH)%cfg.WIDTH;if(dist(nx)<=floor-y-1)assert(m.bit(nx,y+1),'unsettled grain');}
  }
 }
 // A completely full top invokes the sparse scan, then settles without a loop.
 m.terrain((x,y)=>!(x===10&&y>cfg.GROUND));m.set('mode',0);ant(m,0,20,20,0);e.v[14]=0;m.call('unpack');e.v[8]=20;e.v[9]=20;m.call('dig');assert.equal(m.get('mode'),2);runCollapse(m);
 console.log(target,'quirks',quirks,'memory, terrain, occupancy, births, deaths, trapped excavation and 25 collapses passed',m.stats());
}
