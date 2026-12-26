#!/usr/bin/env node
'use strict';
const fs = require('fs'), path = require('path');
const {Compiler} = require('../vendor/octo/compiler');
const root = path.resolve(__dirname, '..');
const configs = {
 chip8: {WIDTH:64, HEIGHT:32, GROUND:10, MAXANTS:12, ROWSHIFT:3, XSCALE:2, YSCALE:1, HIGHEST:31, XM:63},
 schip: {WIDTH:64, HEIGHT:32, GROUND:10, MAXANTS:12, ROWSHIFT:3, XSCALE:2, YSCALE:1, HIGHEST:31, XM:63},
 megachip: {WIDTH:128, HEIGHT:96, GROUND:30, MAXANTS:63, ROWSHIFT:4, XSCALE:3, YSCALE:3, HIGHEST:95, XM:127},
 xo: {WIDTH:64, HEIGHT:32, GROUND:10, MAXANTS:48, ROWSHIFT:3, XSCALE:2, YSCALE:1, HIGHEST:31, XM:63}
};
const names={chip8:'infinifarm.ch8',schip:'infinifarm.schip.ch8',xo:'infinifarm.xo.ch8',megachip:'infinifarm.megachip.ch8'};
function preprocess(text,target) {
 const active=[true];
 return text.split('\n').filter(line=>{
  const m=line.match(/^#if (\S+)/);
  if(m){active.push(active.at(-1) && (m[1]===target || m[1]==='smallmono' && ['chip8','schip'].includes(target) || m[1]==='hi' && ['schip','xo'].includes(target) || m[1]==='bytecollapse' || m[1]==='scaled' && ['schip','xo','megachip'].includes(target) || m[1]==='pixel' && ['schip','xo'].includes(target) || m[1]==='wide' && configs[target].WIDTH>64 || m[1]==='mega' && target==='megachip' || m[1]==='extended' && ['xo','megachip'].includes(target)));return false;}
  if(line==='#else'){const old=active.pop();active.push(active.at(-1)&&!old);return false;}
  if(line==='#endif'){active.pop();return false;}
  return active.at(-1);
 }).join('\n');
}
function build(target){
 const cfg=configs[target];if(!cfg)throw Error('Unknown target '+target);
 cfg.TARGET_ID={chip8:0,schip:1,xo:2,megachip:3}[target];
 cfg.CLEAR_SIZE=target==='xo'?30:target==='megachip'?27:26;
 cfg.ROW_BYTES=cfg.WIDTH/8;cfg.LAST_BYTE_X=cfg.WIDTH-8;
 cfg.ANTMASK=2**Math.ceil(Math.log2(cfg.MAXANTS*4))-1;
 cfg.INIT_ROWS=16/cfg.ROW_BYTES;cfg.CHAMBER_CELLS=target==='megachip'?15:6;
 cfg.DISPLAY_WIDTH=target==='megachip'?256:target==='chip8'?64:128;cfg.DISPLAY_HEIGHT=target==='megachip'?192:target==='chip8'?32:64;cfg.DISPLAY_GROUND=target==='chip8'?cfg.GROUND:cfg.GROUND*2;
 cfg.TERRAIN_BYTES=cfg.WIDTH*cfg.HEIGHT/8;
 cfg.GROUND_TAIL=(cfg.HEIGHT-cfg.GROUND)%15;
 const splash=fs.readFileSync(path.join(root,'assets/splash-48x32.bin'));
 const packed=[];for(let x=0;x<6;x++)for(let y=0;y<32;y++)packed.push(splash[y*6+x]);
 let noiseSeed=731;const noise=Array.from({length:256},()=>{noiseSeed^=noiseSeed<<13;noiseSeed^=noiseSeed>>>17;noiseSeed^=noiseSeed<<5;return noiseSeed&255;});
 const wave=Array.from({length:16},(_,j)=>j%2?0:1<<(noise[j]&7));
 // Flat four-shade output for JAXE Default: sky=0, ants=1, soil=2, tunnels=3.
 // Retain compact lookup-table layout so renderer and memory guards stay shared.
 const mega=target==='megachip'?require('./mega-assets').assets(splash):null;
 const roomWidth=target==='megachip'?5:3;
 const offsets=Array.from({length:cfg.CHAMBER_CELLS},(_,j)=>[(j%roomWidth-(roomWidth>>1))&255,(Math.floor(j/roomWidth)-1)&255]).flat();
 const source=fs.readFileSync(path.join(root,'src/farm.8o'),'utf8').replace('@splash-storage@',packed.join(' ')).replace('@waveform@',wave.join(' ')).replace('@chamber-offsets@',offsets.join(' '));
 const assetSource=mega?source.replace('@mega-depth-color@', Array.from({length:cfg.HEIGHT},(_,y)=>16+4*((Math.max(y,cfg.GROUND)-cfg.GROUND)>>3)).join(' ')).replace('@mega-palette@',mega.palette.join(' ')).replace('@mega-spawn-pcm@',mega.spawn.join(' ')).replace('@mega-despawn-pcm@',mega.despawn.join(' ')).replace('@mega-ants@',mega.atlas.slice(0,288).join(' ')+'\n: mega-ants-frame1\n'+mega.atlas.slice(288).join(' ')).replace('@mega-splash-frame@',mega.frame.join(' ')):source;
 const body=preprocess(assetSource,target).split('\n').map(line=>line.trim().startsWith(':org') ? line : line.replace(/\{ ([A-Z0-9_ /+*()\-]+) \}/g,(_,expr)=>String(Function(...Object.keys(cfg),'return '+expr)(...Object.values(cfg))))).join('\n');
 const constants=Object.entries(cfg).map(([k,v])=>`:const ${k} ${v}`).join('\n');
 const fixed=target==='megachip'?Array.from({length:6},(_,j)=>`:const mega-frame-g${j} ${16384+j*8192}`).join('\n')+'\n':'';
 const megaBody=target==='megachip'?body.replace(/if ([^\n]+?) then idx ([\w-]+)/g,'if $1 begin idx $2 end'):body;
 const text=constants+'\n'+fixed+megaBody;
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
 if(c.dict['clear-globals-end']-c.dict['clear-globals']!==cfg.CLEAR_SIZE)throw Error(`Scalar clear length mismatch for ${target}: ${c.dict['clear-globals-end']-c.dict['clear-globals']} != ${cfg.CLEAR_SIZE}`);
 if(end>4096 && !['xo','megachip'].includes(target))throw Error(`${target} needs ${end-4096} bytes beyond 4 KiB`);
 if(end>65536)throw Error('XO memory overflow');
 if(target==='megachip'&&(c.dict['mega-assets-end']>16384||c.dict['mega-frame']!==16384||end!==65536))throw Error('Mega memory layout overflow');
 if(target==='xo'&&(c.dict['ant-mask']!==c.dict['terrain-end']||end-c.dict['ant-mask']!==256||c.dict['xo-state-end']!==c.dict.main))throw Error('XO cache allocation mismatch');

 return {target,cfg,text,rom:Buffer.from(c.rom),map:{target,...cfg,rom:c.rom.length,end,labels:c.dict}};
}

const requested=process.argv[2]||'all';
const filterMode='pixel';
if(process.argv[3]&&process.argv[3]!=='pixel')throw Error('Only the tested pixel scaler is supported; smoothing was too slow.');
const ready=['chip8','schip','xo','megachip'];
if(requested!=='all'&&!ready.includes(requested))throw Error('Unknown or unfinished target: '+requested+'. Supported: '+ready.join(', '));

// One monotonically increasing number per successful invocation, shared by all
// selected targets. Keep canonical ROMs for tests; launch the immutable bN copy.
const numberPath=path.join(root,'BUILD_NUMBER');
const previous=fs.existsSync(numberPath)?fs.readFileSync(numberPath,'utf8').trim():'0';
if(!/^\d+$/.test(previous)||!Number.isSafeInteger(Number(previous))||!Number.isSafeInteger(Number(previous)+1))throw Error('Invalid build number in BUILD_NUMBER: '+previous);
const buildNumber=Number(previous)+1;
const selected=requested==='all'?ready:[requested];
const numberedName=target=>names[target].replace('infinifarm','infinifarm-b'+buildNumber);
for(const target of selected)if(fs.existsSync(path.join(root,numberedName(target))))throw Error('Refusing to overwrite existing ROM: '+numberedName(target));
// Compile and validate every selected target before publishing any output.
const artifacts=selected.map(build);
fs.mkdirSync(path.join(root,'build'),{recursive:true});
for(const artifact of artifacts){
 const {target,text,rom,map}=artifact;
 map.buildNumber=buildNumber;map.filter=target==='chip8'?'native':filterMode;map.filename=numberedName(target);
 fs.writeFileSync(path.join(root,numberedName(target)),rom,{flag:'wx'});
 fs.writeFileSync(path.join(root,names[target]),rom);
 fs.writeFileSync(path.join(root,'build',target+'.8o'),text);
 fs.writeFileSync(path.join(root,'build',target+'.json'),JSON.stringify(map,null,2));
}
if(selected.includes('xo'))require('./preview').build();
if(selected.includes('megachip'))require('./mega-preview').build();
fs.writeFileSync(numberPath+'.tmp',buildNumber+'\n');
fs.renameSync(numberPath+'.tmp',numberPath);
const latest={buildNumber,targets:Object.fromEntries(artifacts.map(({target,map})=>[target,{rom:map.filename,...(['xo','megachip'].includes(target)?{preview:'build/infinifarm-b'+buildNumber+'.'+target+'.html'}:{})}]))};
fs.writeFileSync(path.join(root,'build/latest.json'),JSON.stringify(latest,null,2)+'\n');
for(const {target,map}of artifacts)console.log(`Built ${map.filename}: ${map.rom} ROM bytes, end 0x${map.end.toString(16)}, terrain ${map.TERRAIN_BYTES} bytes`);
