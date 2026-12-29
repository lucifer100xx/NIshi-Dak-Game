import assert from 'node:assert/strict';
import {test} from 'node:test';
import {AMBIENT_INSPECTIONS,closestOptionalInspection} from '../src/game/AmbientDiscovery.ts';
test('eight authored optional locations require proximity, chapter, safety and first visit',()=>{
 const seen=new Set<string>();
 assert.equal(new Set(AMBIENT_INSPECTIONS.map(d=>d.id)).size,8);
 for(const d of AMBIENT_INSPECTIONS){
  assert(d.label.bn&&d.label.en&&d.note.bn&&d.note.en);
  assert.equal(closestOptionalInspection(d.chapter,d.x,d.z,seen,false)?.id,d.id);
  assert.equal(closestOptionalInspection(d.chapter,d.x,d.z,seen,true),null);
  assert.equal(closestOptionalInspection(d.chapter,d.x+100,d.z,seen,false),null);
  assert.equal(closestOptionalInspection('prologue',d.x,d.z,seen,false),null);
  seen.add(d.id);assert.equal(closestOptionalInspection(d.chapter,d.x,d.z,seen,false),null);
 }
});
