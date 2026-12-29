import assert from 'node:assert/strict';
import {test} from 'node:test';
import {synthesizeNishiCue,NISHI_CUE_DURATIONS} from '../src/game/HorrorSfx.ts';
test('original horror cues are bounded, distinct, tapered and audible',()=>{
 const cues=['anklet','breath','knock','echo'] as const;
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
test('echo footsteps are two bounded impacts with a quiet separation',()=>{
 const rate=44100,wave=synthesizeNishiCue('echo',rate);
 const rms=(a:number,b:number)=>{let sum=0,n=0;for(let i=Math.floor(a*rate);i<Math.floor(b*rate);i++){sum+=wave[i]*wave[i];n++;}return Math.sqrt(sum/n);};
 assert(rms(.09,.18)>.03);assert(rms(.53,.63)>.02);
 assert(rms(.38,.47)<.0001);
});
