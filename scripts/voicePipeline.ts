import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { GoogleGenAI } from '@google/genai';
import 'dotenv/config';
import type { ChapterId } from '../src/game/types.ts';
import type {
  HorrorEffectPreset,
  NishiPerformanceStyle,
  VoiceCharacterId,
  VoiceManifest,
  VoiceManifestEntry,
} from '../src/voice/voiceTypes.ts';
import {
  buildGeminiStylePrompt,
  CHARACTER_VOICE_REGISTRY,
  inferEmotionFromContext,
  inferHorrorPreset,
  resolveGeminiVoice,
  resolveNishiFormForScene,
} from '../src/voice/voiceRegistry.ts';

const execFileAsync = promisify(execFile);

export const PROJECT_ROOT = process.cwd();
export const PUBLIC_AUDIO_DIR = path.resolve(PROJECT_ROOT, 'public', 'audio');
export const VOICES_ROOT_DIR = path.resolve(PUBLIC_AUDIO_DIR, 'voices');
export const MANIFEST_PATH = path.resolve(PUBLIC_AUDIO_DIR, 'voice-manifest.json');

// Dedicated Gemini TTS client pinned to v1beta (required for Gemini 3.8 TTS & speechMetadata)
let cachedTtsClient: GoogleGenAI | null = null;
function getTtsClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  if (!cachedTtsClient) {
    cachedTtsClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedTtsClient;
}

