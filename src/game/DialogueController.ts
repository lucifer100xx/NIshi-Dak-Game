import type { VoiceAudioEngine } from '../voice/VoiceAudioEngine';
import type {
  ChapterId,
  DialogueLine,
  DialoguePlaybackHUD,
  SubtitleHistoryEntry,
} from './types';

export type DialogueControllerState =
  | 'IDLE'
  | 'LOADING_AUDIO'
  | 'PLAYING_DIALOGUE'
  | 'PAUSED'
  | 'COMPLETED'
  | 'SKIPPED';

export type DialogueMode = 'blocking' | 'ambient';

export interface EnqueueDialogueOptions {
  lines: DialogueLine[];
  mode?: DialogueMode;
  chapter?: ChapterId;
  sequenceId?: string;
  onComplete?: () => void;
  onLineStart?: (line: DialogueLine, index: number) => void;
  recordHistory?: boolean;
}

interface QueuedSequence {
  sequenceId?: string;
  chapter?: ChapterId;
  mode: DialogueMode;
  lines: DialogueLine[];
  onComplete?: () => void;
  onLineStart?: (line: DialogueLine, index: number) => void;
  recordHistory: boolean;
}

/**
 * Centralized audio-driven Dialogue Controller for NISHI: The Midnight Call.
 *
 * Enforces:
 * - Explicit state machine: IDLE | LOADING_AUDIO | PLAYING_DIALOGUE | PAUSED | COMPLETED | SKIPPED
 * - Mode A ('blocking'): Locks player movement, interactions, chapter transitions, enemy AI,
 *   and objective updates until every audio clip completes naturally or the player clicks Skip.
 * - Mode B ('ambient'): Allows exploration during subtle inner thoughts or Nishi whispers,
 *   queuing cleanly without overlapping voices.
 * - Audio-driven timing: Uses real AudioContext clock from VoiceAudioEngine when voice audio
 *   exists; gracefully falls back to natural Bengali reading time if audio is missing/muted/failed,
 *   ensuring zero softlocks while logging missing IDs for developer audits.
 * - Safe Replay: Replaying lines from Dialogue History never re-triggers gameplay rewards or flags.
 */
export class DialogueController {
  private voiceEngine: VoiceAudioEngine;
  private state: DialogueControllerState = 'IDLE';
  private queue: QueuedSequence[] = [];
  private activeSeq: QueuedSequence | null = null;
  private lineIndex = -1;
  private activeLine: DialogueLine | null = null;

  private audioDriven = false;
  private pendingAudio = false;
  private pendingAudioElapsed = 0;
  private usingFallbackSpeech = false;
  private activeVoiceId: string | null = null;
  private gapRemaining = 0;
  private fallbackElapsed = 0;
  private fallbackDuration = 4.0;
  private isPaused = false;
  private isReplaying = false;
  private playToken = 0;

  private history: SubtitleHistoryEntry[] = [];
  private missingAudioIds = new Set<string>();
  private completedSequenceIds = new Set<string>();
  private getVoiceVolume: () => number;
  private onStateChanged?: () => void;

  constructor(
    voiceEngine: VoiceAudioEngine,
    getVoiceVolume: () => number,
    onStateChanged?: () => void,
  ) {
    this.voiceEngine = voiceEngine;
    this.getVoiceVolume = getVoiceVolume;
    this.onStateChanged = onStateChanged;
  }

  public getState(): DialogueControllerState {
    return this.state;
  }

  public isActive(): boolean {
    return this.activeLine !== null && (this.state === 'LOADING_AUDIO' || this.state === 'PLAYING_DIALOGUE' || this.state === 'PAUSED');
  }

  public isBlocking(): boolean {
    return this.isActive() && this.activeSeq?.mode === 'blocking' && !this.isReplaying;
  }

  public getCurrentLine(): DialogueLine | null {
    return this.activeLine;
  }

  public getHistory(): SubtitleHistoryEntry[] {
    return this.history;
  }

  public getMissingAudioCount(): number {
    return this.missingAudioIds.size;
  }

  public getMissingAudioIds(): string[] {
    return Array.from(this.missingAudioIds);
  }

  public hasCompletedSequence(sequenceId: string): boolean {
    return this.completedSequenceIds.has(sequenceId);
  }

