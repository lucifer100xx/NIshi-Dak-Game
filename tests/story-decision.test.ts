import assert from 'node:assert/strict';
import {test} from 'node:test';
import {completeEvidence,endingForChoice} from '../src/game/StoryDecision.ts';
test('canonical ending requires all five pieces of evidence; invalid choice cannot silently trigger bad ending',()=>{
 const f={foundMayaPhoto:true,foundMayaBracelet:true,foundMissingRecords:true,foundMayaFinalDiary:true,foundZamindarChronicle:true};
 assert(completeEvidence(f));
 for(const key of Object.keys(f) as (keyof typeof f)[]){assert(!completeEvidence({...f,[key]:false}));assert.equal(endingForChoice('truth',false),null)}
 assert.equal(endingForChoice('truth',true),'secret');
 assert.equal(endingForChoice('reject',false),'good');
 assert.equal(endingForChoice('follow',true),'bad');
 assert.equal(endingForChoice('unknown',true),null);
});
