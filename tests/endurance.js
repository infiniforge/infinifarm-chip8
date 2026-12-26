'use strict';
const fs=require('fs'),assert=require('assert'),{machine}=require('./runner');
const reportDir=process.env.FARM_REPORT_DIR||'build';fs.mkdirSync(reportDir,{recursive:true});
const target=process.argv[2]||'chip8',limit=+(process.argv[3]||100000),seed=+(process.argv[4]||731);
const m=machine(target,seed,false,{fastTimers:target==='megachip'}),{e,cfg}=m;m.runTo('iteration');
const soil=m.soil(),start=Date.now();let peak=1,growth=0,decline=0,slides=0,previous=1,oldMode=0,ticks=0,lastTick=0,stagnant=0,lastSignature='',maxStagnant=0;
const dx=[1,1,0,-1,-1,-1,0,1],dy=[0,1,1,1,0,-1,-1,-1];
function checkDisplay(){
 if(target==='megachip')return require('./mega-display').checkTerrain(m);
 if(target==='xo'||cfg.DISPLAY_WIDTH>cfg.WIDTH)return require('./scaled-display').checkDisplay(m);
 const expected=[];
 for(let y=0;y<cfg.HEIGHT;y++)for(let x=0;x<cfg.WIDTH;x++)expected[y*cfg.WIDTH+x]=+m.bit(x,y);
 for(const a of m.ants()){
  expected[a[1]*cfg.WIDTH+a[0]]^=1;
  const x=(a[0]-dx[a[2]&7]+cfg.WIDTH)%cfg.WIDTH,y=a[1]-dy[a[2]&7];
  assert(y>=0&&y<cfg.HEIGHT,'tail out of bounds');expected[y*cfg.WIDTH+x]^=1;
 }
 for(let j=0;j<expected.length;j++)assert.equal(e.p[0][j],expected[j],`display mismatch ${j}`);
}
for(let i=0;i<limit;i++){
 m.step();m.runTo('iteration');
 const count=m.get('population')/4;
 assert(count>=1&&count<=cfg.MAXANTS);
 if(count>previous)++growth;if(count<previous)++decline;previous=count;peak=Math.max(peak,count);
 const mode=m.get('mode');if(mode&&!oldMode)++slides;oldMode=mode;
 if(m.get('tick')!==lastTick){++ticks;lastTick=m.get('tick');}
 if(i%1000===0){
  assert.equal(m.soil(),soil,'soil count changed');
  let occupied=new Set();for(const a of m.ants()){
   const x=a[0],y=a[1],tx=(x-dx[a[2]&7]+cfg.WIDTH)%cfg.WIDTH,ty=y-dy[a[2]&7];
   assert(x<cfg.WIDTH&&y<cfg.HEIGHT&&ty>=0&&ty<cfg.HEIGHT);
   for(const p of [x+y*cfg.WIDTH,tx+ty*cfg.WIDTH]){assert(!occupied.has(p),'body overlap');occupied.add(p);}
  }
  checkDisplay();
  const signature=JSON.stringify(m.ants())+m.get('mode')+m.get('row')+m.get('column');
  stagnant=signature===lastSignature?stagnant+1000:0;lastSignature=signature;maxStagnant=Math.max(maxStagnant,stagnant);
  assert(stagnant<20000,`no simulation progress at ${i}: ants=${JSON.stringify(m.ants())} ground=${m.get('ground-level')} mode=${m.get('mode')} row=${m.get('row')} column=${m.get('column')}`);
 }
 if(i%20000===0)console.log(target,i,'workers',count,'slides',slides);
}
const result={target,seed,iterations:limit,colonyCycles:ticks,peak,growth,decline,slides,soil,seconds:(Date.now()-start)/1000,maxStagnant,...m.stats()};
fs.writeFileSync(`${reportDir}/${target}-endurance-${seed}.json`,JSON.stringify(result,null,2));
fs.writeFileSync(`${reportDir}/${target}-screen.json`,JSON.stringify(target==='megachip'?{width:cfg.DISPLAY_WIDTH,height:cfg.DISPLAY_HEIGHT,indices:[...e.mega.front],palette:[...e.mega.palette]}:{width:cfg.DISPLAY_WIDTH||cfg.WIDTH,height:cfg.DISPLAY_HEIGHT||cfg.HEIGHT,planes:e.p}));
console.log(result);
