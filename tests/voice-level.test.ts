import assert from 'node:assert/strict';
import {test} from 'node:test';
import {measureVoiceLevels,nishiVoiceGain} from '../src/voice/VoiceLevel.ts';
test('quiet Nishi recording receives bounded gain without clipping original PCM',()=>{
 const measured={rms:10**(-37.8/20),peak:10**(-16.7/20)};
 const gain=nishiVoiceGain(measured,false);
 assert(gain>3&&gain<=3.5);assert(measured.peak*gain<=.55+1e-6);
 assert(20*Math.log10(gain)>9);
 assert(nishiVoiceGain(measured,true)<=1.6);
});
test('voices with healthy RMS, high peak or silence are not boosted irresponsibly',()=>{
 assert.equal(nishiVoiceGain({rms:.12,peak:.8},false),1);
 assert.equal(nishiVoiceGain({rms:0,peak:0},false),1);
 assert.equal(nishiVoiceGain({rms:.0001,peak:.0005},false),1);
 assert(nishiVoiceGain({rms:.01,peak:.4},false)<=1.375);
});
test('measure exact PCM peak and RMS, then reuse cached measurements',()=>{
 let reads=0;
 const buffer={numberOfChannels:1,getChannelData(){reads++;return new Float32Array([.1,-.2,0,.3]);}};
 const levels=measureVoiceLevels(buffer);
 assert(Math.abs(levels.peak-.3)<1e-6);assert(Math.abs(levels.rms-Math.sqrt(.14/4))<1e-6);
 assert.deepEqual(measureVoiceLevels(buffer),levels);assert.equal(reads,1);
});
