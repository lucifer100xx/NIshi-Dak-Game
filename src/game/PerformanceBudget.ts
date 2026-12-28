import type { EffectiveGraphicsQuality } from './types';

export function usesBloom(quality: EffectiveGraphicsQuality): boolean {
  return quality === 'high' || quality === 'cinematic';
}

export function renderIntervalMs(menu: boolean, touch: boolean, mobileTarget: 30 | 60, software = false): number {
  return menu || software || (touch && mobileTarget === 30) ? 31 : 0;
}

export function simulationFrame(rawSeconds: number): { duration: number; count: number; step: number } {
  // Prevent a spiral of death after stalls while preserving ordinary slow frames.
  const duration = Math.min(0.20, Math.max(0.001, Number.isFinite(rawSeconds) ? rawSeconds : 0.001));
  const count = Math.ceil(duration / 0.05);
  return { duration, count, step: duration / count };
}

export function renderPixelRatio(opts: {
  width: number; height: number; dpr: number; resolutionScale: number;
  quality: EffectiveGraphicsQuality; touch: boolean; software: boolean;
}): number {
  const { width, height, dpr, quality, touch, software } = opts;
  const qualityCap = { low: 1, medium: 1.25, high: 1.5, cinematic: 2 }[quality];
  const mobileCap = quality === 'cinematic' ? 1.75 : qualityCap;
  const base = Math.min(software ? 1 : (touch ? mobileCap : qualityCap), Math.max(0.5, dpr));
  const scale = Math.min(1, Math.max(0.5, opts.resolutionScale));
  const budget = software ? 230400 : ({ low: 900000, medium: 1400000, high: 2600000, cinematic: 4000000 }[quality] * (touch ? 0.8 : 1));
  const budgetRatio = Math.sqrt(budget / (Math.max(1, width) * Math.max(1, height)));
  // Permit <0.5 for very large software-rendered screens to respect the pixel budget.
  return Math.max(0.25, Math.min(base * scale * (quality === 'low' ? 0.8 : 1), budgetRatio * scale));
}

/** Frame-rate independent visual fade, equivalent to repeating the reference blend at 60 Hz. */
export function visualBlend(referenceBlend:number, seconds:number):number {
  const blend=Math.max(0,Math.min(1,referenceBlend));
  const dt=Math.max(0,Math.min(.2,Number.isFinite(seconds)?seconds:0));
  return 1-Math.pow(1-blend,dt*60);
}
