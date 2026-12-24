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
  if(m){active.push(active.at(-1) && (m[1]===target || m[1]==='hi' && target!=='chip8'));return false;}
  if(line==='#else'){const old=active.pop();active.push(active.at(-1)&&!old);return false;}
  if(line==='#endif'){active.pop();return false;}
  return active.at(-1);
 }).join('\n');
}
function build(target){
 const cfg=configs[target];if(!cfg)throw Error('Unknown target '+target);
 const constants=Object.entries(cfg).map(([k,v])=>`:const ${k} ${v}`).join('\n');
 const body=preprocess(fs.readFileSync(path.join(root,'src/farm.8o'),'utf8'),target).split('\n').map(line=>line.trim().startsWith(':org') ? line : line.replace(/\{ ([A-Z0-9_ /+*()\-]+) \}/g,(_,expr)=>String(Function(...Object.keys(cfg),'return '+expr)(...Object.values(cfg))))).join('\n');
 const text=constants+'\n'+body;
 const c=new Compiler(text);
 try{c.go();}catch(e){console.error('Line',text.slice(0,c.pos?.[1]||0).split('\n').length,e);throw e;}
 const end=0x200+c.rom.length;
 if(end>4096 && target!=='xo')throw Error(`${target} needs ${end-4096} bytes beyond 4 KiB`);
 if(end>65536)throw Error('XO memory overflow');
 fs.mkdirSync(path.join(root,'build'),{recursive:true});
 fs.writeFileSync(path.join(root,'build',target+'.8o'),text);
 fs.writeFileSync(path.join(root,names[target]),Buffer.from(c.rom));
 const map={target,...cfg,rom:c.rom.length,end,labels:c.dict};
 fs.writeFileSync(path.join(root,'build',target+'.json'),JSON.stringify(map,null,2));
 console.log(`${target}: ${c.rom.length} ROM bytes, end 0x${end.toString(16)}, terrain ${cfg.WIDTH*cfg.HEIGHT/8} bytes`);
}
const requested=process.argv[2]||'all';
const ready=['chip8','schip'];
if(requested!=='all'&&!ready.includes(requested))throw Error('Target '+requested+' is not ready; XO-CHIP and Mega-Chip remain pending.');
for(const t of requested==='all'?ready:[requested])build(t);
