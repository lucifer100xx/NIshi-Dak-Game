import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderPixelRatio, simulationFrame, renderIntervalMs, usesBloom } from '../src/game/PerformanceBudget.ts';

test('slow frames preserve game time with bounded integration steps', () => {
  for (const duration of [1/144, 1/60, 1/30, 0.06, 0.12, 0.19, 0.2]) {
    const f = simulationFrame(duration);
    assert.ok(f.step <= 0.05 + 1e-9);
    assert.ok(f.count <= 4);
    assert.ok(Math.abs(f.step * f.count - duration) < 1e-9);
  }
});
test('large stalls and invalid timestamps cannot advance unbounded simulation', () => {
  assert.equal(simulationFrame(5).duration, 0.2);
  assert.equal(simulationFrame(NaN).duration, 0.001);
  assert.equal(simulationFrame(-1).duration, 0.001);
});
test('CPU fallback limits pixel workload, including high-DPI mobile', () => {
  for (const size of [{width:960,height:540},{width:1920,height:1080},{width:844,height:390}]) {
    const ratio=renderPixelRatio({...size,dpr:3,resolutionScale:1,quality:'low',touch:true,software:true});
    assert.ok(size.width*size.height*ratio*ratio<=230400+1);
    assert.ok(ratio<=0.8);
  }
});
test('balanced quality keeps resolution settings meaningful; high and cinematic stay available', () => {
  const opts={width:1366,height:768,dpr:2,resolutionScale:1,touch:false,software:false} as const;
  const medium=renderPixelRatio({...opts,quality:'medium'});
  const cinematic=renderPixelRatio({...opts,quality:'cinematic'});
  assert.ok(cinematic>medium);
  assert.ok(renderPixelRatio({...opts,quality:'medium',resolutionScale:0.5})<medium);
  assert.ok(!usesBloom('low') && !usesBloom('medium') && usesBloom('high') && usesBloom('cinematic'));
});
test('menu and conservative mobile mode pace renders; desktop gameplay is not artificially capped', () => {
  assert.equal(renderIntervalMs(true,false,60),31);
  assert.equal(renderIntervalMs(false,true,30),31);
  assert.equal(renderIntervalMs(false,true,60),0);
  assert.equal(renderIntervalMs(false,false,60),0);
  assert.equal(renderIntervalMs(false,false,60,true),31);
});

import {visualBlend} from '../src/game/PerformanceBudget.ts';
test('visual fade independent of number of physics substeps',()=>{
 assert(Math.abs(visualBlend(.12,1/60)-.12)<1e-9);
 const one=visualBlend(.12,.1),step=visualBlend(.12,.025);
 assert(Math.abs(one-(1-Math.pow(1-step,4)))<1e-9);
 assert.equal(visualBlend(.12,0),0);assert.equal(visualBlend(.12,NaN),0);
});

import {initialAdaptiveResolution,stepAdaptiveResolution} from '../src/game/PerformanceBudget.ts';
test('auto resolution ignores single stalls and maintains a stable scale at target FPS',()=>{
 let s=initialAdaptiveResolution();
 s=stepAdaptiveResolution(s,4,60).state;
 assert.equal(s.scale,1);
 for(let i=0;i<300;i++)s=stepAdaptiveResolution(s,1/60,60).state;
 assert.equal(s.scale,1);
});
test('sustained slowdown reduces resolution first; low-tier request happens only at the floor',()=>{
 let s=initialAdaptiveResolution(),fallback=false;
 for(let i=0;i<650;i++){const r=stepAdaptiveResolution(s,.06,60);s=r.state;if(r.requestLowTier){fallback=true;assert.equal(s.scale,.65);}}
 assert.equal(s.scale,.65);assert(fallback);
});
test('auto recovery uses sustained headroom, not sudden FPS spikes, and never exceeds 100%',()=>{
 let s={...initialAdaptiveResolution(),scale:.75};
 for(let i=0;i<120;i++)s=stepAdaptiveResolution(s,1/60,60).state;
 assert.equal(s.scale,.75);
 for(let i=0;i<1000;i++)s=stepAdaptiveResolution(s,1/60,60).state;
 assert(s.scale>.75&&s.scale<=1);
});
test('30 FPS mobile target remains stable at ordinary 30 FPS frame times',()=>{
 let s=initialAdaptiveResolution();
 for(let i=0;i<1000;i++)s=stepAdaptiveResolution(s,.034,30).state;
 assert.equal(s.scale,1);
});
