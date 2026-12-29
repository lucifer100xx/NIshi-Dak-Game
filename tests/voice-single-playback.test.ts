import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AudioManager } from '../src/game/AudioManager.ts';
import { VoiceAudioEngine } from '../src/voice/VoiceAudioEngine.ts';
import { VoiceRequestGate } from '../src/voice/VoiceRequestGate.ts';
import { DialogueController } from '../src/game/DialogueController.ts';
import type { VoiceManifestEntry } from '../src/voice/voiceTypes.ts';

const defer = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => { resolve = r; });
  return { promise, resolve };
};
const tick = () => new Promise<void>((resolve) => setImmediate(resolve));
async function until(predicate: () => boolean) {
  for (let i = 0; i < 40 && !predicate(); i++) await tick();
  assert.ok(predicate(), 'condition did not become true');
}

class MockNode {
  gain = { value: 1 };
  frequency = { value: 0 };
  Q = { value: 0 };
  playbackRate = { value: 1 };
  detune = { value: 0 };
  pan = { value: 0 };
  onended: (() => void) | null = null;
  buffer: unknown;
  started = false;
  stopped = false;
  connect<T>(node: T): T { return node; }
  disconnect(): void {}
  start(): void { this.started = true; }
  stop(): void { this.stopped = true; }
}

function harness(entries: VoiceManifestEntry[]) {
  const sources: MockNode[] = [];
  const gains: MockNode[] = [];
  const decodes = new Map<number, ReturnType<typeof defer<AudioBuffer>>>();
  let resumeCount = 0;
  const ctx = {
    state: 'running', currentTime: 0, sampleRate: 1000,
    async resume() { resumeCount++; this.state = 'running'; },
    async suspend() { this.state = 'suspended'; },
    createGain: () => {const gain=new MockNode();gains.push(gain);return gain;},
    createBiquadFilter: () => new MockNode(),
    createStereoPanner: () => new MockNode(),
    createConvolver: () => new MockNode(),
    createOscillator: () => new MockNode(),
    createAnalyser: () => new MockNode(),
    createBuffer: (_channels: number, length: number, sampleRate: number) => ({
      sampleRate, getChannelData: () => new Float32Array(length),
    }),
    createBufferSource: () => { const s = new MockNode(); sources.push(s); return s; },
    decodeAudioData: (buffer: ArrayBuffer) => {
      const id = new Uint8Array(buffer)[0];
      const d = defer<AudioBuffer>();
      decodes.set(id, d);
      return d.promise;
    },
  };
  const bus = new MockNode();
  const audio = {
    getContext: () => ctx, getVoiceGain: () => bus, getWhisperGain: () => bus,
    setDucking: () => {}, playSubtitleCue: () => {},
  } as unknown as AudioManager;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string) => {
    if (url.endsWith('voice-manifest.json')) return new Response(JSON.stringify({ entries }));
    const data = new Uint8Array(512);
    data[0] = Number(url.match(/(\d+)\.mp3$/)?.[1]);
    return new Response(data);
  }) as typeof fetch;
  const engine = new VoiceAudioEngine(audio);
  const decode = (id: number,buffer?:AudioBuffer) => {
    const d = decodes.get(id);
    assert.ok(d);
    d.resolve(buffer??({ duration: 3 } as AudioBuffer));
  };
  return {
    engine, sources, gains, decodes, decode, ctx,
    activeCount: () => sources.filter((s) => s.started && !s.stopped).length,
    resumes: () => resumeCount,
    restore: () => { engine.dispose(); globalThis.fetch = originalFetch; },
  };
}
function entry(id: number, preset = 'normal_human', generated = true): VoiceManifestEntry {
  return {
    id: String(id), textBn: 'সংলাপ ' + id, speaker: 'arif',
    audioPath: '/audio/' + id + '.mp3', status: generated ? 'generated' : 'pending',
    chapter: 'global', speakingSpeed: 1, spatial: { pan: 0 }, horrorPreset: preset,
    priority: 'story',
  } as VoiceManifestEntry;
}

test('request lease suppresses duplicate and lower-priority ambient voices', () => {
  const gate = new VoiceRequestGate();
  const first = gate.begin('one', 'story')!;
  assert.equal(gate.begin('one', 'story'), null);
  assert.equal(gate.begin('two', 'ambient'), null);
  const next = gate.begin('two', 'cinematic')!;
  assert.ok(!gate.isCurrent(first));
  gate.finish(first);
  assert.ok(gate.isCurrent(next));
  gate.cancel();
  assert.ok(!gate.isCurrent(next));
});

test('out-of-order decoding, repeated triggers and ambient requests cannot overlap', async () => {
  const h = harness([entry(1), entry(2), entry(3)]);
  try {
    const old = h.engine.play({ id: '1', priority: 'story' });
    await until(() => h.decodes.has(1));
    assert.equal(await h.engine.play({ id: '1', priority: 'story' }), false);
    assert.equal(await h.engine.play({ id: '3', priority: 'ambient' }), false);
    const next = h.engine.play({ id: '2', priority: 'story' });
    await until(() => h.decodes.has(2));
    h.decode(2);
    assert.equal(await next, true);
    h.decode(1);
    assert.equal(await old, false);
    assert.equal(h.sources.length, 1);
    assert.equal(h.activeCount(), 1);
  } finally { h.restore(); }
});

