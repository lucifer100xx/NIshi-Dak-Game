// Test checkpoint spawn and the actual GameEngine's chapter transition / continued save boundaries.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {GameEngine} from '../src/game/GameEngine';
import {checkpointSpawn,createInitialSave,continueCampaignSave,restartCampaignSave,SaveManager} from '../src/game/SaveManager';
import {completeEvidence} from '../src/game/StoryDecision';
import type {SaveData} from '../src/game/types';
const store=new Map<string,string>();
Object.assign(globalThis,{localStorage:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>store.set(k,v),removeItem:(k:string)=>store.delete(k)}});
const cp=createInitialSave('chapter2',false);
cp.checkpointId='chapter2_chase_start';cp.playerX=71;cp.playerZ=-.6;
assert.deepEqual(checkpointSpawn(cp,{x:-38,z:0}),{x:71,z:-.6});
assert.deepEqual(checkpointSpawn({...cp,checkpointId:'chapter2_start'},{x:-38,z:0}),{x:-38,z:0});
const save=createInitialSave('chapter5',false);
save.checkpointId='chapter5_complete';save.difficulty='story';save.flags.foundMissingRecords=false;save.flags.foundMayaPhoto=false;
save.flags.foundMayaFinalDiary=true;save.flags.foundZamindarChronicle=false;save.flags.escapedMansion=true;save.flags.answeredNishiCount=4;
save.inventory=['lantern','matches','maya_final_diary'];save.failureCounts={chapter4:3};save.assistedCompletions=['chapter4'];save.unlockedMemories=['memory1'];save.completedDialogueIds=['dialogue1'];
const next=continueCampaignSave(save,'chapter6');
assert(!completeEvidence(next.flags),'chapter progression cannot grant missing evidence');assert.equal(next.flags.answeredNishiCount,4);
assert.deepEqual(next.inventory,save.inventory);assert.deepEqual(next.failureCounts,save.failureCounts);assert.deepEqual(next.assistedCompletions,save.assistedCompletions);
assert.deepEqual(next.unlockedMemories,save.unlockedMemories);assert.deepEqual(next.completedDialogueIds,save.completedDialogueIds);assert.equal(next.difficulty,'story');
const restarted=restartCampaignSave(next);
assert(!completeEvidence(restarted.flags));assert.equal(restarted.flags.answeredNishiCount,4);assert.deepEqual(restarted.failureCounts,next.failureCounts);
assert(restarted.inventory.includes('maya_final_diary')&&!restarted.inventory.includes('zamindar_chronicle'));
let entered:SaveData|null=null,recap:any=null,finish:(()=>void)|null=null;
const engine=Object.assign(Object.create(GameEngine.prototype),{
 chapter:'chapter5',gameState:'CHAPTER_COMPLETE',nightmareMode:false,difficulty:'story',
 flags:save.flags,isReplayMode:false,player:{position:new THREE.Vector3(97,0,0),stamina:75},lantern:{fuel:50,isOn:true},fear:{value:12},
 inventoryIds:save.inventory,clues:[],unlockedChapters:save.unlockedChapters,assistedCompletions:save.assistedCompletions,
 unlockedMemories:save.unlockedMemories,failureCounts:save.failureCounts,dialogueController:{getCompletedSequences:()=>save.completedDialogueIds,reset(){}},
 currentOutfit:'exploration',wetness:0,dirtWear:0,umbrellaAvailable:true,umbrellaState:'stowed',backpackState:'worn',
 audio:{init(){}},loadFromSaveWithScreen(s:SaveData){entered=s;},loadFromSave(s:SaveData){entered=s;},
 startCutscene(d:any,cb:()=>void){recap=d;finish=cb;},emitHUD(){},showNotification(){},
});
engine.continueChapter('chapter6');assert.equal((entered as any)?.chapter,'chapter6');assert(!completeEvidence((entered as any).flags));
assert.equal(SaveManager.loadGame()?.chapter,'chapter6');assert.equal(SaveManager.loadGame()?.flags.answeredNishiCount,4);
engine.restartChapter();assert.equal((entered as any)?.chapter,'chapter5');assert.equal((entered as any).flags.foundMayaPhoto,false);assert.equal((entered as any).flags.foundMayaFinalDiary,false);assert.equal((entered as any).flags.answeredNishiCount,4);
SaveManager.saveGame(save);engine.continueGame();assert.equal((entered as any)?.chapter,'chapter6','resuming completed chapter advances rather than softlock');
const primary=SaveManager.loadGame();assert(primary);
engine.isReplayMode=true;engine.continueChapter('chapter6');assert.deepEqual(SaveManager.loadGame(),primary,'replay progression never rewrites primary save');
// Final chapter skip specifically retains choice and real evidence; no automatic secret ending.
engine.isReplayMode=false;engine.chapter='chapter6';engine.flags={...next.flags};engine.failureCounts={chapter6:3};
engine.assistedCompletions=['chapter4'];engine.unlockedMemories=['memory1'];engine.skipCurrentLevel();
assert.equal(recap.id,'skip_recap_chapter6');assert(finish);(finish as ()=>void)();
const skipped=SaveManager.loadGame()!;assert.equal(skipped.checkpointId,'chapter6_banyan_assisted');
assert(skipped.flags.passedFinalIllusion);assert.equal(skipped.flags.finalChoice,'none');
assert(!completeEvidence(skipped.flags));assert.equal(skipped.difficulty,'story');assert.equal(skipped.failureCounts?.chapter6,0);
assert(skipped.assistedCompletions?.includes('chapter6'));assert.deepEqual(skipped.completedDialogueIds,['dialogue1']);
console.log('checkpoint coordinates, live chapter continuation, save/replay isolation, final skip evidence/choice persistence: PASS');
