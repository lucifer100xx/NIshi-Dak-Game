import assert from 'node:assert/strict';
import {test} from 'node:test';
import {synthesizeNishiCue,NISHI_CUE_DURATIONS} from '../src/game/HorrorSfx.ts';
test('original horror cues are bounded, distinct, tapered and audible',()=>{
 const cues=['anklet','breath','knock'] as const;
 for(const rate of [22050,44100,48000]){
   const samples=cues.map(kind=>synthesizeNishiCue(kind,rate));
   samples.forEach((wave,i)=>{
     assert.equal(wave.length,Math.ceil(NISHI_CUE_DURATIONS[cues[i]]*rate));
     assert.equal(wave[0],0); assert.equal(wave[wave.length-1],0);
     let max=0,square=0;for(const x of wave){assert(Number.isFinite(x));max=Math.max(max,Math.abs(x));square+=x*x;}
     assert(max<=.83&&max>.1);assert(Math.sqrt(square/wave.length)>.015);
   });
   assert.notDeepEqual(samples[0].slice(0,4000),samples[1].slice(0,4000));
 }
});
