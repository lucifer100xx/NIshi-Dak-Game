import type {ChapterId} from './types';
// Visible cover placed on dry land, outside road blockers and narrow bridge spans.
export const GUIDE_SHELTERS:Partial<Record<ChapterId,readonly number[]>>={
 chapter2:[-29,-5,59.5,75,97],
 chapter3:[-24,-17,71],
 chapter4:[-27,2,27,73,91],
 chapter5:[-16,15,52,83],
 chapter6:[-27,5,21,40,63,72],
};