  public setCompletedSequences(ids: string[]): void {
    this.completedSequenceIds = new Set(ids);
  }

  public getCompletedSequences(): string[] {
    return Array.from(this.completedSequenceIds);
  }

  public getPlaybackHUD(): DialoguePlaybackHUD {
    if (!this.activeLine || this.state === 'IDLE' || this.state === 'COMPLETED' || this.state === 'SKIPPED') {
      return {
        active: false,
        blocking: false,
        paused: false,
        progress: 0,
        elapsedSec: 0,
        durationSec: 0,
        isInnerThought: false,
        voiceId: null,
        hasAudio: false,
        usingFallbackSpeech: false,
      };
    }

    const isInner = this.inferIsInnerThought(this.activeLine);
    if (this.audioDriven) {
      const st = this.voiceEngine.getMainPlaybackState();
      if (st.active) {
        return {
          active: true,
          blocking: this.isBlocking(),
          paused: this.isPaused || st.paused,
          progress: st.progress,
          elapsedSec: st.elapsedSec,
          durationSec: st.durationSec,
          isInnerThought: isInner,
          voiceId: st.entryId ?? this.activeVoiceId,
          hasAudio: true,
          usingFallbackSpeech: st.usingFallbackSpeech,
        };
      }
    }

    const dur = Math.max(0.5, this.fallbackDuration);
    const el = Math.min(dur, this.fallbackElapsed);
    return {
      active: true,
      blocking: this.isBlocking(),
      paused: this.isPaused,
      progress: Math.min(1, el / dur),
      elapsedSec: el,
      durationSec: dur,
      isInnerThought: isInner,
      voiceId: this.activeVoiceId,
      hasAudio: this.audioDriven,
      usingFallbackSpeech: this.usingFallbackSpeech,
    };
  }

  public enqueue(options: EnqueueDialogueOptions): void {
    if (!options.lines || options.lines.length === 0) {
      options.onComplete?.();
      return;
    }

    const mode: DialogueMode =
      options.mode ??
      (options.lines.some((l) => l.blocking) || options.lines.length > 1 || Boolean(options.onComplete)
        ? 'blocking'
        : 'ambient');

    const seq: QueuedSequence = {
      sequenceId: options.sequenceId,
      chapter: options.chapter,
      mode,
      lines: options.lines.map((l) => ({ ...l })),
      onComplete: options.onComplete,
      onLineStart: options.onLineStart,
      recordHistory: options.recordHistory !== false,
    };

    // Repeated taps/rapid interact frames cannot queue the same active sequence twice.
    // Explicit sequence IDs are authoritative; otherwise only identical ambient sequences
    // in the same chapter are suppressed. Deliberate repeat after completion still works.
    const duplicate = (existing: QueuedSequence) => {
      if (seq.sequenceId && existing.sequenceId === seq.sequenceId) return true;
      return seq.mode === 'ambient' && existing.mode === 'ambient' &&
        seq.chapter === existing.chapter && seq.lines.length === existing.lines.length &&
        seq.lines.every((l, i) => l.id === existing.lines[i].id && l.text.bn === existing.lines[i].text.bn);
    };
    if ((!this.isReplaying && this.activeSeq && duplicate(this.activeSeq)) ||
      this.queue.some(duplicate)) return;

    // If a blocking story sequence arrives while an ambient/replay line is playing, preempt cleanly
    if (mode === 'blocking' && this.activeSeq && (this.activeSeq.mode === 'ambient' || this.isReplaying)) {
      this.playToken++;
      this.voiceEngine.stopMain();
      this.activeSeq = null;
      this.activeLine = null;
      this.isReplaying = false;
      this.state = 'IDLE';
    }

    // Decode first lines now so voice starts with the subtitle, not after it
    seq.lines.slice(0, 2).forEach((l) => this.voiceEngine.preloadLine(l.id, l.text.bn));
    this.queue.push(seq);
    if (!this.activeSeq) {
      this.startNextSequence();
    }
  }