test('skip/reset invalidate in-flight audio: delayed recording never starts', async () => {
  const h = harness([entry(1)]);
  try {
    const pending = h.engine.play({ id: '1', priority: 'story' });
    await until(() => h.decodes.has(1));
    assert.ok(h.engine.isMainSpeaking());
    h.engine.stopMain();
    h.decode(1);
    assert.equal(await pending, false);
    assert.equal(h.activeCount(), 0);
    assert.ok(!h.engine.isMainSpeaking());
    // Explicit replay after stop is allowed.
    assert.equal(await h.engine.play({ id: '1' }), true);
    h.engine.stopAll();
    assert.equal(h.activeCount(), 0);
  } finally { h.restore(); }
});

test('story request stops currently speaking ambient voice before decode completes', async () => {
  const h = harness([entry(1), entry(2)]);
  try {
    const ambient = h.engine.play({ id: '1', priority: 'ambient' });
    await until(() => h.decodes.has(1)); h.decode(1); await ambient;
    assert.equal(h.activeCount(), 1);
    const story = h.engine.play({ id: '2', priority: 'story' });
    await until(() => h.decodes.has(2));
    assert.equal(h.activeCount(), 0);
    h.decode(2); assert.equal(await story, true);
    assert.equal(h.activeCount(), 1);
  } finally { h.restore(); }
});

test('pause during asynchronous decoding never resumes or audibly starts the audio context', async () => {
  const h = harness([entry(1)]);
  try {
    const pending = h.engine.play({ id: '1', priority: 'story' });
    await until(() => h.decodes.has(1));
    h.engine.pause();
    const before = h.resumes();
    h.decode(1);
    assert.equal(await pending, true);
    assert.equal(h.ctx.state, 'suspended');
    assert.equal(h.resumes(), before);
    assert.ok(h.engine.getMainPlaybackState().paused);
    h.engine.resume();
    assert.equal(h.ctx.state, 'running');
    assert.equal(h.activeCount(), 1);
  } finally { h.restore(); }
});

test('all supernatural effects use exactly one speech source, never delayed duplicate buffers', async () => {
  const presets = ['nishi_mimic', 'nishi_stalker', 'nishi_wraith', 'final_encounter',
    'bamboo_whisper', 'supernatural_imitation', 'pond_reflection'];
  const h = harness(presets.map((preset, i) => entry(i + 1, preset)));
  try {
    for (let i = 0; i < presets.length; i++) {
      const id = i + 1;
      const pending = h.engine.play({ id: String(id) });
      await until(() => h.decodes.has(id));
      h.decode(id);
      assert.equal(await pending, true);
      assert.equal(h.sources.length, id, presets[i] + ' must only create one buffer source');
      assert.equal(h.activeCount(), 1);
    }
  } finally { h.restore(); }
});

test('recorded and Bengali TTS replace one another, never speak simultaneously', async () => {
  const h = harness([entry(1), entry(2, 'normal_human', false)]);
  const savedWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const savedUtterance = Object.getOwnPropertyDescriptor(globalThis, 'SpeechSynthesisUtterance');
  let speechActive = false, speechStarts = 0;
  const synth = {
    getVoices: () => [{ lang: 'bn-BD', name: 'Test Bengali Voice' }],
    addEventListener: () => {}, cancel: () => { speechActive = false; },
    speak: () => { speechActive = true; speechStarts++; }, pause: () => {}, resume: () => {},
  };
  class MockUtterance { text: string; constructor(text: string) { this.text = text; } }
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { speechSynthesis: synth } });
  Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', { configurable: true, value: MockUtterance });
  try {
    const recording = h.engine.play({ id: '1' });
    await until(() => h.decodes.has(1)); h.decode(1); await recording;
    assert.equal(h.activeCount(), 1);
    assert.equal(await h.engine.play({ id: '2', textBn: 'সংলাপ 2' }), true);
    assert.equal(h.activeCount(), 0); assert.equal(speechActive, true);
    assert.equal(await h.engine.play({ id: '2', textBn: 'সংলাপ 2' }), false);
    assert.equal(speechStarts, 1);
    assert.equal(await h.engine.play({ id: '1' }), true);
    assert.equal(speechActive, false); assert.equal(h.activeCount(), 1);
  } finally {
    h.restore();
    if (savedWindow) Object.defineProperty(globalThis, 'window', savedWindow); else delete (globalThis as any).window;
    if (savedUtterance) Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', savedUtterance); else delete (globalThis as any).SpeechSynthesisUtterance;
  }
});

