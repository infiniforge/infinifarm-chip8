'use strict';
const assert=require('assert'),{machine}=require('./runner');
const target=process.argv[2]||'chip8',m=machine(target),{e,cfg}=m;
m.runTo('iteration');
const dx=[1,1,0,-1,-1,-1,0,1],dy=[0,1,1,1,0,-1,-1,-1];
let cases=0,draws=0;const op=e.opcode;e.opcode=function(){if((e.m[e.pc]&0xf0)===0xd0)++draws;op.call(e);};
const scale=(cfg.DISPLAY_WIDTH||cfg.WIDTH)/cfg.WIDTH,displayWidth=cfg.DISPLAY_WIDTH||cfg.WIDTH,displayHeight=cfg.DISPLAY_HEIGHT||cfg.HEIGHT;
function shape(x,y,d){return [[x,y],[(x-dx[d]+cfg.WIDTH)%cfg.WIDTH,y-dy[d]]].flatMap(([x,y])=>Array.from({length:scale*scale},(_,j)=>[x*scale+j%scale,y*scale+Math.floor(j/scale)]));}
function check(x,y,oldDir,nx,ny,newDir,retired=false){
 const base=Array.from({length:displayWidth*displayHeight},(_,j)=>(j*7^(j>>4))&1);
 e.p[0]=base.slice();e.p[1]=new Array(base.length).fill(0);
 const expected=base.slice();
 for(const [px,py]of shape(x,y,oldDir))e.p[0][py*displayWidth+px]^=1;
 if(!retired)for(const [px,py]of shape(nx,ny,newDir))expected[py*displayWidth+px]^=1;
 const a=cfg.labels['old-record'];e.m[a]=x;e.m[a+1]=y;e.m[a+2]=oldDir|128;
 e.v[10]=nx;e.v[11]=ny;e.v[12]=newDir|64;m.set('retired',+retired);
 const before=draws;m.call('draw-update');
 assert.deepStrictEqual([...e.p[0]],expected,`render mismatch ${x},${y} ${oldDir}->${newDir} retired=${retired}`);
 assert(draws-before<=2);
 if(x===nx&&y===ny&&oldDir===newDir&&!retired)assert.equal(draws,before,'stationary redraw');
 ++cases;
}
for(const clip of [false,true]){
 e.clipQuirks=clip;
 for(const x of [0,1,cfg.WIDTH/2,cfg.WIDTH-2,cfg.WIDTH-1])for(const y of [1,2,cfg.HEIGHT/2,cfg.HEIGHT-2])for(let old=0;old<8;old++){
  for(let dir=0;dir<8;dir++){
   const nx=(x+dx[dir]+cfg.WIDTH)%cfg.WIDTH,ny=y+dy[dir];
   check(x,y,old,nx,ny,dir);
   check(x,y,old,x,y,dir);
  }
  check(x,y,old,x,y,old,true);
 }
}
console.log(target,cases,'dirty-body rendering cases passed, clipping/wrapping, reversals, retirement, and no stationary draws.');
