import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {buildServiceWorker} from '../scripts/build-sw.mjs';
test('offline shell includes hashed bundles and compact portraits, excludes large voice files and preserves unrelated caches',()=>{
 const dir=mkdtempSync(join(tmpdir(),'nishi-shell-'));
 try{
  mkdirSync(join(dir,'assets/portraits'),{recursive:true});mkdirSync(join(dir,'audio/voices'),{recursive:true});mkdirSync(join(dir,'assets/aistudio'),{recursive:true});
  for(const p of ['index.html','assets/index-123.js','assets/index-123.css','assets/portraits/maya.webp','audio/voices/line.mp3','assets/aistudio/concept.png'])writeFileSync(join(dir,p),'fixture');
  const a=buildServiceWorker(dir,'public/sw.js');const code=readFileSync(join(dir,'sw.js'),'utf8');
  assert(a.paths.includes('assets/index-123.js'));assert(a.paths.includes('assets/index-123.css'));assert(a.paths.includes('assets/portraits/maya.webp'));
  assert(!a.paths.some(p=>p.startsWith('audio/')||p.includes('aistudio')));
  assert.match(code,/startsWith\('nishi-shell-'\)/);assert(!code.includes('__NISHI_CORE__'));
  writeFileSync(join(dir,'assets/index-123.js'),'updated fixture');
  const b=buildServiceWorker(dir,'public/sw.js');assert.notEqual(a.version,b.version);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
