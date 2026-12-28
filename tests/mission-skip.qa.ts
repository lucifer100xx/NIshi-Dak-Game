// Run with node --import tsx tests/mission-skip.qa.ts.
// Exercise actual engine methods without allocating the WebGL renderer.
import assert from 'node:assert/strict';
import {GameEngine} from '../src/game/GameEngine';
import {createInitialSave,SaveManager} from '../src/game/SaveManager';
import type {SaveData} from '../src/game/types';
const store=new Map<string,string>();
Object.assign(globalThis,{localStorage:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>store.set(k,v),removeItem:(k:string)=>store.delete(k)}});
let entered:SaveData|null=null,recap:{id:string}|null=null,finish:(()=>void)|null=null;
const save=createInitialSave('chapter2',false);
SaveManager.saveGame(save);
const engine=Object.assign(Object.create(GameEngine.prototype),{
 chapter:'chapter2',failureCounts:{},activePuzzle:{id:'forest_crossroads'},isReplayMode:false,
 assistedCompletions:[],dialogueController:{reset(){},getCompletedSequences(){return [];}},
 flags:save.flags,inventoryIds:['lantern','matches','test_kept_item'],unlockedChapters:save.unlockedChapters,
 unlockedMemories:['test_kept_memory'],nightmareMode:false,difficulty:'story',
 emitHUD(){},startCutscene(c:{id:string},cb:()=>void){recap=c;finish=cb;},
 loadFromSave(s:SaveData){entered=s;},
});
const skip=()=>engine.skipCurrentLevel();
skip();assert.equal(recap,null,'skip blocked before any failures');
engine.recordFailedPuzzle('forest_crossroads');engine.recordFailedPuzzle('forest_crossroads');
skip();assert.equal(recap,null,'skip blocked after two attempts');
engine.recordFailedPuzzle('forest_crossroads');
assert.equal(SaveManager.loadGame()?.failureCounts?.chapter2,3);
skip();assert.equal((recap as any)?.id,'skip_recap_chapter2');assert.equal(entered,null,'a recap must run first');
assert(finish);(finish as any)();
assert.equal((entered as any)?.chapter,'chapter3');assert.equal((entered as any)?.failureCounts.chapter2,0);
assert((entered as any)?.assistedCompletions.includes('chapter2'));assert((entered as any)?.inventory.includes('test_kept_item'));
assert((entered as any)?.flags.escapedForest);assert(!(entered as any)?.flags.foundMayaPhoto);
assert.equal(SaveManager.loadGame()?.chapter,'chapter3');
console.log('actual GameEngine three-failure skip, persistence, recap, mandatory progress, preserved items: PASS');
