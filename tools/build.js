#!/usr/bin/env node
'use strict';
const fs = require('fs'), path = require('path');
const {Compiler} = require('../vendor/octo/compiler');
const root = path.resolve(__dirname, '..');
const configs = {
 chip8: {WIDTH:64, HEIGHT:32, GROUND:10, MAXANTS:16, ROWSHIFT:3, XSCALE:2, YSCALE:1, HIGHEST:31, XM:63},
 schip: {WIDTH:128, HEIGHT:64, GROUND:20, MAXANTS:32, ROWSHIFT:4, XSCALE:3, YSCALE:2, HIGHEST:63, XM:127},
 xo: {WIDTH:128, HEIGHT:64, GROUND:20, MAXANTS:48, ROWSHIFT:4, XSCALE:3, YSCALE:2, HIGHEST:63, XM:127}
};
const names={chip8:'infinifarm.ch8',schip:'infinifarm.schip.ch8',xo:'infinifarm.xo.ch8'};
function preprocess(text,target) {
 const active=[true];
 return text.split('\n').filter(line=>{
  const m=line.match(/^#if (\S+)/);
  if(m){active.push(active.at(-1) && (m[1]===target || m[1]==='hi' && target!=='chip8' || m[1]==='bytecollapse' && target!=='schip'));return false;}
  if(line==='#else'){const old=active.pop();active.push(active.at(-1)&&!old);return false;}
  if(line==='#endif'){active.pop();return false;}
  return active.at(-1);
 }).join('\n');
}
function build(target){
 const cfg=configs[target];if(!cfg)throw Error('Unknown target '+target);
 cfg.TARGET_ID={chip8:0,schip:1,xo:2}[target];
 cfg.CLEAR_SIZE=target==='xo'?30:25;
 cfg.ROW_BYTES=cfg.WIDTH/8;cfg.LAST_BYTE_X=cfg.WIDTH-8;
 cfg.ANTMASK=2**Math.ceil(Math.log2(cfg.MAXANTS*4))-1;
 cfg.INIT_ROWS=target==='chip8'?2:1;
 cfg.TERRAIN_BYTES=cfg.WIDTH*cfg.HEIGHT/8;
 cfg.GROUND_TAIL=(cfg.HEIGHT-cfg.GROUND)%15;
 const constants=Object.entries(cfg).map(([k,v])=>`:const ${k} ${v}`).join('\n');
 const splash=fs.readFileSync(path.join(root,'assets/splash-48x32.bin'));
 const packed=[];for(let x=0;x<6;x++)for(let y=0;y<32;y++)packed.push(splash[y*6+x]);
 let noiseSeed=731;const noise=Array.from({length:256},()=>{noiseSeed^=noiseSeed<<13;noiseSeed^=noiseSeed>>>17;noiseSeed^=noiseSeed<<5;return noiseSeed&255;});
 const wave=Array.from({length:16},(_,j)=>j%2?0:1<<(noise[j]&7));
 const soilTex=[],airTex=[];
 for(let y=0;y<cfg.HEIGHT;y++)for(let b=0;b<cfg.WIDTH/8;b++){
  const n=noise[(y*9+b)&255],depth=Math.max(0,y-cfg.GROUND);
  const gate=depth>=32?0:depth>=16?1:3;
  soilTex.push((n&gate)===0?128>>(((n>>2)^y)&7):0);
  const brown=y>=cfg.GROUND&&(n&15)===3?128>>((y>>1)&7):0;
  airTex.push(y>=cfg.GROUND?255^brown:0);
 }
 const delta1=soilTex.map((s,j)=>s^airTex[j]);
 const delta2=soilTex.map((s,j)=>(255^s)^(Math.floor(j/cfg.ROW_BYTES)>=cfg.GROUND?255^airTex[j]:0));
 const source=fs.readFileSync(path.join(root,'src/farm.8o'),'utf8').replace('@splash-storage@',packed.join(' ')).replace('@soil-texture@',soilTex.join(' ')).replace('@air-texture@',airTex.join(' ')).replace('@waveform@',wave.join(' ')).replace('@delta1@',delta1.join(' ')).replace('@delta2@',delta2.join(' '));
 const body=preprocess(source,target).split('\n').map(line=>line.trim().startsWith(':org') ? line : line.replace(/\{ ([A-Z0-9_ /+*()\-]+) \}/g,(_,expr)=>String(Function(...Object.keys(cfg),'return '+expr)(...Object.values(cfg))))).join('\n');
 const text=constants+'\n'+body;
 const c=new Compiler(text);
 try{c.go();}catch(e){console.error('Line',text.slice(0,c.pos?.[1]||0).split('\n').length,e);throw e;}
 const marker=Buffer.from([73,70,65,82,77,56,1,cfg.TARGET_ID]);
 if(!Buffer.from(c.rom.slice(2,10)).equals(marker))throw Error('Invalid InfiniFarm timing marker');
 if(((c.rom[0]<<8|c.rom[1])&0x0fff)!==c.dict.main)throw Error('Entry jump must skip marker');
 if(c.dict['code-end']>4096)throw Error('Executable code exceeds 12-bit jump/call range: '+c.dict['code-end']);
 const end=0x200+c.rom.length;
 if(end!==c.dict['memory-end'])throw Error('ROM extent must match declared memory');
 if(c.dict['cold-splash-end']>c.dict.point||c.dict['cold-clock-end']>c.dict.point)throw Error('Startup code must be immutable');
 if(c.dict['ants-end']-c.dict.ants!==cfg.MAXANTS*4)throw Error('Ant record allocation mismatch');
 if(target==='chip8'&&(c.dict['collapse-pixels']!==c.dict['ants-end']||c.dict.terrain-c.dict['collapse-pixels']!==4))throw Error('Collapse scratch must be separate from records and terrain');
 if(c.dict['terrain-end']-c.dict.terrain!==cfg.TERRAIN_BYTES)throw Error('Terrain allocation mismatch');
 if(c.dict['clear-globals-end']-c.dict['clear-globals']!==cfg.CLEAR_SIZE)throw Error('Scalar clear length mismatch');
 if(end>4096 && target!=='xo')throw Error(`${target} needs ${end-4096} bytes beyond 4 KiB`);
 if(end>65536)throw Error('XO memory overflow');
 if(target==='xo'){const maps=['terrain','ant-mask','delta-plane1','delta-plane2','base-plane1','base-plane2','startup-tiles'];for(let j=0;j<maps.length-1;j++)if(c.dict[maps[j+1]]-c.dict[maps[j]]!==cfg.TERRAIN_BYTES)throw Error('XO map overlap: '+maps[j]);if(end-c.dict['startup-tiles']!==cfg.TERRAIN_BYTES*2)throw Error('XO tile allocation mismatch');if(c.dict['xo-state-end']!==c.dict.main)throw Error('XO scalar block mismatch');}
 fs.mkdirSync(path.join(root,'build'),{recursive:true});
 fs.writeFileSync(path.join(root,'build',target+'.8o'),text);
 fs.writeFileSync(path.join(root,names[target]),Buffer.from(c.rom));
 const map={target,...cfg,rom:c.rom.length,end,labels:c.dict};
 fs.writeFileSync(path.join(root,'build',target+'.json'),JSON.stringify(map,null,2));
 if(target==='xo')require('./preview').build();
 console.log(`${target}: ${c.rom.length} ROM bytes, end 0x${end.toString(16)}, terrain ${cfg.WIDTH*cfg.HEIGHT/8} bytes`);
}
const requested=process.argv[2]||'all';
const ready=['chip8','schip','xo'];
if(requested!=='all'&&!ready.includes(requested))throw Error('Target '+requested+' is not ready; Mega-Chip remains pending.');
for(const t of requested==='all'?ready:[requested])build(t);