  /**
   * Replays a past dialogue line from History / Journal.
   * Strictly non-blocking and NEVER fires gameplay rewards or modifies story flags.
   */
  public replayHistoryEntry(entry: SubtitleHistoryEntry): void {
    if (this.isBlocking()) return;
    this.playToken++;
    this.voiceEngine.stopMain();
    this.activeSeq = {
      mode: 'ambient',
      chapter: entry.chapter,
      lines: [
        {
          id: entry.voiceId,
          speaker: entry.speaker,
          text: entry.text,
          isWhisper: entry.isWhisper,
          isInnerThought: entry.isInnerThought,
        },
      ],
      recordHistory: false,
    };
    this.isReplaying = true;
    this.lineIndex = -1;
    this.advanceLine();
  }

  public pause(): void {
    if (!this.isActive() || this.isPaused) return;
    this.isPaused = true;
    this.state = 'PAUSED';
    // A pending decode can complete while paused; suspend audio before it starts.
    this.voiceEngine.pause();
    this.onStateChanged?.();
  }

  public resume(): void {
    if (!this.isPaused) return;
    this.isPaused = false;
    if (this.activeLine) {
      this.state = this.pendingAudio ? 'LOADING_AUDIO' : 'PLAYING_DIALOGUE';
      this.voiceEngine.resume();
    }
    this.onStateChanged?.();
  }

  public togglePause(): void {
    if (this.isPaused) this.resume();
    else this.pause();
  }

  /**
   * Explicit player Skip: stops active audio immediately, advances to next line or completes sequence,
   * and ALWAYS runs onComplete so mandatory story flags & transitions are never softlocked.
   */
  public skipLine(): void {
    if (!this.activeSeq) return;
    this.playToken++;
    this.gapRemaining = 0;
    this.voiceEngine.stopMain();
    this.isPaused = false;
    this.audioDriven = false;
    this.pendingAudio = false;
    this.usingFallbackSpeech = false;
    this.state = 'SKIPPED';
    this.advanceLine();
  }

  public skipSequence(): void {
    if (!this.activeSeq) return;
    this.playToken++;
    this.gapRemaining = 0;
    this.voiceEngine.stopMain();
    this.isPaused = false;
    this.audioDriven = false;
    this.pendingAudio = false;
    this.usingFallbackSpeech = false;
    const finished = this.activeSeq;
    this.activeSeq = null;
    this.activeLine = null;
    this.isReplaying = false;
    this.state = 'SKIPPED';
    if (finished.sequenceId) {
      this.completedSequenceIds.add(finished.sequenceId);
    }
    this.onStateChanged?.();
    try {
      finished.onComplete?.();
    } finally {
      if (!this.activeSeq && this.queue.length > 0) {
        this.startNextSequence();
      } else if (!this.activeSeq) {
        this.state = 'IDLE';
      }
    }
  }

  public update(dt: number): void {
    if (!this.activeLine || this.isPaused) return;
    if (this.state === 'LOADING_AUDIO' && this.pendingAudio) {
      this.pendingAudioElapsed += Math.max(0, Number.isFinite(dt) ? dt : 0);
      if (this.pendingAudioElapsed >= 13) {
        // A stalled AudioContext, fetch or decoder must not softlock the story.
        // Revoke the lease so a late completion cannot interrupt the next scene.
        this.playToken++;
        this.voiceEngine.stopMain();
        this.missingAudioIds.add(`${this.activeVoiceId ?? this.activeLine.text.bn.slice(0,32)} (voice_timeout)`);
        this.pendingAudio = false;
        this.audioDriven = false;
        this.usingFallbackSpeech = false;
        this.fallbackElapsed = 0;
        this.state = 'PLAYING_DIALOGUE';
        this.onStateChanged?.();
      }
      return;
    }
    if (this.state !== 'PLAYING_DIALOGUE') return;

    // Short breath between lines: next subtitle only after voice fully ended + gap
    if (this.gapRemaining > 0) {
      this.gapRemaining -= dt;
      if (this.gapRemaining <= 0) this.advanceLine();
      return;
    }

    if (this.audioDriven) {
      const st = this.voiceEngine.getMainPlaybackState();
      // Never advance audio clock while Web Audio is suspended (e.g., mobile background/rotation/fullscreen transition)
      if (st.paused) return;
      this.fallbackElapsed += dt;
      if (!st.active && this.fallbackElapsed > 0.35) {
        this.advanceLine();
      } else if (this.fallbackElapsed > Math.max(this.fallbackDuration + 6.0, 55)) {
        this.voiceEngine.stopMain();
        this.advanceLine();
      }
      return;
    }

    this.fallbackElapsed += dt;
    if (this.fallbackElapsed >= this.fallbackDuration) {
      this.advanceLine();
    }
  }

