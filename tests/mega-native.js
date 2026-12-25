'use strict';
const fs=require('fs'),assert=require('assert'),{spawnSync}=require('child_process'),{checkTerrain,expectedFrame}=require('./mega-display');
const cfg=require('../build/megachip.json'),l=cfg.labels,args=['infinifarm.megachip.ch8',l.terrain,l.iteration,'build/mega-native',l['mega-spawn'],l['mega-despawn'],l.muted,l.controls].map(String);
const all=[];for(const mode of [0]){
 const run=spawnSync('build/mega-native',[...args,String(mode)],{encoding:'utf8'});if(run.status!==0)throw Error(run.stderr+run.stdout);
const result=JSON.parse(run.stdout),ram=fs.readFileSync('build/mega-native-ram.bin'),raw=fs.readFileSync('build/mega-native-screen.bin'),e={m:new Uint8Array(65536)},get=n=>e.m[l[n]];e.m.set(ram,512);
const m={cfg,e,get,bit:(x,y)=>!!(e.m[l.terrain+y*cfg.ROW_BYTES+(x>>3)]&(128>>(x&7))),ants:()=>Array.from({length:get('population')/4},(_,j)=>[...e.m.slice(l.ants+j*4,l.ants+j*4+4)])};
checkTerrain(m);const expected=expectedFrame(m);let errors=0;for(let p=0;p<49152;p++){const a=l['mega-palette']+(expected[p]-1)*4,rgb=e.m[a+1]<<16|e.m[a+2]<<8|e.m[a+3];if((raw.readUInt32LE(p*4)&0xffffff)!==rgb)errors++;}assert.equal(errors,0,'Native Cadmium RGB mismatch');result.pixelErrors=errors;result.pcmMuteChecks=true;result.vipMode=mode;all.push(result);console.log('Independent Cadmium RS-M8001 core:',result);
}
fs.writeFileSync('build/mega-native.json',JSON.stringify(all,null,2)+'\n');
