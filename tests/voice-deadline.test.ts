import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withVoiceDeadline } from '../src/voice/VoiceDeadline.ts';
test('voice deadline aborts hanging fetch and ignores late resolution',async()=>{
 let resolve!:(v:string)=>void;let signal!:AbortSignal;
 const result=await withVoiceDeadline<string>((s)=>{signal=s;return new Promise(r=>{resolve=r;});},15);
 assert.equal(result,null);assert.equal(signal.aborted,true);
 resolve('late');
 assert.equal(await withVoiceDeadline(async()=> 'ok',100),'ok');
 assert.equal(await withVoiceDeadline(async()=>{throw new Error('offline')},100),null);
});
