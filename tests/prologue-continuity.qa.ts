// Actual prologue interaction, dialogue and checkpoint transition logic (renderer mocked).
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GameEngine } from '../src/game/GameEngine';
import { DialogueController } from '../src/game/DialogueController';
import { createInitialSave, SaveManager } from '../src/game/SaveManager';
import type { SaveData } from '../src/game/types';
const data=new Map<string,string>();
Object.assign(globalThis,{localStorage:{
 getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>data.set(k,v),removeItem:(k:string)=>data.delete(k)
}});
const initial=createInitialSave('prologue');initial.flags.boatArrivalCompleted=true;initial.flags.spokeToBoatman=true;
initial.checkpointId='prologue_ghat_arrival';initial.difficulty='story';SaveManager.saveGame(initial);
let entered: SaveData|undefined;
const voice={stopMain(){},stopAll(){},preloadLine(){},findEntry(){return null;},play:async()=>false};
const dialogue=new DialogueController(voice as any,()=>0);
const engine=Object.assign(Object.create(GameEngine.prototype),{
 chapter:'prologue',gameState:'PLAYING',nightmareMode:false,difficulty:'story',flags:{...initial.flags},
 isReplayMode:false,player:{position:new THREE.Vector3(62,0,0),stamina:80,triggerInteractAnim(){}},
 lantern:{fuel:100,isOn:false},fear:{value:6},inventoryIds:['grandmother_letter'],clues:[],
 unlockedChapters:['prologue'],failureCounts:{},assistedCompletions:[],unlockedMemories:[],
 currentOutfit:'arrival',wetness:.1,dirtWear:0,umbrellaAvailable:true,umbrellaState:'stowed',backpackState:'worn',
 dialogueController:dialogue,voiceEngine:voice,input:{clearAll(){}},audio:{init(){},playPickup(){}},
 emitHUD(){},showNotification(){},playCutsceneNarration(){},
 loadFromSaveWithScreen(s:SaveData){entered=s;}
});
engine.handleInteract('prologue_dadi');
assert(dialogue.isBlocking());assert.equal(engine.flags.spokeToDadi,false);
assert.equal(SaveManager.loadGame()?.checkpointId,'prologue_ghat_arrival','warning not marked done prematurely');
assert(!SaveManager.loadProfile().chaptersCompleted.includes('prologue'));
engine.skipDialogue();
assert.equal(engine.gameState,'CUTSCENE');assert.equal(engine.activeCutscene.id,'title_card_to_ch1');
assert.equal(SaveManager.loadGame()?.checkpointId,'prologue_complete');
assert(SaveManager.loadGame()?.completedDialogueIds?.includes('prologue_dadi_warning'));
assert(SaveManager.loadProfile().chaptersCompleted.includes('prologue'));
const completion=SaveManager.loadGame()!;
engine.skipCutscene();
assert.equal(entered?.chapter,'chapter1');assert.equal(entered?.difficulty,'story');
assert(entered?.flags.spokeToDadi);assert(entered?.completedDialogueIds?.includes('prologue_dadi_warning'));
assert.deepEqual(entered?.inventory,['grandmother_letter']);
SaveManager.saveGame(completion);engine.continueGame();
assert.equal(entered?.chapter,'chapter1','refresh mid-title-card resumes at Chapter 1');
const primary=SaveManager.loadGame();
engine.isReplayMode=true;engine.chapter='prologue';engine.gameState='PLAYING';engine.flags={...initial.flags};
dialogue.reset(false);engine.handleInteract('prologue_dadi');
for(let i=0;i<160&&engine.gameState==='PLAYING';i++)dialogue.update(.25);
assert.equal(engine.gameState,'CUTSCENE','natural subtitle completion reaches title card');
engine.skipCutscene();
assert.deepEqual(SaveManager.loadGame(),primary,'prologue replay cannot replace campaign save');
console.log('prologue Dadi warning, skip, durable title-card checkpoint, Continue, replay isolation PASS');
