'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert'),{spawnSync}=require('child_process');
const root=path.resolve(__dirname,'..');
fs.mkdirSync(path.join(root,'build'),{recursive:true});
const fixture=fs.mkdtempSync(path.join(root,'build','build-number-test-'));
for(const name of ['tools','vendor','src','assets','config'])fs.cpSync(path.join(root,name),path.join(fixture,name),{recursive:true});
const file=name=>path.join(fixture,name),number=()=>fs.readFileSync(file('BUILD_NUMBER'),'utf8').trim();
function run(target,ok=true){const result=spawnSync(process.execPath,['tools/build.js',target],{cwd:fixture,encoding:'utf8'});assert.equal(result.status===0,ok,result.stdout+result.stderr);return result;}
const names=['infinifarm.ch8','infinifarm.schip.ch8','infinifarm.xo.ch8','infinifarm.megachip.ch8'];
run('all');assert.equal(number(),'1');
for(const name of names){assert.deepStrictEqual(fs.readFileSync(file(name.replace('infinifarm','infinifarm-b1'))),fs.readFileSync(path.join(root,name)),'numbering changed ROM bytes');assert.deepStrictEqual(fs.readFileSync(file(name)),fs.readFileSync(path.join(root,name)));}
assert.equal(JSON.parse(fs.readFileSync(file('build/latest.json'))).targets.xo.rom,'infinifarm-b1.xo.ch8');
assert(fs.existsSync(file('build/infinifarm-b1.xo.html')));
assert(fs.existsSync(file('build/infinifarm-b1.megachip.html')));
assert.equal(JSON.parse(fs.readFileSync(file('build/latest.json'))).targets.megachip.rom,'infinifarm-b1.megachip.ch8');
const first=fs.readFileSync(file('infinifarm-b1.xo.ch8'));
run('xo');assert.equal(number(),'2');assert.deepStrictEqual(fs.readFileSync(file('infinifarm-b1.xo.ch8')),first);assert.deepStrictEqual(fs.readFileSync(file('infinifarm-b2.xo.ch8')),first);
run('not-a-target',false);assert.equal(number(),'2');
fs.writeFileSync(file('infinifarm-b3.xo.ch8'),'existing ROM');run('xo',false);assert.equal(number(),'2');assert.equal(fs.readFileSync(file('infinifarm-b3.xo.ch8'),'utf8'),'existing ROM');fs.unlinkSync(file('infinifarm-b3.xo.ch8'));
fs.appendFileSync(file('src/farm.8o'),'\ninvalid-assembly-instruction\n');run('all',false);assert.equal(number(),'2');assert(!fs.existsSync(file('infinifarm-b3.ch8')));assert.deepStrictEqual(fs.readFileSync(file('infinifarm.xo.ch8')),first);
fs.writeFileSync(file('BUILD_NUMBER'),'invalid\n');run('xo',false);assert.equal(number(),'invalid');
console.log('Build numbering: shared invocation number, immutable filenames, unchanged ROMs, preview, overwrite refusal and failure handling passed in isolated fixture.');
