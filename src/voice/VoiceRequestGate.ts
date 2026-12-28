export type VoicePriority = 'ambient' | 'story' | 'cinematic';
export interface VoiceRequestTicket {
  readonly serial: number;
  readonly key: string;
  readonly priority: VoicePriority;
}

/** Single-utterance lease acquired before any asynchronous manifest/decode work. */
export class VoiceRequestGate {
  private serial = 0;
  private current: VoiceRequestTicket | null = null;

  begin(key: string, priority: VoicePriority): VoiceRequestTicket | null {
    if (this.current && (
      (key !== '' && key === this.current.key) ||
      (priority === 'ambient' && this.current.priority !== 'ambient')
    )) return null;
    const ticket = { serial: ++this.serial, key, priority };
    this.current = ticket;
    return ticket;
  }

  isCurrent(ticket: VoiceRequestTicket): boolean {
    return this.current === ticket;
  }

  finish(ticket: VoiceRequestTicket): void {
    if (this.isCurrent(ticket)) this.current = null;
  }

  cancel(): void {
    this.current = null;
  }

  hasMain(): boolean {
    return this.current !== null && this.current.priority !== 'ambient';
  }
}
