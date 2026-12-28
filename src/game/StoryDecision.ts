import type {EndingType,StoryFlags} from './types';
/** The canonical secret ending is gated on all five required evidence flags. */
export function completeEvidence(flags:Pick<StoryFlags,'foundMayaPhoto'|'foundMayaBracelet'|'foundMissingRecords'|'foundMayaFinalDiary'|'foundZamindarChronicle'>):boolean{
 return flags.foundMayaPhoto&&flags.foundMayaBracelet&&flags.foundMissingRecords&&flags.foundMayaFinalDiary&&flags.foundZamindarChronicle;
}
export function endingForChoice(choice:string,evidence:boolean):EndingType|null{
 if(choice==='truth')return evidence?'secret':null;
 if(choice==='reject')return 'good';
 if(choice==='follow')return 'bad';
 return null;
}