  /**
   * Hard reset for death, checkpoint reload, chapter jump, or return to main menu.
   * Stops all audio and clears all locks safely.
   */
  public reset(clearHistory = false): void {
    this.playToken++;
    this.voiceEngine.stopAll();
    this.queue = [];
    this.activeSeq = null;
    this.activeLine = null;
    this.lineIndex = -1;
    this.audioDriven = false;
    this.pendingAudio = false;
    this.usingFallbackSpeech = false;
    this.activeVoiceId = null;
    this.isPaused = false;
    this.isReplaying = false;
    this.fallbackElapsed = 0;
    this.state = 'IDLE';
    if (clearHistory) {
      this.history = [];
    }
    this.onStateChanged?.();
  }

  private startNextSequence(): void {
    const next = this.queue.shift() ?? null;
    if (!next) {
      this.activeSeq = null;
      this.activeLine = null;
      this.state = 'IDLE';
      this.onStateChanged?.();
      return;
    }
    this.activeSeq = next;
    this.isReplaying = false;
    this.lineIndex = -1;
    this.advanceLine();
  }

  private advanceLine(): void {
    if (!this.activeSeq) {
      this.state = 'IDLE';
      return;
    }

    this.lineIndex++;
    if (this.lineIndex >= this.activeSeq.lines.length) {
      const finished = this.activeSeq;
      this.activeSeq = null;
      this.activeLine = null;
      this.activeVoiceId = null;
      this.audioDriven = false;
      this.pendingAudio = false;
      this.isReplaying = false;
      this.state = 'COMPLETED';
      if (finished.sequenceId) {
        this.completedSequenceIds.add(finished.sequenceId);
      }
      this.onStateChanged?.();
      try {
        finished.onComplete?.();
      } finally {
        if (!this.activeSeq && this.queue.length > 0) {
          this.startNextSequence();
        } else if (!this.activeSeq) {
          this.state = 'IDLE';
        }
      }
      return;
    }

    const line = this.activeSeq.lines[this.lineIndex];
    // Preload the following lines while this one plays
    this.activeSeq.lines.slice(this.lineIndex + 1, this.lineIndex + 3)
      .forEach((l) => this.voiceEngine.preloadLine(l.id, l.text.bn));
    this.gapRemaining = 0;
    this.activeLine = line;
    this.isPaused = false;
    this.fallbackElapsed = 0;
    this.fallbackDuration = this.estimateBengaliReadingTime(line);
    this.audioDriven = false;
    this.pendingAudio = false;
    this.usingFallbackSpeech = false;
    this.state = 'LOADING_AUDIO';
    this.pendingAudio = true;
    this.pendingAudioElapsed = 0;

    const matchedEntry = this.voiceEngine.findEntry(line.id, line.text.bn);
    this.activeVoiceId = matchedEntry?.id ?? line.id ?? null;

    if (this.activeSeq.recordHistory) {
      this.pushHistory(line, this.activeVoiceId ?? undefined, this.activeSeq.chapter);
    }

    this.activeSeq.onLineStart?.(line, this.lineIndex);
    this.onStateChanged?.();

    const token = ++this.playToken;
    const isInner = this.inferIsInnerThought(line);
    const voiceMuted = this.getVoiceVolume() <= 0.01;

    if (voiceMuted) {
      this.pendingAudio = false;
      // Muted voice still renders subtitles smoothly on natural reading timer with zero softlock
      this.state = 'PLAYING_DIALOGUE';
      this.onStateChanged?.();
      return;
    }

    const speakerKey = this.inferSpeakerKey(line);

    void this.voiceEngine
      .play({
        id: line.id,
        textBn: line.text.bn,
        speakerKey,
        pan: isInner ? 0 : line.pan,
        worldPos: isInner ? undefined : line.worldPos,
        isWhisper: line.isWhisper,
        isInnerThought: isInner,
        priority: this.activeSeq.mode === 'blocking' ? 'story' : 'story',
        onStart: (entry, durationSec, usingFallback) => {
          if (token !== this.playToken) return;
          this.activeVoiceId = entry.id;
          this.pendingAudio = false;
          this.audioDriven = true;
          this.usingFallbackSpeech = Boolean(usingFallback);
          this.fallbackDuration = Math.max(durationSec, 0.8);
          this.fallbackElapsed = 0;
          if (this.activeLine) {
            this.activeLine.audioSynced = true;
            this.activeLine.duration = durationSec;
          }
          this.state = this.isPaused ? 'PAUSED' : 'PLAYING_DIALOGUE';
          this.onStateChanged?.();
        },
        onEnded: () => {
          if (token !== this.playToken) return;
          this.audioDriven = false;
          this.pendingAudio = false;
          this.usingFallbackSpeech = false;
          // Wait a beat after the voice truly ends before next subtitle
          this.gapRemaining = 0.35;
          this.state = 'PLAYING_DIALOGUE';
        },
        onError: (reason) => {
          if (token !== this.playToken) return;
          const missKey = line.id ?? line.text.bn.slice(0, 32);
          this.missingAudioIds.add(`${missKey} (${reason})`);
          this.audioDriven = false;
          this.pendingAudio = false;
          this.usingFallbackSpeech = false;
          this.state = this.isPaused ? 'PAUSED' : 'PLAYING_DIALOGUE';
          this.onStateChanged?.();
        },
      })
      .then((started) => {
        if (token !== this.playToken) return;
        if (!started && this.pendingAudio) {
          this.audioDriven = false;
          this.pendingAudio = false;
          this.usingFallbackSpeech = false;
          this.state = this.isPaused ? 'PAUSED' : 'PLAYING_DIALOGUE';
          this.onStateChanged?.();
        }
      });
  }

