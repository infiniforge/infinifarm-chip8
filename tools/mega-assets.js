'use strict';
const fs=require('fs');
function assets(splash){
 const palette=Array.from({length:64},()=>[255,0,0,0]);
 palette[1]=[255,135,206,235];palette[2]=[255,59,36,22];palette[4]=[255,229,57,53];palette[5]=[255,125,25,22];palette[6]=[255,255,140,115];
 for(let depth=0;depth<9;depth++)for(let tone=0;tone<4;tone++)palette[16+depth*4+tone]=[255,150-depth*5+tone*2,100-depth*4+tone*2,60-depth*3+tone];
 for(let j=0;j<4;j++)palette[52+j]=[255,184+j*10,132+j*9,75+j*6];
 const pcm=(reloads)=>{
  const rate=16000,noteSamples=900,pcm=[];for(const reload of reloads){const frequency=146539.3/(256-reload);for(let j=0;j<noteSamples;j++){const phase=(j*frequency/rate)%1,edge=Math.min(1,j/36,(noteSamples-1-j)/36);pcm.push(Math.round(128+edge*(phase<.25?-12:4)));}}
  return [rate>>8,rate&255,pcm.length>>16,(pcm.length>>8)&255,pcm.length&255,0,...pcm];
 };
 const atlas=[];
 for(let frame=0;frame<2;frame++)for(let direction=0;direction<8;direction++){
  const a=direction*Math.PI/4,dx=Math.cos(a),dy=Math.sin(a),image=Array(36).fill(0);
  const dot=(x,y,color)=>{x=Math.round(x);y=Math.round(y);if(x>=0&&x<6&&y>=0&&y<6)image[y*6+x]=color;};
  for(let k=-2;k<=1;k++)dot(3+k*dx,3+k*dy,k===1?6:4);
  for(const side of[-1,1])for(const along of[-1,1])dot(3+along*dx+side*dy*(frame?1:2),3+along*dy-side*dx*(frame?1:2),5);
  dot(3+dx,3+dy,6);atlas.push(...image);
 }
 const frame=Array(256*192).fill(1);
 for(let y=0;y<32;y++)for(let x=0;x<48;x++)if(splash[y*6+(x>>3)]&(128>>(x&7)))for(let sy=0;sy<4;sy++)for(let sx=0;sx<4;sx++)frame[(32+y*4+sy)*256+32+x*4+sx]=2;
 return {palette:palette.slice(1).flat(),spawn:pcm([0xc0,0xc8,0xd0]),despawn:pcm([0xd8,0xd0,0xc8]),atlas,frame};
}
module.exports={assets};
