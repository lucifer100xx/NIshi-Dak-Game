import assert from 'node:assert/strict';
import {SaveManager,createInitialSave,createDefaultFlags} from '../src/game/SaveManager';
import {ALL_CHAPTERS} from '../src/game/i18n';
import {AREA_LOCATIONS,CHAPTER_SKIP_RECAPS} from '../src/game/StoryContent';
import type {EndingType} from '../src/game/types';
const memory=new Map<string,string>();
Object.defineProperty(globalThis,'localStorage',{value:{getItem:(k:string)=>memory.get(k)??null,setItem:(k:string,v:string)=>memory.set(k,v),removeItem:(k:string)=>memory.delete(k),clear:()=>memory.clear()},configurable:true});
for(const [i,ch] of ALL_CHAPTERS.entries()){
 const src=createInitialSave(ch);SaveManager.saveGame(src);
 const got=SaveManager.loadGame();assert(got);assert.equal(got.chapter,ch);assert.equal(got.version,3);
 assert.equal(got.checkpointId,src.checkpointId);assert.deepEqual(got.flags,src.flags);
 for(const item of src.inventory)assert(got.inventory.includes(item),ch+': '+item);
 const recap=CHAPTER_SKIP_RECAPS[ch];assert.equal(recap.nextChapter,ALL_CHAPTERS[i+1]??null);
 assert(recap.lines.every(line=>line.bn&&line.en));
}
const ids=new Set<string>();
for(const loc of AREA_LOCATIONS){
 assert(!ids.has(loc.id),loc.id);ids.add(loc.id);
 assert(loc.minX<loc.maxX&&loc.title.bn&&loc.title.en&&loc.subtitle.bn&&loc.subtitle.en);
 for(const other of AREA_LOCATIONS.filter(l=>l.chapter===loc.chapter&&l.id!==loc.id)){
  assert(loc.maxX<other.minX||other.maxX<loc.minX,'overlapping location '+loc.id+' '+other.id);
 }
}
const endings:EndingType[]=['bad','good','secret'];
for(const e of endings){SaveManager.recordEnding(e);SaveManager.recordEnding(e);}
assert.deepEqual(new Set(SaveManager.loadProfile().unlockedEndings),new Set(endings));
assert.equal(SaveManager.loadProfile().unlockedEndings.length,3);
const old={...createInitialSave('chapter3'),version:1,flags:createDefaultFlags()};
memory.set('nishi_midnight_call_save_v1',JSON.stringify(old));
const migrated=SaveManager.loadGame();assert(migrated?.flags.boatArrivalCompleted);assert(migrated?.flags.guidedSleepCompleted);
memory.set('nishi_midnight_call_save_v1','not JSON');assert.equal(SaveManager.loadGame(),null);
console.log('Verified 7 chapter save roundtrips, recap order, '+AREA_LOCATIONS.length+' nonoverlapping bilingual landmarks, 3 ending profile unlock records, legacy migration and corrupt-save handling.');
