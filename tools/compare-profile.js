'use strict';
const fs=require('fs'),assert=require('assert');
const report={baselineCommit:'9e02b05',seed:731,colonyCycles:5000,excludesTimerWaits:true,targets:{}};
for(const target of ['chip8','schip']){
 const a=JSON.parse(fs.readFileSync(`build/${target}-profile-baseline.json`)),b=JSON.parse(fs.readFileSync(`build/${target}-profile-optimized.json`));
 assert.deepStrictEqual(a.colonyState,b.colonyState,'colony trajectory changed');
 assert.deepStrictEqual(a.state,b.state,'collapse outcome changed');
 const results=a.results.map((x,j)=>{
  const y=b.results[j];assert.equal(x.name,y.name);
  return {name:x.name,beforeInstructions:x.activeInstructions,afterInstructions:y.activeInstructions,
   instructionReductionPercent:+(100*(1-y.activeInstructions/x.activeInstructions)).toFixed(2),
   beforeDraws:x.draws,afterDraws:y.draws,
   drawReductionPercent:x.draws?+(100*(1-y.draws/x.draws)).toFixed(2):0};
 });
 report.targets[target]={beforeROM:a.rom,afterROM:b.rom,identicalLogicalStates:true,results};
 console.log(target,JSON.stringify(report.targets[target],null,2));
}
fs.writeFileSync('build/performance.json',JSON.stringify(report,null,2)+'\n');
