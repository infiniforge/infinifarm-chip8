'use strict';
const assert=require('assert');
function color(x,y,solid,ground,sky=ground){if(!solid)return y>=sky?2:1;const depth=Math.max(0,y-ground)>>3,noise=(((x<<2)&255)^(x>>1)^y)&3;return 16+depth*4+noise;}
function checkTerrain(m){const {cfg,e}=m;for(let y=0;y<cfg.HEIGHT;y++)for(let x=0;x<cfg.WIDTH;x++){const expected=color(x,y,m.bit(x,y),cfg.GROUND,m.get('ground-level'));for(let sy=0;sy<2;sy++)for(let sx=0;sx<2;sx++)assert.equal(e.m[cfg.labels['mega-frame']+(y*2+sy)*256+x*2+sx],expected,`Mega terrain ${x},${y}`);}}
function expectedFrame(m){const {cfg,e}=m,pixels=new Uint8Array(e.m.slice(cfg.labels['mega-frame'],cfg.labels['mega-frame']+49152));if(m.get('mode')===1&&m.get('debris-live')&&m.bit(m.get('debris-x'),m.get('debris-y'))){const x=m.get('debris-x')*2,y=m.get('debris-y')*2,p=52+(m.get('mega-frames')&3);for(let sy=0;sy<2;sy++)for(let sx=0;sx<2;sx++)pixels[(y+sy)*256+x+sx]=p;}
 for(const a of m.ants()){
 const x=a[0]===0?0:a[0]>125?250:a[0]*2-2,y=a[1]===0?0:a[1]>93?186:a[1]*2-2;
 const base=cfg.labels['mega-ants']+(m.get('tick')&1)*288+(a[2]&7)*36;
 for(let row=0;row<6;row++)for(let col=0;col<6;col++){const p=e.m[base+row*6+col];if(p)pixels[(y+row)*256+x+col]=p;}
 }
 return pixels;}
function checkDisplay(m){checkTerrain(m);assert.deepStrictEqual([...m.e.mega.front],[...expectedFrame(m)],'Mega presented frame differs from terrain and sprites');}
module.exports={color,checkTerrain,checkDisplay,expectedFrame};
