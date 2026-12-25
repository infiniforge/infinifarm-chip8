'use strict';
const fs=require('fs'),path=require('path');
function build(){
 const root=path.resolve(__dirname,'..'),config=JSON.parse(fs.readFileSync(path.join(root,'config/xo-octo.json')));
 const cfg=JSON.parse(fs.readFileSync(path.join(root,'build/xo.json')));
 const values={emulator:fs.readFileSync(path.join(root,'vendor/octo/emulator.js'),'utf8'),rom:JSON.stringify([...fs.readFileSync(path.join(root,'infinifarm.xo.ch8'))]),labels:JSON.stringify({muted:cfg.labels.muted,paused:cfg.labels.paused,latch:cfg.labels.latch,restart:cfg.labels.restart,muteLatch:cfg.labels['mute-latch']}),palette:JSON.stringify([config.backgroundColor,config.fillColor,config.fillColor2,config.blendColor]),license:fs.readFileSync(path.join(root,'vendor/octo/LICENSE.txt'),'utf8')};
 const html=fs.readFileSync(path.join(__dirname,'xo-preview.html'),'utf8').replace(/@(emulator|rom|labels|palette|license)@/g,(_,key)=>values[key]);
 fs.writeFileSync(path.join(root,'build/infinifarm.xo.html'),html);
 if(cfg.buildNumber!==undefined)fs.writeFileSync(path.join(root,'build','infinifarm-b'+cfg.buildNumber+'.xo.html'),html);
}
module.exports={build};if(require.main===module)build();