export function normalizeBengaliKey(text: string): string {
  return text
    .replace(/[“”"'`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeTextForSpeech(textBn: string): string {
  // Remove UI keybind brackets like [C], [F], [Shift + D], [Space], [Tab] so voice actor speaks natural Bengali
  return textBn
    .replace(/\[[^\]]+\]/g, '')
    .replace(/[“”"]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,।!?])/g, '$1')
    .trim();
}

function computeContentHash(params: {
  textBn: string;
  voiceName: string;
  speakingStyle: string;
  model: string;
}): string {
  return crypto
    .createHash('sha256')
    .update(`${params.model}|${params.voiceName}|${params.speakingStyle}|${params.textBn}`)
    .digest('hex')
    .slice(0, 16);
}

function mapSpeakerIdentity(speakerBn: string, speakerEn: string, isWhisper?: boolean, category?: string): {
  speaker: VoiceCharacterId;
  imitating?: 'arif' | 'maya' | 'dadi' | 'boatman' | 'self';
  nishiStyle?: NishiPerformanceStyle;
} {
  const bn = speakerBn.trim();
  const en = speakerEn.toLowerCase();

  if (
    category === 'nishi_imitation' ||
    bn.includes('নিশি') ||
    en.includes('nishi') ||
    bn.includes('অজানা কণ্ঠ') ||
    bn.includes('দরজার বাইরে') ||
    bn.includes('পেছনের বাঁশঝাড়') ||
    bn.includes('অন্ধকার ঘর')
  ) {
    let imitating: 'arif' | 'maya' | 'dadi' | 'boatman' | 'self' = 'maya';
    if (bn.includes('দাদি') || en.includes('dadi')) imitating = 'dadi';
    else if (bn.includes('মাঝি') || en.includes('boatman')) imitating = 'boatman';
    else if (bn === 'নিশি' && !isWhisper) imitating = 'self';

    const nishiStyle: NishiPerformanceStyle =
      bn.includes('পেছনের বাঁশঝাড়')
        ? 'soft_whisper'
        : bn.includes('দরজার বাইরে')
          ? 'almost_human'
          : bn.includes('অন্ধকার ঘর')
            ? 'crying_imitation'
            : isWhisper
              ? 'distorted_whisper'
              : 'supernatural_layered';

    return { speaker: 'nishi', imitating, nishiStyle };
  }

  if (bn.includes('মায়ার স্মৃতি') || bn.includes('মায়ার ডায়েরি') || bn.includes('মায়ার শেষ ডায়েরি') || bn.includes('মায়া') || en.includes('maya')) {
    return { speaker: 'maya' };
  }
  if (bn.includes('দাদি') || en.includes('dadi') || en.includes('grandmother')) {
    return { speaker: 'dadi' };
  }
  if (bn.includes('মাঝি') || en.includes('boatman')) {
    return { speaker: 'boatman' };
  }
  if (bn.includes('রহিম চাচা') || en.includes('tea stall keeper')) {
    return { speaker: 'villager_elder' };
  }
  if (bn.includes('আরিফ') || en.includes('arif')) {
    return { speaker: 'arif' };
  }
  return { speaker: 'narrator' };
}

function inferChapterFromContext(rawContext: string): ChapterId | 'global' {
  const ctx = rawContext.toLowerCase();
  if (ctx.includes('prologue') || ctx.includes('boatman') || ctx.includes('teastall') || ctx.includes('title_card')) {
    return 'prologue';
  }
  if (ctx.includes('ch1_') || ctx.includes('chapter1') || ctx.includes('clay_pot') || ctx.includes('back_door') || ctx.includes('gotlantern')) {
    return 'chapter1';
  }
  if (ctx.includes('ch2_') || ctx.includes('chapter2') || ctx.includes('forest') || ctx.includes('crossroads') || ctx.includes('gate_lock')) {
    return 'chapter2';
  }
  if (ctx.includes('ch3_') || ctx.includes('chapter3') || ctx.includes('pond') || ctx.includes('swing') || ctx.includes('bracelet') || ctx.includes('reflection')) {
    return 'chapter3';
  }
  if (ctx.includes('ch4_') || ctx.includes('chapter4') || ctx.includes('village') || ctx.includes('school') || ctx.includes('photo_sequence') || ctx.includes('bicycle')) {
    return 'chapter4';
  }
  if (ctx.includes('ch5_') || ctx.includes('chapter5') || ctx.includes('mansion') || ctx.includes('portrait') || ctx.includes('corridor') || ctx.includes('zamindar')) {
    return 'chapter5';
  }
  if (ctx.includes('ch6_') || ctx.includes('chapter6') || ctx.includes('final_') || ctx.includes('ending') || ctx.includes('banyan')) {
    return 'chapter6';
  }
  return 'global';
}

interface RawDiscoveredDialogue {
  customId?: string;
  explicitIsInnerThought?: boolean;
  speaker: VoiceCharacterId;
  imitating?: 'arif' | 'maya' | 'dadi' | 'boatman' | 'self';
  displaySpeakerBn: string;
  displaySpeakerEn: string;
  chapter: ChapterId | 'global';
  scene: string;
  trigger: string;
  textBn: string;
  textEn: string;
  isWhisper: boolean;
  isChase: boolean;
  priority: 'cinematic' | 'story' | 'ambient';
  nishiStyle?: NishiPerformanceStyle;
  pan: number;
}

/**
 * Extracts a balanced delimiter slice starting at `openIdx` (handles strings & escapes cleanly).
 */
function extractBalancedBlock(src: string, openIdx: number, openChar: string, closeChar: string): { content: string; endIdx: number } | null {
  if (src[openIdx] !== openChar) return null;
  let depth = 0;
  let inStr: string | null = null;
  for (let i = openIdx; i < src.length; i++) {
    const ch = src[i];
    if (inStr) {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      inStr = ch;
      continue;
    }
    if (ch === openChar) depth++;
    else if (ch === closeChar) {
      depth--;
      if (depth === 0) {
        return { content: src.slice(openIdx, i + 1), endIdx: i };
      }
    }
  }
  return null;
}

function decodeJsString(quoted: string): string {
  const quote = quoted[0];
  const inner = quoted.slice(1, -1);
  return inner
    .replace(/\\n/g, '\n')
    .replace(/\\t/g, '\t')
    .replace(new RegExp(`\\\\${quote}`, 'g'), quote)
    .replace(/\\\\/g, '\\');
}

function extractStringProp(objText: string, prop: string): string | undefined {
  const re = new RegExp(`\\b${prop}\\s*:\\s*('(?:\\\\.|[^'\\\\])*'|"(?:\\\\.|[^"\\\\])*")`);
  const m = objText.match(re);
  return m ? decodeJsString(m[1]) : undefined;
}

function extractLocalizedProp(objText: string, prop: string): { bn: string; en: string } | undefined {
  const re = new RegExp(`\\b${prop}\\s*:\\s*\\{`);
  const m = re.exec(objText);
  if (!m) return undefined;
  const openIdx = m.index + m[0].length - 1;
  const blk = extractBalancedBlock(objText, openIdx, '{', '}');
  if (!blk) return undefined;
  const bn = extractStringProp(blk.content, 'bn');
  const en = extractStringProp(blk.content, 'en');
  if (bn && en) return { bn, en };
  return undefined;
}

function extractBoolProp(objText: string, prop: string): boolean | undefined {
  const m = objText.match(new RegExp(`\\b${prop}\\s*:\\s*(true|false)\\b`));
  return m ? m[1] === 'true' : undefined;
}

function extractNumberProp(objText: string, prop: string): number | undefined {
  const m = objText.match(new RegExp(`\\b${prop}\\s*:\\s*(-?\\d+(?:\\.\\d+)?)`));
  return m ? Number(m[1]) : undefined;
}

function splitTopLevelObjects(arrayText: string): string[] {
  const results: string[] = [];
  let inStr: string | null = null;
  let i = 1; // skip '['
  while (i < arrayText.length - 1) {
    const ch = arrayText[i];
    if (inStr) {
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (ch === inStr) inStr = null;
      i++;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      inStr = ch;
      i++;
      continue;
    }
    if (ch === '{') {
      const blk = extractBalancedBlock(arrayText, i, '{', '}');
      if (blk) {
        results.push(blk.content);
        i = blk.endIdx + 1;
        continue;
      }
    }
    i++;
  }
  return results;
}

function inferContextBeforeIndex(src: string, index: number): string {
  const window = src.slice(Math.max(0, index - 900), index);
  const caseMatches = [...window.matchAll(/case\s+'([^']+)'/g)];
  if (caseMatches.length > 0) return caseMatches[caseMatches.length - 1][1];
  const idMatches = [...window.matchAll(/(?:puzzleId|this\.chapter)\s*===\s*'([^']+)'/g)];
  if (idMatches.length > 0) return idMatches[idMatches.length - 1][1];
  const fnMatches = [...window.matchAll(/(?:private|public)\s+([a-zA-Z0-9_]+)\s*\(/g)];
  if (fnMatches.length > 0) return fnMatches[fnMatches.length - 1][1];
  return 'gameplay';
}

/**
 * Automatically inspects GameEngine.ts and HorrorDirector.ts to discover every spoken dialogue,
 * cutscene narration, NPC interaction, Nishi voice deception, ambient horror whisper,
 * and Good/Bad/Secret ending line.
 */
export async function discoverAllDialogues(): Promise<VoiceManifestEntry[]> {
  const rawList: RawDiscoveredDialogue[] = [];

  // 1. Scan src/game/GameEngine.ts
  const enginePath = path.resolve(PROJECT_ROOT, 'src', 'game', 'GameEngine.ts');
  const engineSrc = await fs.readFile(enginePath, 'utf-8');

  // A) All this.queueDialogue([ ... ]) calls
  const qRe = /this\.queueDialogue\s*\(\s*\[/g;
  let m: RegExpExecArray | null;
  while ((m = qRe.exec(engineSrc)) !== null) {
    const arrOpen = m.index + m[0].length - 1;
    const arrBlk = extractBalancedBlock(engineSrc, arrOpen, '[', ']');
    if (!arrBlk) continue;
    const ctx = inferContextBeforeIndex(engineSrc, m.index);
    const chapter = inferChapterFromContext(ctx);

    for (const objStr of splitTopLevelObjects(arrBlk.content)) {
      const speakerObj = extractLocalizedProp(objStr, 'speaker');
      const textObj = extractLocalizedProp(objStr, 'text');
      if (!speakerObj || !textObj) continue;
      const isWhisper = extractBoolProp(objStr, 'isWhisper') ?? false;
      const category = extractStringProp(objStr, 'category');
      const pan = extractNumberProp(objStr, 'pan') ?? 0;

      const mapped = mapSpeakerIdentity(speakerObj.bn, speakerObj.en, isWhisper, category);
      const isChase = ctx.includes('gate_lock') || ctx.includes('pond_reflection') || ctx.includes('final_illusion');

      rawList.push({
        customId: ctx.includes('teastall') ? (extractStringProp(objStr, 'id') || undefined) : undefined,
        speaker: mapped.speaker,
        imitating: mapped.imitating,
        displaySpeakerBn: speakerObj.bn,
        displaySpeakerEn: speakerObj.en,
        chapter,
        scene: ctx,
        trigger: 'queueDialogue',
        textBn: textObj.bn,
        textEn: textObj.en,
        isWhisper,
        isChase,
        priority:
          mapped.speaker === 'nishi' ||
          mapped.speaker === 'dadi' ||
          mapped.speaker === 'maya' ||
          mapped.speaker === 'boatman'
            ? 'cinematic'
            : 'story',
        nishiStyle: mapped.nishiStyle,
        pan,
      });
    }
  }

  // B) All this.voiceEncounter = { ... } assignments
  const veRe = /this\.voiceEncounter\s*=\s*\{/g;
  while ((m = veRe.exec(engineSrc)) !== null) {
    const objOpen = m.index + m[0].length - 1;
    const objBlk = extractBalancedBlock(engineSrc, objOpen, '{', '}');
    if (!objBlk) continue;
    const encId = extractStringProp(objBlk.content, 'id') ?? 'voice_encounter';
    const caller = extractLocalizedProp(objBlk.content, 'caller');
    const line = extractLocalizedProp(objBlk.content, 'line');
    const isTrap = extractBoolProp(objBlk.content, 'isTrap') ?? true;
    const direction = extractStringProp(objBlk.content, 'direction') ?? 'right';
    const pan = direction === 'left' ? -0.8 : direction === 'right' ? 0.8 : -0.35;

    if (caller && line) {
      const chapter = inferChapterFromContext(encId);
      const speaker: VoiceCharacterId = isTrap ? 'nishi' : 'maya';
      const imitating = isTrap ? 'maya' : undefined;
      const nishiStyle: NishiPerformanceStyle | undefined = isTrap
        ? encId.includes('door')
          ? 'almost_human'
          : encId.includes('ch2')
            ? 'soft_whisper'
            : 'emotional_manipulation'
        : undefined;

      rawList.push({
        speaker,
        imitating,
        displaySpeakerBn: caller.bn,
        displaySpeakerEn: caller.en,
        chapter,
        scene: encId,
        trigger: 'voiceEncounter',
        textBn: line.bn,
        textEn: line.en,
        isWhisper: true,
        isChase: false,
        priority: 'cinematic',
        nishiStyle,
        pan,
      });
    }
  }

  // C) All this.startCutscene({ ... }) calls
  const csRe = /this\.startCutscene\s*\(\s*\{/g;
  while ((m = csRe.exec(engineSrc)) !== null) {
    const objOpen = m.index + m[0].length - 1;
    const objBlk = extractBalancedBlock(engineSrc, objOpen, '{', '}');
    if (!objBlk) continue;
    const cutsceneId = extractStringProp(objBlk.content, 'id') ?? 'cutscene';
    const linesMatch = /\blines\s*:\s*\[/.exec(objBlk.content);
    if (!linesMatch) continue;
    const arrBlk = extractBalancedBlock(objBlk.content, linesMatch.index + linesMatch[0].length - 1, '[', ']');
    if (!arrBlk) continue;

    const chapter = inferChapterFromContext(cutsceneId);
    for (const locStr of splitTopLevelObjects(arrBlk.content)) {
      const bn = extractStringProp(locStr, 'bn');
      const en = extractStringProp(locStr, 'en');
      if (!bn || !en) continue;
      rawList.push({
        speaker: 'narrator',
        displaySpeakerBn: 'কথক',
        displaySpeakerEn: 'Narrator',
        chapter,
        scene: cutsceneId,
        trigger: 'cutscene',
        textBn: bn,
        textEn: en,
        isWhisper: false,
        isChase: false,
        priority: 'cinematic',
        pan: 0,
      });
    }
  }

  // D) All this.triggerEnding({ ... }) calls
  const endRe = /this\.triggerEnding\s*\(\s*\{/g;
  while ((m = endRe.exec(engineSrc)) !== null) {
    const objOpen = m.index + m[0].length - 1;
    const objBlk = extractBalancedBlock(engineSrc, objOpen, '{', '}');
    if (!objBlk) continue;
    const endingType = extractStringProp(objBlk.content, 'type') ?? 'ending';
    const desc = extractLocalizedProp(objBlk.content, 'description');
    const epilogue = extractLocalizedProp(objBlk.content, 'epilogue');
    if (desc) {
      rawList.push({
        speaker: 'narrator',
        displaySpeakerBn: 'কথক',
        displaySpeakerEn: 'Narrator',
        chapter: 'chapter6',
        scene: `ending_${endingType}_description`,
        trigger: 'ending',
        textBn: desc.bn,
        textEn: desc.en,
        isWhisper: false,
        isChase: false,
        priority: 'cinematic',
        pan: 0,
      });
    }
    if (epilogue) {
      const cleanBn = epilogue.bn.replace(/\s*\([^)]*নাইটমেয়ার[^)]*\)/g, '').trim();
      const cleanEn = epilogue.en.replace(/\s*\([^)]*Nightmare[^)]*\)/g, '').trim();
      rawList.push({
        speaker: 'narrator',
        displaySpeakerBn: 'কথক',
        displaySpeakerEn: 'Narrator',
        chapter: 'chapter6',
        scene: `ending_${endingType}_epilogue`,
        trigger: 'ending',
        textBn: cleanBn,
        textEn: cleanEn,
        isWhisper: false,
        isChase: false,
        priority: 'cinematic',
        pan: 0,
      });
    }
  }

  // E) Direct playNishiVoice / triggerSpatialNishiVoice('...', pan, ...) calls
  const nishiCallRe = /(?:playNishiVoice|triggerSpatialNishiVoice)\s*\(\s*('(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*")\s*,\s*(-?\d+(?:\.\d+)?)/g;
  const enFallbackMap: Record<string, string> = {
    'ভুল পথ বেছে নিয়েছ আরিফ...': '"You chose the wrong path, Arif..."',
    'আরিফ... এদিকে আয়... আমি মায়া...': '"Arif... come this way... it is Maya..."',
    'আরিফ... আমি মায়া... বাড়ি ফিরে আয়, বাবা...': '"Arif... it is Maya... come back home, my child..."',
    'আরিফ... আয়... এবার আমরা একসাথে ডাকব...': '"Arif... come... now we will call together..."',
  };
  const duplicateEncounterLines = new Set([
    'আরিফ... আমি মায়া... দরজাটা খুলে দে...',
    '“আরিফ... আমি মায়া... বৃষ্টিতে ভিজছি, দরজাটা খুলে দে...”',
    'আমার গলা চিনতে পারছিস না? একবার পেছনে তাকিয়ে দেখ...',
    '“আমার গলা চিনতে পারছিস না? একবার পেছনে তাকিয়ে দেখ...”',
    'ওটা আমি না, আরিফ...',
    '“ওটা আমি না, আরিফ... হারিকেনটা নিভিয়ো না, ও জলের ভেতর থেকে দেখছে।”',
    'হারিকেনটা নিভিয়ে ফেল... আমি ভয় পাচ্ছি...',
    '“হারিকেনটা নিভিয়ে ফেল... আমি ভয় পাচ্ছি... তুই আমাকে ফেলে চলে গেলি কেন?”',
    '“আরিফ... আমি এখানে।”',
    '“তুমি উত্তর দিয়েছ আরিফ... এবার আমি আসছি...”',
  ]);
  while ((m = nishiCallRe.exec(engineSrc)) !== null) {
    const spoken = decodeJsString(m[1]);
    const pan = Number(m[2]);
    if (duplicateEncounterLines.has(spoken)) continue;
    const ctx = inferContextBeforeIndex(engineSrc, m.index);
    const chapter = inferChapterFromContext(ctx);
    rawList.push({
      speaker: 'nishi',
      imitating: ctx.includes('final_decision') ? 'self' : 'maya',
      displaySpeakerBn: 'নিশি',
      displaySpeakerEn: 'Nishi',
      chapter,
      scene: ctx,
      trigger: 'nishi_call',
      textBn: spoken,
      textEn: enFallbackMap[spoken] ?? spoken,
      isWhisper: true,
      isChase: false,
      priority: 'cinematic',
      nishiStyle: chapter === 'chapter6' ? 'final_encounter' : 'distant_calling',
      pan,
    });
  }

  // 2. Scan src/game/HorrorDirector.ts for AMBIENT_WHISPERS
  const directorPath = path.resolve(PROJECT_ROOT, 'src', 'game', 'HorrorDirector.ts');
  const directorSrc = await fs.readFile(directorPath, 'utf-8');
  const ambMatch = /const\s+AMBIENT_WHISPERS[^=]*=\s*\[/.exec(directorSrc);
  if (ambMatch) {
    const arrBlk = extractBalancedBlock(directorSrc, ambMatch.index + ambMatch[0].length - 1, '[', ']');
    if (arrBlk) {
      splitTopLevelObjects(arrBlk.content).forEach((objStr, idx) => {
        const bn = extractStringProp(objStr, 'bn');
        const en = extractStringProp(objStr, 'en');
        if (!bn || !en) return;
        const isDadi = bn.includes('বাবা');
        const isMayaWarning = bn.includes('ওটা আমি না');
        rawList.push({
          speaker: isMayaWarning ? 'maya' : 'nishi',
          imitating: isMayaWarning ? undefined : isDadi ? 'dadi' : 'maya',
          displaySpeakerBn: isMayaWarning ? 'মায়ার স্মৃতি' : 'নিশি (ফিসফিসানি)',
          displaySpeakerEn: isMayaWarning ? "Maya's Whisper" : 'Nishi (Whisper)',
          chapter: 'global',
          scene: `ambient_whisper_${idx + 1}`,
          trigger: 'horror_director_whisper',
          textBn: bn,
          textEn: en,
          isWhisper: true,
          isChase: false,
          priority: 'ambient',
          nishiStyle: isMayaWarning ? undefined : idx % 2 === 0 ? 'soft_whisper' : 'unsettling_pauses',
          pan: idx % 2 === 0 ? -0.75 : 0.75,
        });
      });
    }
  }

  // 2b. Scan src/game/StoryContent.ts for Chapter Skip Recaps, Contextual Inner Monologues, and Emotional Flashbacks
  try {
    const storyPath = path.resolve(PROJECT_ROOT, 'src', 'game', 'StoryContent.ts');
    const storySrc = await fs.readFile(storyPath, 'utf-8');

    // Chapter skip recaps
    const recapMatch = /export const CHAPTER_SKIP_RECAPS[^=]*=\s*\{/.exec(storySrc);
    if (recapMatch) {
      const recapBlk = extractBalancedBlock(storySrc, recapMatch.index + recapMatch[0].length - 1, '{', '}');
      if (recapBlk) {
        const chKeys: ChapterId[] = ['prologue', 'chapter1', 'chapter2', 'chapter3', 'chapter4', 'chapter5', 'chapter6'];
        for (const chKey of chKeys) {
          const chRe = new RegExp(`\\b${chKey}\\s*:\\s*\\{`);
          const cm = chRe.exec(recapBlk.content);
          if (!cm) continue;
          const objBlk = extractBalancedBlock(recapBlk.content, cm.index + cm[0].length - 1, '{', '}');
          if (!objBlk) continue;
          const linesM = /\blines\s*:\s*\[/.exec(objBlk.content);
          if (!linesM) continue;
          const linesArr = extractBalancedBlock(objBlk.content, linesM.index + linesM[0].length - 1, '[', ']');
          if (!linesArr) continue;
          for (const locStr of splitTopLevelObjects(linesArr.content)) {
            const bn = extractStringProp(locStr, 'bn');
            const en = extractStringProp(locStr, 'en');
            if (!bn || !en) continue;
            rawList.push({
              speaker: 'narrator',
              displaySpeakerBn: 'কথক',
              displaySpeakerEn: 'Narrator',
              chapter: chKey,
              scene: `skip_recap_${chKey}`,
              trigger: 'chapter_skip_recap',
              textBn: bn,
              textEn: en,
              isWhisper: false,
              isChase: false,
              priority: 'cinematic',
              pan: 0,
            });
          }
        }
      }
    }

    // Contextual Arif inner monologues
    const monoMatch = /export const CONTEXTUAL_INNER_MONOLOGUES[^=]*=\s*\[/.exec(storySrc);
    if (monoMatch) {
      const monoBlk = extractBalancedBlock(storySrc, monoMatch.index + monoMatch[0].length - 1, '[', ']');
      if (monoBlk) {
        for (const objStr of splitTopLevelObjects(monoBlk.content)) {
          const ch = (extractStringProp(objStr, 'chapter') as ChapterId) ?? 'global';
          const scene = extractStringProp(objStr, 'scene') ?? 'inner_thought';
          const textObj = extractLocalizedProp(objStr, 'text');
          if (!textObj) continue;
          rawList.push({
            speaker: 'arif',
            displaySpeakerBn: 'আরিফ',
            displaySpeakerEn: 'Arif',
            chapter: ch,
            scene,
            trigger: 'inner_monologue',
            textBn: textObj.bn,
            textEn: textObj.en,
            isWhisper: false,
            isChase: false,
            priority: 'story',
            pan: 0,
          });
        }
      }
    }

    // Emotional Flashback Memories (Maya & Narrator)
    const memMatch = /export const MEMORY_FLASHBACKS[^=]*=\s*\[/.exec(storySrc);
    if (memMatch) {
      const memBlk = extractBalancedBlock(storySrc, memMatch.index + memMatch[0].length - 1, '[', ']');
      if (memBlk) {
        for (const objStr of splitTopLevelObjects(memBlk.content)) {
          const id = extractStringProp(objStr, 'id') ?? 'memory';
          const ch = (extractStringProp(objStr, 'chapter') as ChapterId) ?? 'global';
          const speakerObj = extractLocalizedProp(objStr, 'speaker');
          const narrObj = extractLocalizedProp(objStr, 'narration');
          if (!speakerObj || !narrObj) continue;
          const mapped = mapSpeakerIdentity(speakerObj.bn, speakerObj.en, false);
          rawList.push({
            speaker: mapped.speaker,
            displaySpeakerBn: speakerObj.bn,
            displaySpeakerEn: speakerObj.en,
            chapter: ch,
            scene: `flashback_${id}`,
            trigger: 'memory_flashback',
            textBn: narrObj.bn,
            textEn: narrObj.en,
            isWhisper: false,
            isChase: false,
            priority: 'cinematic',
            pan: 0,
          });
        }
      }
    }

    // V5.1 Opening River Boat Conversation (stable explicit IDs — never shifts existing MP3s)
    const openBoatMatch = /export const OPENING_BOAT_DIALOGUE[^=]*=\s*\[/.exec(storySrc);
    if (openBoatMatch) {
      const boatBlk = extractBalancedBlock(storySrc, openBoatMatch.index + openBoatMatch[0].length - 1, '[', ']');
      if (boatBlk) {
        for (const objStr of splitTopLevelObjects(boatBlk.content)) {
          const customId = extractStringProp(objStr, 'id');
          const speakerRaw = extractStringProp(objStr, 'speaker');
          const dispObj = extractLocalizedProp(objStr, 'displaySpeaker');
          const textObj = extractLocalizedProp(objStr, 'text');
          const isInner = extractBoolProp(objStr, 'isInnerThought') ?? false;
          if (!customId || !speakerRaw || !dispObj || !textObj) continue;
          rawList.push({
            customId,
            explicitIsInnerThought: isInner,
            speaker: speakerRaw === 'boatman' ? 'boatman' : 'arif',
            displaySpeakerBn: dispObj.bn,
            displaySpeakerEn: dispObj.en,
            chapter: 'prologue',
            scene: 'opening_boat_cinematic',
            trigger: 'opening_boat_dialogue',
            textBn: textObj.bn,
            textEn: textObj.en,
            isWhisper: false,
            isChase: false,
            priority: 'cinematic',
            pan: speakerRaw === 'boatman' ? -0.18 : 0,
          });
        }
      }
    }

    // V5.1 Boatman Final Warning at Ghat
    const finalWarnMatch = /export const BOATMAN_FINAL_WARNING[^=]*=\s*\{/.exec(storySrc);
    if (finalWarnMatch) {
      const warnBlk = extractBalancedBlock(storySrc, finalWarnMatch.index + finalWarnMatch[0].length - 1, '{', '}');
      if (warnBlk) {
        const customId = extractStringProp(warnBlk.content, 'id');
        const dispObj = extractLocalizedProp(warnBlk.content, 'displaySpeaker');
        const textObj = extractLocalizedProp(warnBlk.content, 'text');
        if (customId && dispObj && textObj) {
          rawList.push({
            customId,
            explicitIsInnerThought: false,
            speaker: 'boatman',
            displaySpeakerBn: dispObj.bn,
            displaySpeakerEn: dispObj.en,
            chapter: 'prologue',
            scene: 'opening_boat_ghat_warning',
            trigger: 'opening_boat_dialogue',
            textBn: textObj.bn,
            textEn: textObj.en,
            isWhisper: false,
            isChase: false,
            priority: 'cinematic',
            pan: -0.25,
          });
        }
      }
    }

    // V5.1 Residence Daily-Life Inner Thoughts
    const resMatch = /export const RESIDENCE_INTERACTION_LINES[^=]*=\s*\{/.exec(storySrc);
    if (resMatch) {
      const resBlk = extractBalancedBlock(storySrc, resMatch.index + resMatch[0].length - 1, '{', '}');
      if (resBlk) {
        const entryRe = /(\w+)\s*:\s*\{/g;
        let em: RegExpExecArray | null;
        while ((em = entryRe.exec(resBlk.content)) !== null) {
          const innerBlk = extractBalancedBlock(resBlk.content, em.index + em[0].length - 1, '{', '}');
          if (!innerBlk) continue;
          const customId = extractStringProp(innerBlk.content, 'id');
          const textObj = extractLocalizedProp(innerBlk.content, 'text');
          if (!customId || !textObj) continue;
          rawList.push({
            customId,
            explicitIsInnerThought: true,
            speaker: 'arif',
            displaySpeakerBn: 'আরিফ',
            displaySpeakerEn: 'Arif',
            chapter: 'chapter1',
            scene: `residence_${em[1]}`,
            trigger: 'residence_interaction',
            textBn: textObj.bn,
            textEn: textObj.en,
            isWhisper: false,
            isChase: false,
            priority: 'story',
            pan: 0,
          });
        }
      }
    }

    // V5.8 Optional Prologue Supporting Villager Dialogues (stable explicit IDs, distinct voices, Tier 8)
    const vilMatch = /export const PROLOGUE_VILLAGER_DIALOGUES[^=]*=\s*\{/.exec(storySrc);
    if (vilMatch) {
      const vilBlk = extractBalancedBlock(storySrc, vilMatch.index + vilMatch[0].length - 1, '{', '}');
      if (vilBlk) {
        const vEntryRe = /(\w+)\s*:\s*\{/g;
        let vm: RegExpExecArray | null;
        while ((vm = vEntryRe.exec(vilBlk.content)) !== null) {
          const innerBlk = extractBalancedBlock(vilBlk.content, vm.index + vm[0].length - 1, '{', '}');
          if (!innerBlk) continue;
          const customId = extractStringProp(innerBlk.content, 'id');
          const speakerRaw = extractStringProp(innerBlk.content, 'speaker') as VoiceCharacterId | undefined;
          const dispObj = extractLocalizedProp(innerBlk.content, 'displaySpeaker');
          const textObj = extractLocalizedProp(innerBlk.content, 'text');
          if (!customId || !speakerRaw || !dispObj || !textObj) continue;
          rawList.push({
            customId,
            explicitIsInnerThought: false,
            speaker: speakerRaw,
            displaySpeakerBn: dispObj.bn,
            displaySpeakerEn: dispObj.en,
            chapter: 'prologue',
            scene: `prologue_villager_${vm[1]}`,
            trigger: 'villager_interaction',
            textBn: textObj.bn,
            textEn: textObj.en,
            isWhisper: false,
            isChase: false,
            priority: 'ambient',
            pan: 0.15,
          });
        }
      }
    }
  } catch {
    // StoryContent.ts optional fallback
  }

  // 3. Deduplicate by (speaker + normalized Bengali text) & assign deterministic IDs
  const seenKeys = new Set<string>();
  const speakerCounters: Record<string, number> = {};
  const entries: VoiceManifestEntry[] = [];

  for (const raw of rawList) {
    const normKey = `${raw.speaker}::${normalizeBengaliKey(raw.textBn)}`;
    if (seenKeys.has(normKey)) continue;
    seenKeys.add(normKey);

    const chShort =
      raw.chapter === 'prologue'
        ? 'pro'
        : raw.chapter === 'global'
          ? 'amb'
          : raw.chapter.replace('chapter', 'ch');

    const id = raw.customId
      ? raw.customId
      : (() => {
          const counterKey = `${raw.speaker}_${chShort}`;
          speakerCounters[counterKey] = (speakerCounters[counterKey] ?? 0) + 1;
          const seq = String(speakerCounters[counterKey]).padStart(2, '0');
          return `${raw.speaker}_${chShort}_${seq}`;
        })();

    // Arif's solo reflections/observations are intimate inner thoughts (centered, no lip movement)
    const isInnerThought =
      raw.explicitIsInnerThought !== undefined
        ? raw.explicitIsInnerThought
        : raw.speaker === 'arif' &&
          !raw.isChase &&
          !raw.scene.includes('boatman') &&
          !raw.scene.includes('dadi');

    const voiceName = resolveGeminiVoice(raw.speaker, raw.imitating);
    const emotion = inferEmotionFromContext({
      speaker: raw.speaker,
      textBn: raw.textBn,
      scene: raw.scene,
      isWhisper: raw.isWhisper,
      isChase: raw.isChase,
    });
    const speakingStyle = buildGeminiStylePrompt({
      speaker: raw.speaker,
      imitating: raw.imitating,
      emotion,
      nishiStyle: raw.nishiStyle,
      isInnerThought,
    });
    const horrorPreset: HorrorEffectPreset = inferHorrorPreset({
      speaker: raw.speaker,
      chapter: raw.chapter,
      scene: raw.scene,
      isWhisper: raw.isWhisper,
      isInnerThought,
    });

    const nishiForm =
      raw.speaker === 'nishi'
        ? resolveNishiFormForScene(raw.chapter, raw.scene, raw.isWhisper)
        : undefined;

    const generationTier = computeGenerationPriorityTier({
      speaker: raw.speaker,
      chapter: raw.chapter,
      scene: raw.scene,
      trigger: raw.trigger,
      isInnerThought,
      textBn: raw.textBn,
    });

    const model: 'gemini-3.8-flash-tts' | 'gemini-3.8-flash-lite-tts' =
      raw.priority === 'cinematic' ||
      raw.speaker === 'nishi' ||
      raw.speaker === 'maya' ||
      raw.speaker === 'dadi' ||
      raw.speaker === 'boatman' ||
      raw.speaker === 'narrator'
        ? 'gemini-3.8-flash-tts'
        : 'gemini-3.8-flash-lite-tts';

    const folder = CHARACTER_VOICE_REGISTRY[raw.speaker].folder;
    const audioPath = `/audio/voices/${folder}/${id}.mp3`;
    const contentHash = computeContentHash({
      textBn: sanitizeTextForSpeech(raw.textBn),
      voiceName,
      speakingStyle,
      model,
    });

    entries.push({
      id,
      speaker: raw.speaker,
      imitating: raw.imitating,
      isInnerThought,
      nishiForm,
      generationTier,
      displaySpeakerBn: raw.displaySpeakerBn,
      displaySpeakerEn: raw.displaySpeakerEn,
      chapter: raw.chapter,
      scene: raw.scene,
      trigger: raw.trigger,
      textBn: raw.textBn,
      textEn: raw.textEn,
      emotion,
      speakingStyle,
      nishiStyle: raw.nishiStyle,
      speakingSpeed:
        raw.isChase
          ? 1.08
          : raw.speaker === 'dadi' || raw.speaker === 'boatman' || raw.speaker === 'villager_elder'
            ? 0.92
            : 1.0,
      voiceName,
      model,
      priority: raw.priority,
      horrorPreset,
      spatial: {
        pan: isInnerThought ? 0 : raw.pan,
        relativeToPlayer: !isInnerThought,
        distance: raw.speaker === 'nishi' ? 6.5 : 1.5,
      },
      audioPath,
      durationSec: 0,
      fileSizeBytes: 0,
      contentHash,
      status: 'pending',
    });
  }

  return entries;
}

/**
 * Computes canonical 9-tier generation priority so the most impactful story voices
 * always generate first within free-tier API quota:
 *  1. Mandatory story dialogue (opening boat, Dadi/Boatman, key story progression)
 *  2. Arif's inner thoughts
 *  3. Required gameplay instructions & puzzles
 *  4. Maya's emotional conversations & flashbacks
 *  5. Nishi's supernatural dialogue & encounters
 *  6. Chapter 5 Final Diary & Zamindar truth
 *  7. All three canonical endings
 *  8. Supporting NPC conversations & chapter skip recaps
 *  9. Optional environmental/residence interactions & ambient whispers
 */
export function computeGenerationPriorityTier(params: {
  speaker: VoiceCharacterId;
  chapter: ChapterId | 'global';
  scene: string;
  trigger: string;
  isInnerThought: boolean;
  textBn: string;
}): number {
  const { speaker, chapter, scene, trigger, isInnerThought, textBn } = params;
  const s = scene.toLowerCase();

  // Tier 6: Chapter 5 Final Diary & Zamindar truth (explicitly high narrative weight, promote right alongside story!)
  if (s.includes('final_diary') || s.includes('zamindar_chronicle') || s.includes('mem_5_last_meeting') || s.includes('mem_6_truth')) {
    return 6;
  }
  // Tier 7: All three canonical endings
  if (trigger === 'ending' || s.includes('ending_')) {
    return 7;
  }
  // Tier 4: Maya's emotional conversations and flashbacks
  if (trigger === 'memory_flashback' || speaker === 'maya') {
    return 4;
  }
  // Tier 5: Nishi's supernatural dialogue (story encounters before ambient whispers)
  if (speaker === 'nishi') {
    return trigger === 'horror_director_whisper' ? 9 : 5;
  }
  // Tier 1: Mandatory story dialogue (opening boat, Dadi/Boatman, title cutscenes)
  if (
    trigger === 'opening_boat_dialogue' ||
    trigger === 'cutscene' ||
    speaker === 'dadi' ||
    speaker === 'boatman'
  ) {
    return 1;
  }
  // Tier 8: Supporting NPC villager conversations & chapter skip recaps
  if (
    trigger === 'villager_interaction' ||
    trigger === 'chapter_skip_recap' ||
    speaker === 'villager_male' ||
    speaker === 'villager_female' ||
    speaker === 'villager_elder'
  ) {
    return 8;
  }
  // Tier 9: Optional environmental / residence daily-life interactions
  if (trigger === 'residence_interaction' || chapter === 'global') {
    return 9;
  }
  // Tier 3: Required gameplay instructions & puzzles
  if (
    textBn.includes('[') ||
    s.includes('puzzle') ||
    s.includes('lock') ||
    s.includes('portrait') ||
    s.includes('seal') ||
    s.includes('reflection') ||
    s.includes('photo_sequence')
  ) {
    return 3;
  }
  // Tier 2: Arif's inner thoughts
  if (speaker === 'arif' && isInnerThought) {
    return 2;
  }
  return 1;
}

export interface CoverageBucket {
  total: number;
  generated: number;
  pending: number;
  failed: number;
  percent: number;
}

export interface VoiceAuditReport {
  totalLines: number;
  validGenerated: number;
  missingOrPending: string[];
  failedIds: string[];
  missingInnerMonologues: string[];
  missingNpcLines: string[];
  duplicateIds: string[];
  orphanFiles: string[];
  invalidFiles: Array<{ id: string; reason: string }>;
  voiceIdentityMismatches: Array<{ id: string; expected: string; actual: string }>;
  byChapter: Record<string, CoverageBucket>;
  byCharacter: Record<string, CoverageBucket>;
  totalBytes: number;
  totalDurationSec: number;
}

async function listDiskMp3Files(dir: string): Promise<string[]> {
  const out: string[] = [];
  try {
    const items = await fs.readdir(dir, { withFileTypes: true });
    for (const item of items) {
      const full = path.join(dir, item.name);
      if (item.isDirectory()) {
        out.push(...(await listDiskMp3Files(full)));
      } else if (item.isFile() && item.name.endsWith('.mp3')) {
        out.push(path.resolve(full));
      }
    }
  } catch {
    // voices dir may not exist yet
  }
  return out;
}

export async function auditVoiceAssets(): Promise<VoiceAuditReport> {
  const manifest = await scanAndSyncManifest(false);
  const seenIds = new Set<string>();
  const registeredPaths = new Set<string>();
  const duplicateIds: string[] = [];
  const missingOrPending: string[] = [];
  const failedIds: string[] = [];
  const missingInnerMonologues: string[] = [];
  const missingNpcLines: string[] = [];
  const invalidFiles: Array<{ id: string; reason: string }> = [];
  const voiceIdentityMismatches: Array<{ id: string; expected: string; actual: string }> = [];
  const byChapter: Record<string, CoverageBucket> = {};
  const byCharacter: Record<string, CoverageBucket> = {};

  let validGenerated = 0;
  let totalBytes = 0;
  let totalDurationSec = 0;

  for (const e of manifest.entries) {
    if (seenIds.has(e.id)) duplicateIds.push(e.id);
    seenIds.add(e.id);

    const chBucket = (byChapter[e.chapter] ??= { total: 0, generated: 0, pending: 0, failed: 0, percent: 0 });
    const spBucket = (byCharacter[e.speaker] ??= { total: 0, generated: 0, pending: 0, failed: 0, percent: 0 });
    chBucket.total++;
    spBucket.total++;

    const expectedVoice = resolveGeminiVoice(e.speaker, e.imitating);
    if (e.voiceName !== expectedVoice) {
      voiceIdentityMismatches.push({ id: e.id, expected: expectedVoice, actual: e.voiceName });
    }

    const diskPath = resolveSafeVoiceFilePath(e);
    registeredPaths.add(path.resolve(diskPath));
    let existsValid = false;
    try {
      const st = await fs.stat(diskPath);
      if (!st.isFile() || st.size < 500) {
        invalidFiles.push({ id: e.id, reason: `File too small (${st.size} bytes)` });
      } else {
        existsValid = true;
        totalBytes += st.size;
      }
    } catch {
      existsValid = false;
    }

    if (e.status === 'generated' && existsValid) {
      validGenerated++;
      chBucket.generated++;
      spBucket.generated++;
      totalDurationSec += e.durationSec;
      if (e.durationSec <= 0.1) {
        invalidFiles.push({ id: e.id, reason: `Invalid duration (${e.durationSec}s)` });
      }
    } else {
      if (e.status === 'failed') {
        failedIds.push(e.id);
        chBucket.failed++;
        spBucket.failed++;
      } else {
        missingOrPending.push(e.id);
        chBucket.pending++;
        spBucket.pending++;
      }
      if (e.speaker === 'arif' && e.isInnerThought) missingInnerMonologues.push(e.id);
      if (
        e.speaker === 'dadi' ||
        e.speaker === 'boatman' ||
        e.speaker === 'maya' ||
        e.speaker === 'villager_male' ||
        e.speaker === 'villager_female' ||
        e.speaker === 'villager_elder'
      ) {
        missingNpcLines.push(e.id);
      }
    }
  }

  for (const b of [...Object.values(byChapter), ...Object.values(byCharacter)]) {
    b.percent = b.total > 0 ? Math.round((b.generated / b.total) * 1000) / 10 : 100;
  }

  const diskMp3s = await listDiskMp3Files(VOICES_ROOT_DIR);
  const orphanFiles = diskMp3s
    .filter((abs) => !registeredPaths.has(abs))
    .map((abs) => path.relative(PROJECT_ROOT, abs));

  return {
    totalLines: manifest.entries.length,
    validGenerated,
    missingOrPending,
    failedIds,
    missingInnerMonologues,
    missingNpcLines,
    duplicateIds,
    orphanFiles,
    invalidFiles,
    voiceIdentityMismatches,
    byChapter,
    byCharacter,
    totalBytes,
    totalDurationSec: Math.round(totalDurationSec * 100) / 100,
  };
}

export function computeManifestStats(entries: VoiceManifestEntry[]): VoiceManifest['stats'] {
  let generatedCount = 0;
  let pendingCount = 0;
  let failedCount = 0;
  let totalBytes = 0;
  let totalDurationSec = 0;

  for (const e of entries) {
    if (e.status === 'generated') {
      generatedCount++;
      totalBytes += e.fileSizeBytes;
      totalDurationSec += e.durationSec;
    } else if (e.status === 'failed') {
      failedCount++;
    } else {
      pendingCount++;
    }
  }

  return {
    totalLines: entries.length,
    generatedCount,
    pendingCount,
    failedCount,
    totalBytes,
    totalDurationSec: Math.round(totalDurationSec * 100) / 100,
  };
}

export async function loadManifest(): Promise<VoiceManifest | null> {
  try {
    const raw = await fs.readFile(MANIFEST_PATH, 'utf-8');
    return JSON.parse(raw) as VoiceManifest;
  } catch {
    return null;
  }
}

export async function saveManifest(manifest: VoiceManifest): Promise<void> {
  await fs.mkdir(PUBLIC_AUDIO_DIR, { recursive: true });
  manifest.stats = computeManifestStats(manifest.entries);
  manifest.generatedAt = new Date().toISOString();
  const tmpPath = `${MANIFEST_PATH}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(manifest, null, 2), 'utf-8');
  await fs.rename(tmpPath, MANIFEST_PATH);
}

/**
 * Resolves a manifest entry's audio file path safely inside VOICES_ROOT_DIR.
 */
export function resolveSafeVoiceFilePath(entry: VoiceManifestEntry): string {
  const rel = entry.audioPath.replace(/^\/audio\/voices\//, '');
  const resolved = path.resolve(VOICES_ROOT_DIR, rel);
  if (!resolved.startsWith(VOICES_ROOT_DIR + path.sep)) {
    throw new Error(`Invalid voice output path outside voices directory: ${entry.audioPath}`);
  }
  return resolved;
}

/**
 * Reconciles freshly discovered dialogues with any existing voice-manifest.json
 * and on-disk MP3 files so already-generated assets are preserved via contentHash!
 */
export async function scanAndSyncManifest(persist = true): Promise<VoiceManifest> {
  const discovered = await discoverAllDialogues();
  const existing = await loadManifest();
  const existingMap = new Map<string, VoiceManifestEntry>();
  if (existing) {
    for (const e of existing.entries) {
      existingMap.set(e.id, e);
    }
  }

  const merged: VoiceManifestEntry[] = [];
  for (const entry of discovered) {
    const prev = existingMap.get(entry.id);
    const diskPath = resolveSafeVoiceFilePath(entry);
    let fileStat: { size: number } | null = null;
    try {
      const st = await fs.stat(diskPath);
      if (st.isFile() && st.size > 500) {
        fileStat = { size: st.size };
      }
    } catch {
      fileStat = null;
    }

    const RECOVERABLE_UNCHANGED_IDS = new Set(['arif_pro_01', 'narrator_ch6_01', 'narrator_ch6_02']);

    if (prev && prev.contentHash === entry.contentHash && prev.status === 'generated' && fileStat) {
      merged.push({
        ...entry,
        status: 'generated',
        durationSec: prev.durationSec,
        fileSizeBytes: fileStat.size,
        updatedAt: prev.updatedAt,
      });
    } else if (fileStat && prev && prev.durationSec > 0 && prev.textBn === entry.textBn) {
      merged.push({
        ...entry,
        status: 'generated',
        durationSec: prev.durationSec,
        fileSizeBytes: fileStat.size,
        updatedAt: prev.updatedAt,
      });
    } else if (fileStat && RECOVERABLE_UNCHANGED_IDS.has(entry.id)) {
      let probedDuration = prev?.durationSec ?? 0;
      if (probedDuration <= 0.1) {
        try {
          const { stdout } = await execFileAsync('ffprobe', [
            '-v',
            'error',
            '-show_entries',
            'format=duration',
            '-of',
            'default=noprint_wrappers=1:nokey=1',
            diskPath,
          ]);
          const parsed = parseFloat(stdout.trim());
          if (Number.isFinite(parsed) && parsed > 0.2) {
            probedDuration = Math.round(parsed * 100) / 100;
          }
        } catch {
          probedDuration = 0;
        }
      }
      if (probedDuration > 0.2) {
        merged.push({
          ...entry,
          status: 'generated',
          durationSec: probedDuration,
          fileSizeBytes: fileStat.size,
          updatedAt: prev?.updatedAt ?? new Date().toISOString(),
        });
      } else {
        merged.push(entry);
      }
    } else {
      merged.push(entry);
    }
  }

  const manifest: VoiceManifest = {
    version: 1,
    generatedAt: new Date().toISOString(),
    gameTitle: 'NISHI: The Midnight Call',
    language: 'bn-BD',
    stats: computeManifestStats(merged),
    entries: merged,
  };
  if (persist) await saveManifest(manifest);
  return manifest;
}

function wrapPcmAsWav(pcmBuffer: Buffer, sampleRate = 24000, channels = 1, bitsPerSample = 16): Buffer {
  const byteRate = sampleRate * channels * (bitsPerSample / 8);
  const blockAlign = channels * (bitsPerSample / 8);
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcmBuffer.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcmBuffer.length, 40);
  return Buffer.concat([header, pcmBuffer]);
}

async function transcodeWavToMp3(wavBuffer: Buffer, outMp3Path: string): Promise<{ durationSec: number; fileSizeBytes: number }> {
  await fs.mkdir(path.dirname(outMp3Path), { recursive: true });
  const rand = crypto.randomBytes(8).toString('hex');
  const tmpWav = path.join(os.tmpdir(), `nishi_tts_${rand}.wav`);
  const tmpMp3 = `${outMp3Path}.${rand}.tmp.mp3`;
  try {
    await fs.writeFile(tmpWav, wavBuffer);
    await execFileAsync('ffmpeg', [
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      tmpWav,
      '-ac',
      '1',
      '-ar',
      '24000',
      '-b:a',
      '64k',
      '-af',
      'loudnorm=I=-16:TP=-1.5:LRA=11',
      tmpMp3,
    ]);

    const st = await fs.stat(tmpMp3);
    if (!st.isFile() || st.size < 500) {
      throw new Error(`Transcoded MP3 is unexpectedly small (${st.size} bytes)`);
    }

    let durationSec = 0;
    try {
      const { stdout } = await execFileAsync('ffprobe', [
        '-v',
        'error',
        '-select_streams',
        'a:0',
        '-show_entries',
        'format=duration',
        '-of',
        'default=noprint_wrappers=1:nokey=1',
        tmpMp3,
      ]);
      const parsed = parseFloat(stdout.trim());
      if (Number.isFinite(parsed) && parsed > 0) {
        durationSec = Math.round(parsed * 100) / 100;
      }
    } catch {
      // Fallback: estimate duration from 24kHz 16-bit mono WAV payload bytes
      durationSec = Math.round((Math.max(0, wavBuffer.length - 44) / (24000 * 2)) * 100) / 100;
    }

    if (durationSec <= 0.25) {
      throw new Error(`Measured audio duration is invalid (${durationSec}s)`);
    }

    // Atomic move so incomplete or corrupt files are never exposed as ready assets
    await fs.rename(tmpMp3, outMp3Path);
    return { durationSec, fileSizeBytes: st.size };
  } catch (err) {
    await fs.unlink(tmpMp3).catch(() => {});
    throw err;
  } finally {
    await fs.unlink(tmpWav).catch(() => {});
  }
}

export class QuotaExhaustedError extends Error {
  public readonly isDailyQuota: boolean;
  constructor(message: string, isDailyQuota = false) {
    super(message);
    this.name = 'QuotaExhaustedError';
    this.isDailyQuota = isDailyQuota;
  }
}

function parseRetryDelayMs(errMsg: string): number | null {
  const m = errMsg.match(/retry(?:Delay| in)\s*[:"]?\s*(\d+(?:\.\d+)?)s/i);
  if (!m) return null;
  const sec = parseFloat(m[1]);
  if (!Number.isFinite(sec) || sec <= 0) return null;
  return Math.min(35_000, Math.ceil(sec * 1000) + 600);
}

function isDailyQuotaMessage(errMsg: string): boolean {
  const lower = errMsg.toLowerCase();
  return (
    lower.includes('perday') ||
    lower.includes('per_day') ||
    lower.includes('daily') ||
    lower.includes('rpd') ||
    lower.includes('quota exceeded for metric') && lower.includes('day')
  );
}

let model38FlashExhausted = false;
let model38LiteExhausted = false;
let model25Exhausted = false;
let lastTtsRequestAt = 0;

export function resetQuotaCircuitBreakers(): void {
  model38FlashExhausted = false;
  model38LiteExhausted = false;
  model25Exhausted = false;
}

export async function generateSingleVoiceAsset(
  entry: VoiceManifestEntry,
  maxRetries = 2,
): Promise<{ durationSec: number; fileSizeBytes: number; modelUsed: string }> {
  const ai = getTtsClient();
  const spokenText = sanitizeTextForSpeech(entry.textBn);
  const outMp3Path = resolveSafeVoiceFilePath(entry);

  // Build ordered candidate models for this entry without using paid-only models
  const candidates: Array<'gemini-3.8-flash-tts' | 'gemini-3.8-flash-lite-tts' | 'gemini-2.5-flash-preview-tts'> = [];
  if (entry.model === 'gemini-3.8-flash-tts') {
    if (!model38FlashExhausted) candidates.push('gemini-3.8-flash-tts');
    if (!model38LiteExhausted) candidates.push('gemini-3.8-flash-lite-tts');
    if (!model25Exhausted) candidates.push('gemini-2.5-flash-preview-tts');
  } else {
    if (!model38LiteExhausted) candidates.push('gemini-3.8-flash-lite-tts');
    if (!model38FlashExhausted) candidates.push('gemini-3.8-flash-tts');
    if (!model25Exhausted) candidates.push('gemini-2.5-flash-preview-tts');
  }

  if (candidates.length === 0) {
    throw new QuotaExhaustedError('All free-tier Gemini TTS model quotas are currently exhausted.', true);
  }

  let lastErr: unknown;
  for (const modelToUse of candidates) {
    const is25 = modelToUse === 'gemini-2.5-flash-preview-tts';
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      // Smooth per-request pacing to avoid burst RPM throttling
      const minGapMs = is25 ? 6200 : 1800;
      const waitMs = Math.max(0, minGapMs - (Date.now() - lastTtsRequestAt));
      if (waitMs > 0) await new Promise((r) => setTimeout(r, waitMs));
      lastTtsRequestAt = Date.now();

      try {
        const response = is25
          ? await ai.models.generateContent({
              model: 'gemini-2.5-flash-preview-tts',
              contents: [
                {
                  role: 'user',
                  parts: [
                    {
                      text: `Say naturally in Bangladeshi Bengali (${entry.speakingStyle}): ${spokenText}`,
                    },
                  ],
                },
              ],
              config: {
                responseModalities: ['AUDIO'],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: {
                      voiceName: entry.voiceName,
                    },
                  },
                },
              },
            })
          : await ai.models.generateContent({
              model: modelToUse,
              contents: [
                {
                  role: 'user',
                  parts: [
                    {
                      text: spokenText,
                      speechMetadata: {
                        style: entry.speakingStyle,
                      },
                    } as Record<string, unknown>,
                  ],
                },
              ],
              config: {
                responseModalities: ['AUDIO'],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: {
                      voiceName: entry.voiceName,
                    },
                  },
                },
              },
            });

        const part = response.candidates?.[0]?.content?.parts?.[0];
        const base64Audio = part?.inlineData?.data;
        if (!base64Audio) {
          throw new Error('Gemini TTS response contained no inlineData audio.');
        }

        const rawBuf = Buffer.from(base64Audio, 'base64');
        if (rawBuf.length < 512) {
          throw new Error(`Gemini TTS returned corrupted/empty audio (${rawBuf.length} bytes).`);
        }

        const isRiffWav =
          rawBuf.length > 12 &&
          rawBuf.subarray(0, 4).toString('ascii') === 'RIFF' &&
          rawBuf.subarray(8, 12).toString('ascii') === 'WAVE';
        const wavBuf = isRiffWav ? rawBuf : wrapPcmAsWav(rawBuf);

        const { durationSec, fileSizeBytes } = await transcodeWavToMp3(wavBuf, outMp3Path);
        return { durationSec, fileSizeBytes, modelUsed: modelToUse };
      } catch (err: unknown) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : String(err);
        const isNotFound = msg.includes('404') || msg.includes('NOT_FOUND');
        const isRateLimit = msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED');
        const isDaily = isDailyQuotaMessage(msg);

        if (isNotFound || (isRateLimit && isDaily)) {
          if (modelToUse === 'gemini-3.8-flash-tts') model38FlashExhausted = true;
          if (modelToUse === 'gemini-3.8-flash-lite-tts') model38LiteExhausted = true;
          if (modelToUse === 'gemini-2.5-flash-preview-tts') model25Exhausted = true;
          // Move immediately to next candidate model instead of hammering exhausted quota
          break;
        }

        if (isRateLimit) {
          if (attempt < maxRetries) {
            const delayMs = parseRetryDelayMs(msg) ?? (is25 ? 12_000 : 6_000);
            await new Promise((r) => setTimeout(r, delayMs));
            continue;
          }
          // Exhausted retries on this model — trip its breaker and try next candidate
          if (modelToUse === 'gemini-3.8-flash-tts') model38FlashExhausted = true;
          if (modelToUse === 'gemini-3.8-flash-lite-tts') model38LiteExhausted = true;
          if (modelToUse === 'gemini-2.5-flash-preview-tts') model25Exhausted = true;
          break;
        }

        // Transient non-quota error
        if (attempt < maxRetries) {
          await new Promise((r) => setTimeout(r, 1500));
          continue;
        }
        break;
      }
    }
  }

  if (model38FlashExhausted && model38LiteExhausted && model25Exhausted) {
    const msg = lastErr instanceof Error ? lastErr.message : String(lastErr);
    throw new QuotaExhaustedError(`Gemini TTS quota exhausted across available free-tier models: ${msg}`, true);
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}

export interface BatchGenerationOptions {
  chapter?: ChapterId | 'global';
  character?: VoiceCharacterId;
  ids?: string[];
  force?: boolean;
  limit?: number;
  concurrency?: number;
  shouldCancel?: () => boolean;
  onProgress?: (info: {
    currentId: string;
    completedInBatch: number;
    totalInBatch: number;
    status: 'generated' | 'failed' | 'skipped';
    durationSec?: number;
    fileSizeBytes?: number;
    error?: string;
  }) => void;
}

export interface BatchGenerationResult {
  totalTargeted: number;
  generatedNow: number;
  skippedCached: number;
  failedNow: number;
  quotaStopped: boolean;
  cancelled: boolean;
  requestsMade: number;
  manifest: VoiceManifest;
}

export async function runVoiceGenerationBatch(options: BatchGenerationOptions = {}): Promise<BatchGenerationResult> {
  resetQuotaCircuitBreakers();
  const manifest = await scanAndSyncManifest();

  const filtered = manifest.entries.filter((e) => {
    if (options.ids && options.ids.length > 0 && !options.ids.includes(e.id)) return false;
    if (options.chapter && e.chapter !== options.chapter) return false;
    if (options.character && e.speaker !== options.character) return false;
    if (!options.force && e.status === 'generated') return false;
    return true;
  });

  // Sort strictly by 9-tier canonical priority (mandatory story -> inner thoughts -> instructions -> Maya -> Nishi -> Final Diary -> Endings -> Supporting NPCs -> Optional ambience)
  const CHAPTER_ORDER: Record<string, number> = {
    prologue: 0,
    chapter1: 1,
    chapter2: 2,
    chapter3: 3,
    chapter4: 4,
    chapter5: 5,
    chapter6: 6,
    global: 7,
  };
  let targets: VoiceManifestEntry[] = [...filtered].sort((a, b) => {
    const tierDiff = (a.generationTier ?? 5) - (b.generationTier ?? 5);
    if (tierDiff !== 0) return tierDiff;
    return (CHAPTER_ORDER[a.chapter] ?? 9) - (CHAPTER_ORDER[b.chapter] ?? 9);
  });

  if (options.limit && options.limit > 0) {
    targets = targets.slice(0, options.limit);
  }

  // Serial execution (concurrency 1) guarantees clean quota pacing & deterministic priority order
  const concurrency = Math.max(1, Math.min(2, options.concurrency ?? 1));
  let generatedNow = 0;
  let failedNow = 0;
  let requestsMade = 0;
  let completedInBatch = 0;
  let quotaExhausted = false;
  let cancelled = false;
  let queueIndex = 0;
  let saveLock: Promise<void> = Promise.resolve();

  const persistSafely = async () => {
    saveLock = saveLock.then(() => saveManifest(manifest));
    await saveLock;
  };

  const worker = async () => {
    while (queueIndex < targets.length) {
      if (options.shouldCancel?.() || quotaExhausted) {
        if (options.shouldCancel?.()) cancelled = true;
        return;
      }
      const idx = queueIndex++;
      const entry = targets[idx];
      if (!entry) break;

      requestsMade++;
      try {
        const res = await generateSingleVoiceAsset(entry, 2);
        entry.status = 'generated';
        entry.durationSec = res.durationSec;
        entry.fileSizeBytes = res.fileSizeBytes;
        entry.errorMessage = undefined;
        entry.updatedAt = new Date().toISOString();
        generatedNow++;
        completedInBatch++;
        await persistSafely();
        options.onProgress?.({
          currentId: entry.id,
          completedInBatch,
          totalInBatch: targets.length,
          status: 'generated',
          durationSec: res.durationSec,
          fileSizeBytes: res.fileSizeBytes,
        });
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        if (err instanceof QuotaExhaustedError || message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
          // Stop batch safely on quota exhaustion and keep this & remaining entries cleanly pending for later resume
          quotaExhausted = true;
          entry.status = 'pending';
          entry.errorMessage = `Paused by API quota: ${message.slice(0, 180)}`;
          entry.updatedAt = new Date().toISOString();
          await persistSafely();
          options.onProgress?.({
            currentId: entry.id,
            completedInBatch,
            totalInBatch: targets.length,
            status: 'skipped',
            error: entry.errorMessage,
          });
          return;
        }

        entry.status = 'failed';
        entry.errorMessage = message.slice(0, 240);
        entry.updatedAt = new Date().toISOString();
        failedNow++;
        completedInBatch++;
        await persistSafely();
        options.onProgress?.({
          currentId: entry.id,
          completedInBatch,
          totalInBatch: targets.length,
          status: 'failed',
          error: entry.errorMessage,
        });
      }
    }
  };

  await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(1, targets.length)) }, () => worker()));
  await persistSafely();

  return {
    totalTargeted: targets.length,
    generatedNow,
    skippedCached: manifest.stats.generatedCount - generatedNow,
    failedNow,
    quotaStopped: quotaExhausted,
    cancelled,
    requestsMade,
    manifest,
  };
}
