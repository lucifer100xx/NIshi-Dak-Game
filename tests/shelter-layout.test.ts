import assert from 'node:assert/strict';
import {test} from 'node:test';
import {GUIDE_SHELTERS} from '../src/game/ShelterLayout.ts';
test('visible shelter placements cover each chase chapter and avoid bridge spans',()=>{
 assert(GUIDE_SHELTERS.chapter2!.length>=5);
 assert(GUIDE_SHELTERS.chapter3!.length>=3);
 assert(GUIDE_SHELTERS.chapter4!.length>=5);
 assert(GUIDE_SHELTERS.chapter5!.length>=4);
 assert(GUIDE_SHELTERS.chapter6!.length>=6);
 for(const x of GUIDE_SHELTERS.chapter2!)assert(x<82||x>94);
 for(const x of GUIDE_SHELTERS.chapter3!)assert(x<47||x>67);
 for(const x of GUIDE_SHELTERS.chapter6!)assert(x<46||x>58);
 for(const xs of Object.values(GUIDE_SHELTERS))assert.equal(new Set(xs).size,xs.length);
});
