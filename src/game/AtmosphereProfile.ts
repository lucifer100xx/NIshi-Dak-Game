import type { ChapterId } from './types';
export interface SceneLightPalette {
  sky: number; ground: number; key: number; rim: number;
  fillIntensity: number; keyIntensity: number; rimIntensity: number;
}
// Subtle color separation without extra lights or geometry. Keep cover readable.
const PALETTES: Record<ChapterId|'menu',SceneLightPalette> = {
  menu:     {sky:0x6986a2,ground:0x1c251c,key:0x91b4cf,rim:0x6893b3,fillIntensity:.72,keyIntensity:1.05,rimIntensity:.46},
  prologue: {sky:0x8299a8,ground:0x363429,key:0x9db6ce,rim:0x718f9f,fillIntensity:1.05,keyIntensity:1.3,rimIntensity:.44},
  chapter1: {sky:0x7996b1,ground:0x32291d,key:0x9cb9d5,rim:0x7c9eae,fillIntensity:.61,keyIntensity:.86,rimIntensity:.48},
  chapter2: {sky:0x6d9597,ground:0x202e21,key:0xa1c4c8,rim:0x7aabb1,fillIntensity:.60,keyIntensity:.92,rimIntensity:.50},
  chapter3: {sky:0x7795b3,ground:0x223033,key:0xa4bfd6,rim:0x84a6c0,fillIntensity:.62,keyIntensity:.96,rimIntensity:.48},
  chapter4: {sky:0x7891a9,ground:0x302721,key:0xa0b4c9,rim:0x799bb4,fillIntensity:.57,keyIntensity:.86,rimIntensity:.49},
  chapter5: {sky:0x748497,ground:0x302821,key:0x9aaec5,rim:0x7c90a5,fillIntensity:.53,keyIntensity:.80,rimIntensity:.52},
  chapter6: {sky:0x8193b0,ground:0x2e2a34,key:0xb0c4db,rim:0x91a8c6,fillIntensity:.56,keyIntensity:.89,rimIntensity:.52},
};
export const sceneLightPalette=(chapter:ChapterId|'menu'):SceneLightPalette=>({...PALETTES[chapter]});
export function ambientScareAllowed(fear:number,reduced:boolean):boolean{
 return Number.isFinite(fear)&&fear<(reduced?65:84);
}
export function discoveryQuietSeconds(reduced:boolean):number{return reduced?9:5.5}
