// Original non-musical environmental threat cues, generated locally.
// Stable independent waveforms are deliberately bounded rather than loud jumpscares.
export type NishiPresenceCue = 'anklet' | 'breath' | 'knock' | 'echo';
export const NISHI_CUE_DURATIONS: Record<NishiPresenceCue, number> = {anklet:1.45,breath:1.1,knock:1.25,echo:1.05};
export function synthesizeNishiCue(kind:NishiPresenceCue, sampleRate:number):Float32Array {
  const len = Math.ceil(NISHI_CUE_DURATIONS[kind]*sampleRate), wave = new Float32Array(len);
  let seed=kind==='anklet'?9271:kind==='breath'?6151:913;
  let smooth=0;
  for(let i=0;i<len;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const noise=seed/2147483648-1,t=i/sampleRate;
    smooth+=.045*(noise-smooth);
    let v=0;
    if(kind==='anklet'){
      for(const at of [0.06,.31,.62]){
        const x=t-at;
        if(x>=0) {
          const env=Math.min(1,x/.008)*Math.exp(-x*10);
          v+=env*(.28*Math.sin(2*Math.PI*1727*x)+.19*Math.sin(2*Math.PI*2711*x)+.12*Math.sin(2*Math.PI*3493*x)+.16*noise);
        }
      }
    } else if(kind==='breath'){
      const env=Math.pow(Math.sin(Math.PI*t/NISHI_CUE_DURATIONS.breath),1.7);
      v=env*(.65*(noise-smooth)*(.55+.35*Math.sin(t*13))+.15*Math.sin(2*Math.PI*(81*t-11*t*t)));
    } else if(kind==='echo'){
      // Two separated moist impacts, with a low thump and short water texture.
      for(const at of [.08,.52]){
        const x=t-at;
        if(x>=0&&x<.28){
          const env=Math.min(1,x/.012)*Math.exp(-x*16)*(1-x/.28);
          const level=at<.2?1:.70;
          v+=level*env*(.44*Math.sin(2*Math.PI*(110*x-125*x*x))+.36*(noise-smooth)+.22*smooth);
        }
      }
    } else {
      for(const at of [.05,.29,.8]){
        const x=t-at;
        if(x>=0){
          const env=Math.min(1,x/.006)*Math.exp(-x*23);
          v+=env*(.39*Math.sin(2*Math.PI*135*x)+.33*smooth+.17*noise);
        }
      }
    }
    const fade=Math.min(1,i/(sampleRate*.02),(len-i-1)/(sampleRate*.055));
    wave[i]=Math.max(-.82,Math.min(.82,v))*Math.max(0,fade);
  }
  wave[0]=0;wave[len-1]=0;
  return wave;
}
