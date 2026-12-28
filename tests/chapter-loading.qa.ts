// Real GameEngine loading entry point, with deterministic render and asset seams.
import assert from 'node:assert/strict';
import { GameEngine } from '../src/game/GameEngine';
import { AssetManager } from '../src/assets/AssetManager';
import { createInitialSave } from '../src/game/SaveManager';
import type { ChapterId, SaveData } from '../src/game/types';

const defer = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(r => { resolve = r; });
  return { promise, resolve };
};
const tick = () => new Promise<void>(resolve => setImmediate(resolve));
const mgr = AssetManager.getInstance();
const originalPreload = mgr.preloadChapterAssets;
const originalDispose = mgr.disposeUnusedChapterAssets;
const savedFetch = globalThis.fetch;
const frames: (() => void)[] = [];
Object.assign(globalThis, { requestAnimationFrame: (fn:()=>void) => { frames.push(fn); return frames.length; } });
const flushFrames = () => { for (const cb of frames.splice(0)) cb(); };
const loads: ChapterId[] = [];
const engine = Object.assign(Object.create(GameEngine.prototype), {
  chapterLoadTicket: 0, disposed: false, textures: null, gameState: 'MENU',
  emitHUD(){},
  loadFromSave(save: SaveData) { this.chapterLoadTicket++; loads.push(save.chapter); this.gameState = 'PLAYING'; },
});
try {
  mgr.disposeUnusedChapterAssets=()=>{};
  let pending = defer<void>();
  let staleProgress: ((loaded:number,total:number)=>void)|undefined;
  mgr.preloadChapterAssets = async (chapter, progress) => {
    if (chapter === 'chapter2') {
      staleProgress=progress;
      await pending.promise;
    } else progress?.(1,1);
  };
  engine.loadFromSaveWithScreen(createInitialSave('chapter2'),false);
  await tick();
  engine.loadFromSaveWithScreen(createInitialSave('chapter3'),false);
  await tick();
  flushFrames();
  staleProgress?.(0,1);
  pending.resolve(); await tick(); flushFrames();
  assert.deepEqual(loads,['chapter3'],'superseded chapter cannot overwrite new scene');
  assert.equal(engine.loadingProgress,null,'late progress cannot restore loading overlay');
  // A load ready to paint must also be invalidated by returning to menu.
  engine.loadFromSaveWithScreen(createInitialSave('chapter4'),false);
  await tick(); assert.equal(frames.length,1);
  engine.loadMenuScene();
  flushFrames(); assert.deepEqual(loads,['chapter3']);
  // Rejection falls back to the existing built-in scene instead of stranding the player.
  mgr.preloadChapterAssets = async () => {throw new Error('offline');};
  engine.loadFromSaveWithScreen(createInitialSave('chapter4'),false);
  await tick(); assert.match(engine.loadingProgress.stage.en,/built-in assets/);
  flushFrames(); assert.deepEqual(loads,['chapter3','chapter4']);
  // A never-settling optional GLTF preload may not block the chapter forever.
  pending=defer<void>();
  mgr.preloadChapterAssets = async (_,progress)=>{staleProgress=progress;await pending.promise;};
  engine.loadFromSaveWithScreen(createInitialSave('chapter5'),false);
  await new Promise(resolve=>setTimeout(resolve,6650));
  assert.match(engine.loadingProgress.stage.en,/built-in assets/);
  flushFrames(); staleProgress?.(1,1); pending.resolve(); await tick(); flushFrames();
  assert.deepEqual(loads,['chapter3','chapter4','chapter5']);
  assert.equal(engine.loadingProgress,null);
  // Test real AssetManager fetch recovery, including abort of both hung requests.
  const signals:AbortSignal[]=[];
  globalThis.fetch=((_url: string, options: RequestInit)=>{
    signals.push(options.signal!); return new Promise(()=>{});
  }) as typeof fetch;
  assert.equal(await mgr.loadManifest(),null);
  assert.equal(signals.length,2); assert(signals.every(s=>s.aborted));
  const before=signals.length;
  assert.equal(await mgr.loadManifest(),null); assert.equal(signals.length,before,'bounded reconnect backoff');
  // Simulate time after the backoff; an actual retry merges both available manifests.
  (mgr as any).manifestRetryAt=Date.now()-1;
  globalThis.fetch=(async (url:string)=>new Response(JSON.stringify(
    url.includes('v54-assets')?{version:'5.6',directories:{},assets:{one:{id:'one',category:'prop',path:'assets/one.glb',status:'procedural_v56'}}}
      :{assets:[{id:'two',category:'props',status:'procedural_upgraded',recommendedFilename:'assets/two.glb'}],directories:{}}
  ))) as typeof fetch;
  const manifest=await mgr.loadManifest();
  assert.deepEqual(manifest?.assets.map(a=>a.id),['one','two']);
  console.log('chapter loading: stale requests, menu cancellation, rejection and hung preload fallback, manifest timeout/backoff/reconnect PASS');
} finally {
  mgr.preloadChapterAssets=originalPreload;mgr.disposeUnusedChapterAssets=originalDispose;globalThis.fetch=savedFetch;
}
