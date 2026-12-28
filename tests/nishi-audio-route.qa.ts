import assert from 'node:assert/strict';
import {AudioManager} from '../src/game/AudioManager';
class Node {
 gain={value:1};frequency={value:0};pan={value:0};type='';buffer:unknown;
 ended=false;started=false;onended:(()=>void)|null=null;connected:Node|null=null;
 connect<T extends Node>(n:T):T {this.connected=n;return n;}
 disconnect(){this.ended=true;}start(){this.started=true;}
}
const audio=new AudioManager() as unknown as {ctx:any;horrorGain:Node;isDucking:boolean;reducedLoudSounds:boolean;playNishiPresence:AudioManager['playNishiPresence']};
const nodes:Node[]=[];const node=()=>{const n=new Node();nodes.push(n);return n;};
audio.horrorGain=new Node();
audio.ctx={state:'running',sampleRate:22050,createBuffer:(_c:number,l:number)=>{const data=new Float32Array(l);return {getChannelData:()=>data};},createBufferSource:node,createBiquadFilter:node,createGain:node,createStereoPanner:node};
audio.playNishiPresence('anklet',-.8,.8);
assert.equal(nodes.length,4);assert(nodes[0].started);assert.equal(nodes[3].pan.value,-.8);
assert.equal(nodes[3].connected,audio.horrorGain);assert(nodes[2].gain.value<=.25);
nodes[0].onended?.();assert(nodes.every(n=>n.ended));
audio.isDucking=true;audio.playNishiPresence('breath',1,1);assert.equal(nodes.length,4);
audio.isDucking=false;audio.reducedLoudSounds=true;audio.playNishiPresence('knock',2,1);
assert.equal(nodes[7].pan.value,1);assert(nodes[6].gain.value<=.14);
audio.ctx.state='suspended';audio.playNishiPresence('breath',0,.8);assert.equal(nodes.length,8);
console.log('Actual AudioManager routing: positional cue, ducking, reduced volume, suspended silence, cleanup passed');