test('dialogue controller ignores duplicate rapid enqueue and pauses while loading', async () => {
  const h = harness([entry(1)]);
  try {
    const d = new DialogueController(h.engine, () => 1);
    const line = { id: '1', speaker: { bn: 'আরিফ', en: 'Arif' }, text: { bn: 'সংলাপ 1', en: 'Line 1' } };
    d.enqueue({ lines: [line], mode: 'ambient', chapter: 'chapter1' });
    d.enqueue({ lines: [line], mode: 'ambient', chapter: 'chapter1' });
    await until(() => h.decodes.has(1));
    d.pause();
    h.decode(1);
    await until(() => h.engine.getMainPlaybackState().active);
    assert.ok(h.engine.getMainPlaybackState().paused);
    d.resume();
    d.skipLine();
    assert.equal(h.activeCount(), 0);
    assert.equal(d.getCurrentLine(), null);
  } finally { h.restore(); }
});

test('resuming before decode finishes keeps subtitle clock in loading, not a premature reading timer', async () => {
  const h = harness([entry(1)]);
  try {
    const d = new DialogueController(h.engine, () => 1);
    const line = { id: '1', speaker: { bn: 'আরিফ', en: 'Arif' }, text: { bn: 'সংলাপ 1', en: 'Line 1' } };
    d.enqueue({ lines: [line], mode: 'blocking', chapter: 'chapter1' });
    await until(() => h.decodes.has(1));
    d.pause(); d.resume();
    assert.equal(d.getState(), 'LOADING_AUDIO');
    d.update(2);
    assert.equal(d.getCurrentLine()?.id, '1');
    h.decode(1);
    await until(() => h.engine.getMainPlaybackState().active);
    assert.equal(d.getState(), 'PLAYING_DIALOGUE');
  } finally { h.restore(); }
});

test('stalled decoding cannot softlock blocking story, and late audio cannot play', async () => {
  const h = harness([entry(1)]);
  try {
    const d = new DialogueController(h.engine, () => 1);
    let complete = 0;
    const line = { id: '1', speaker: { bn: 'আরিফ', en: 'Arif' }, text: { bn: 'সংলাপ 1', en: 'Line 1' } };
    d.enqueue({ lines: [line], mode: 'blocking', chapter: 'chapter1', onComplete: () => complete++ });
    await until(() => h.decodes.has(1));
    d.pause();d.update(100);assert.equal(d.getState(),'PAUSED');d.resume();
    d.update(14);
    assert.equal(d.getState(),'PLAYING_DIALOGUE');
    assert.ok(d.getMissingAudioIds().some(id => id.includes('voice_timeout')));
    h.decode(1);await tick();
    assert.equal(h.activeCount(),0);
    d.update(30);
    assert.equal(complete,1);
    assert.ok(!d.isBlocking());
  } finally { h.restore(); }
});

test('offline manifest recovers on later request without page reload', async () => {
  const h = harness([entry(1)]);
  const origFetch = globalThis.fetch;
  const now = Date.now;
  let clock = 1000, manifestRequests = 0;
  Date.now = () => clock;
  globalThis.fetch = (async (...args: Parameters<typeof fetch>) => {
    if (String(args[0]).includes('voice-manifest')) {
      manifestRequests++;
      if (manifestRequests === 1) throw new Error('offline');
    }
    return origFetch(...args);
  }) as typeof fetch;
  try {
    await h.engine.loadManifest();
    assert.equal(h.engine.findEntry('1'),null);
    await h.engine.loadManifest();assert.equal(manifestRequests,1);
    clock += 6000;
    await h.engine.loadManifest();assert.equal(manifestRequests,2);
    assert.equal(h.engine.findEntry('1')?.id,'1');
  } finally {Date.now=now;h.restore();}
});

test('subtitles-only mode does not fetch a voice manifest before reading', async () => {
  const h = harness([entry(1)]);
  let requests=0;
  const origFetch=globalThis.fetch;
  globalThis.fetch = (async (...args: Parameters<typeof fetch>) => {requests++;return origFetch(...args);}) as typeof fetch;
  try {
    h.engine.setFallbackMode('subtitles_only');
    assert.equal(await h.engine.play({id:'1'}),false);
    assert.equal(requests,0);
  } finally {h.restore();}
});


test('quiet Nishi PCM receives measured correction through one speech source, accessibility preserves cap',async()=>{
 const nishi={...entry(1),speaker:'nishi'} as VoiceManifestEntry;
 for(const comfortable of [false,true]){
  const h=harness([nishi]);
  try{
   h.engine.setAccessibilityOptions(comfortable,comfortable);
   const request=h.engine.play({id:'1',priority:'story'});
   await until(()=>h.decodes.has(1));
   const pcm=new Float32Array(3000).fill(.012);
   pcm[0]=.145;
   h.decode(1,{duration:3,numberOfChannels:1,getChannelData:()=>pcm} as unknown as AudioBuffer);
   assert.equal(await request,true);
   assert.equal(h.sources.length,1);assert.equal(h.activeCount(),1);
   const maximum=Math.max(...h.gains.map(n=>n.gain.value));
   assert(maximum>1);
   assert(maximum<=(comfortable?1.6:3.5)+1e-6);
   h.engine.stopAll();assert.equal(h.activeCount(),0);
  }finally{h.restore();}
 }
});
