/* Mega-Chip extension adapter for the vendored Octo CPU, used by the local
 * ROM preview and test harness. Native Cadmium checks remain independent. */
(function(root){
'use strict';
function installMega(e){
 const original=e.opcode.bind(e),front=new Uint8Array(256*192),back=new Uint8Array(256*192),palette=new Uint32Array(256);
 e.mega={enabled:false,width:0,height:0,front,back,palette,presents:0,pcm:null,pcmEvents:[],onAudio:()=>{},onStop:()=>{}};
 e.skip=function(){const op=e.m[e.pc]<<8|e.m[e.pc+1];e.pc+=(op&0xff00)===0x0100?4:2;};
 e.opcode=function(){
  const p=e.pc,op=e.m[p]<<8|e.m[p+1],m=e.mega;
  const advance=n=>{e.pc+=n;e.profile_data[p]=(e.profile_data[p]||0)+1;};
  if((op&0xff00)===0x0100){e.i=(op&255)*65536+(e.m[p+2]<<8|e.m[p+3]);advance(4);return;}
  if(op===0x0011){m.enabled=true;advance(2);return;}
  if(op===0x0010){m.enabled=false;advance(2);return;}
  if((op&0xff00)===0x0200){for(let j=0;j<(op&255);j++){const a=e.i+j*4;palette[j+1]=(e.m[a+1]<<24|e.m[a+2]<<16|e.m[a+3]<<8|e.m[a])>>>0;}advance(2);return;}
  if((op&0xff00)===0x0300){m.width=(op&255)||256;advance(2);return;}
  if((op&0xff00)===0x0400){m.height=(op&255)||256;advance(2);return;}
  if((op&0xff00)===0x0500||(op&0xfff0)===0x0800||(op&0xff00)===0x0900){advance(2);return;}
  if((op&0xfff0)===0x0600){const a=e.i,rate=e.m[a]<<8|e.m[a+1],length=e.m[a+2]*65536+(e.m[a+3]<<8|e.m[a+4]);if(a+6+length>e.m.length)throw Error('PCM outside RAM');m.pcm={rate,length,loop:(op&15)===0,data:e.m.slice(a+6,a+6+length)};m.pcmEvents.push({rate,length});m.onAudio(m.pcm);advance(2);return;}
  if(op===0x0700){m.pcm=null;m.onStop();advance(2);return;}
  if(m.enabled&&op===0x00e0){front.set(back);back.fill(0);++m.presents;advance(2);return;}
  if(m.enabled&&(op&0xf000)===0xd000){const x=e.v[(op>>8)&15],y=e.v[(op>>4)&15];if(e.i+m.width*m.height>e.m.length)throw Error('Mega sprite outside RAM');e.v[15]=0;for(let row=0;row<m.height&&y+row<192;row++)for(let col=0;col<m.width&&x+col<256;col++){const pixel=e.m[e.i+row*m.width+col];if(pixel)back[(y+row)*256+x+col]=pixel;}advance(2);return;}
  original();
 };
 return e;
}
if(typeof module!=='undefined'&&module.exports)module.exports={installMega};else root.installMega=installMega;
})(typeof globalThis!=='undefined'?globalThis:this);