  private inferSpeakerKey(line: DialogueLine): string {
    const en = line.speaker.en.toLowerCase();
    const bn = line.speaker.bn;
    if (line.isWhisper || en.includes('nishi') || en.includes('voice') || bn.includes('নিশি')) return 'nishi';
    if (en.includes('boatman') || bn.includes('মাঝি')) return 'boatman';
    if (en.includes('dadi') || en.includes('grandmother') || bn.includes('দাদি')) return 'dadi';
    if (en.includes('maya') || bn.includes('মায়া')) return 'maya';
    if (en.includes('elderly villager') || bn.includes('বৃদ্ধ গ্রামবাসী')) return 'villager_elder';
    if (en.includes('female villager') || bn.includes('গৃহিণী')) return 'villager_female';
    if (en.includes('villager') || en.includes('tea') || bn.includes('দোকানি') || bn.includes('গ্রামের লোক')) return 'villager_male';
    if (en.includes('zamindar') || bn.includes('জমিদার')) return 'zamindar';
    if (en.includes('narrator') || bn.includes('কথক')) return 'narrator';
    return 'arif';
  }

  private inferIsInnerThought(line: DialogueLine): boolean {
    if (typeof line.isInnerThought === 'boolean') return line.isInnerThought;
    const spEn = line.speaker.en.toLowerCase();
    const spBn = line.speaker.bn;
    const isArif = spEn.includes('arif') || spBn.includes('আরিফ');
    return isArif && !line.worldPos;
  }

  private estimateBengaliReadingTime(line: DialogueLine): number {
    if (line.duration && line.duration >= 2.2) return line.duration;
    const wordCount = line.text.bn.trim().split(/\s+/).filter(Boolean).length;
    return Math.max(3.2, Math.min(9.5, 1.8 + wordCount * 0.36));
  }

  private pushHistory(line: DialogueLine, voiceId?: string, chapter?: ChapterId): void {
    const last = this.history[this.history.length - 1];
    if (last && last.text.bn === line.text.bn && Date.now() - last.timestamp < 1500) {
      return;
    }
    this.history.push({
      id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      voiceId,
      chapter,
      speaker: line.speaker,
      text: line.text,
      timestamp: Date.now(),
      isWhisper: line.isWhisper,
      isInnerThought: this.inferIsInnerThought(line),
    });
    if (this.history.length > 60) {
      this.history.shift();
    }
  }
}
