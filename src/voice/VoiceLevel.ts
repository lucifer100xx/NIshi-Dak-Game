export interface VoiceLevels { rms:number; peak:number }
const levelsCache=new WeakMap<object,VoiceLevels>();
/** Measure decoded PCM once. No extra decode, resampling or source is created. */
export function measureVoiceLevels(buffer: Pick<AudioBuffer,'numberOfChannels'|'getChannelData'>):VoiceLevels{
 if(!buffer||typeof buffer.getChannelData!=='function'||!Number.isFinite(buffer.numberOfChannels)||buffer.numberOfChannels<1)return {rms:0,peak:0};
 const saved=levelsCache.get(buffer);if(saved)return saved;
 let peak=0,squares=0,count=0;
 for(let c=0;c<buffer.numberOfChannels;c++){
  const pcm=buffer.getChannelData(c);
  for(let i=0;i<pcm.length;i++){const value=pcm[i];if(!Number.isFinite(value))continue;const a=Math.abs(value);peak=Math.max(peak,a);squares+=value*value;count++;}
 }
 const result={rms:count?Math.sqrt(squares/count):0,peak};
 levelsCache.set(buffer,result);return result;
}
/** Restore headroom on exceptionally quiet supernatural spoken assets while retaining a
 * whisper's dynamics. Already audible recordings stay unchanged. Silence is not amplified. */
export function nishiVoiceGain(levels:VoiceLevels,comfortable:boolean):number{
 const {rms,peak}=levels;
 if(!Number.isFinite(rms)||!Number.isFinite(peak)||rms<.001||peak<.008)return 1;
 const targetRms=comfortable?.038:.056,peakCeiling=comfortable?.32:.55,maxGain=comfortable?1.6:3.5;
 return Math.max(1,Math.min(maxGain,targetRms/rms,peakCeiling/peak));
}
