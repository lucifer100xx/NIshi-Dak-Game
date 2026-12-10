import React from 'react';
import { Backpack, Flame, Pause, Volume2, VolumeX } from 'lucide-react';
import { CHAPTER_META, t, UI_STRINGS } from '../game/i18n';
import { GameSettings, HUDSnapshot } from '../game/types';

interface GameHUDProps {
  hud: HUDSnapshot;
  settings: GameSettings;
  isMuted: boolean;
  onPause: () => void;
  onOpenInventory: () => void;
  onToggleMute: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  settings,
  isMuted,
  onPause,
  onOpenInventory,
  onToggleMute,
}) => {
  const lang = settings.language;
  const fearRatio = Math.max(0, Math.min(1, hud.fear / 100));
  const fuelRatio = Math.max(0, Math.min(1, hud.lanternFuel / 100));
  const isChase = hud.enemyState === 'CHASING';

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Dynamic Fear & Horror Vignette (never unreadable) */}
      <div
        className="absolute inset-0 transition-opacity duration-300"
        style={{
          background: `radial-gradient(circle at center, transparent 42%, rgba(${isChase ? '52, 12, 14' : '6, 9, 13'}, ${
            0.38 + fearRatio * 0.42
          }) 100%)`,
        }}
      />

      {/* Top Row: Objective (Left) & Minimal Controls (Right) */}
      <div className="relative flex items-start justify-between p-4 sm:p-6">
        {/* Top-Left: Current Objective */}
        <div className="max-w-xs sm:max-w-md space-y-1">
          <div className="flex items-center gap-2 text-[11px] tracking-wider text-[#FFB65C]/90">
            <span className={lang === 'bn' ? 'font-bengali' : 'uppercase'}>
              {t(UI_STRINGS.objectiveHeader, lang)}
            </span>
            <span aria-hidden="true" className="text-white/30">
              ·
            </span>
            <span className={`text-[#829CB0] ${lang === 'bn' ? 'font-bengali' : ''}`}>
              {CHAPTER_META[hud.chapter].number}
            </span>
          </div>
          <p
            className={`text-sm sm:text-base text-[#F0EAE0] leading-snug drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)] ${
              lang === 'bn' ? 'font-bengali' : ''
            }`}
          >
            {t(hud.objective, lang)}
          </p>
        </div>

        {/* Top-Right: Mute, Inventory, Pause */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            onClick={onToggleMute}
            title={isMuted ? 'Unmute' : 'Mute'}
            className="w-9 h-9 flex items-center justify-center bg-[#0A0F15]/80 hover:bg-[#141E28] border border-white/10 text-[#C8D3DC] hover:text-[#FFB65C] transition-colors cursor-pointer"
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            onClick={onOpenInventory}
            title={t(UI_STRINGS.inventory, lang)}
            className="h-9 px-3 flex items-center gap-2 bg-[#0A0F15]/80 hover:bg-[#141E28] border border-white/10 text-xs text-[#C8D3DC] hover:text-[#FFB65C] transition-colors cursor-pointer"
          >
            <Backpack className="w-4 h-4" />
            <span className="hidden sm:inline font-mono-num">{hud.inventory.length}</span>
          </button>
          <button
            onClick={onPause}
            title={t(UI_STRINGS.pause, lang)}
            className="w-9 h-9 flex items-center justify-center bg-[#0A0F15]/80 hover:bg-[#141E28] border border-white/10 text-[#C8D3DC] hover:text-[#FFB65C] transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Transient Notification Banner */}
      {hud.notification && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 px-4 py-2 bg-[#0A0F15]/92 border border-[#FFB65C]/30 text-xs sm:text-sm text-[#F2E6D0] text-center max-w-md">
          <span className={lang === 'bn' ? 'font-bengali' : ''}>{t(hud.notification, lang)}</span>
        </div>
      )}

      {/* Center Contextual Interaction Prompt */}
      {hud.nearbyInteractable && !hud.voiceEncounter && !hud.activePuzzle && (
        <div className="absolute bottom-28 sm:bottom-32 left-1/2 -translate-x-1/2 flex items-center gap-2.5 px-4 py-2 bg-[#090E14]/90 border border-[#FFB65C]/45 text-sm text-[#F4ECE0]">
          <span className="px-1.5 py-0.5 text-xs font-mono-num bg-[#FFB65C]/20 text-[#FFB65C] border border-[#FFB65C]/50">
            E
          </span>
          <span className={lang === 'bn' ? 'font-bengali' : ''}>
            {t(hud.nearbyInteractable.label, lang)}
          </span>
        </div>
      )}

      {/* Bottom Perimeter Status Clusters */}
      <div className="absolute bottom-4 sm:bottom-6 inset-x-4 sm:inset-x-6 flex items-end justify-between gap-4">
        {/* Bottom-Left: Fear Meter + Stealth Cover State */}
        <div className="w-36 sm:w-44 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className={`text-[#9EB0BE] ${lang === 'bn' ? 'font-bengali' : ''}`}>
              {t(UI_STRINGS.fearLabel, lang)}
              {hud.isHiding && (
                <span className="text-[#82B89A] ml-2">
                  · {t(UI_STRINGS.hidingTag, lang)}
                </span>
              )}
            </span>
            <span
              className={`font-mono-num ${
                hud.fear >= 65 ? 'text-[#C85A5A]' : 'text-[#C8D3DC]'
              }`}
            >
              {hud.fear}%
            </span>
          </div>
          <div className="h-1.5 w-full bg-white/10 overflow-hidden">
            <div
              className="h-full transition-all duration-150"
              style={{
                width: `${fearRatio * 100}%`,
                backgroundColor: hud.fear >= 65 ? '#9B3434' : hud.fear >= 35 ? '#B87C44' : '#778A8E',
              }}
            />
          </div>
        </div>

        {/* Bottom-Right: Hurricane Lantern Fuel */}
        {hud.hasLantern && (
          <div className="w-36 sm:w-44 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 text-[#FFB65C]">
                <Flame className={`w-3.5 h-3.5 ${hud.lanternOn ? 'opacity-100' : 'opacity-35'}`} />
                <span className={lang === 'bn' ? 'font-bengali' : ''}>
                  {t(UI_STRINGS.fuelLabel, lang)} ·{' '}
                  {hud.lanternOn ? t(UI_STRINGS.lanternOn, lang) : t(UI_STRINGS.lanternOff, lang)}
                </span>
              </span>
              <span className="font-mono-num text-[#E2D6C2]">{hud.lanternFuel}%</span>
            </div>
            <div className="h-1.5 w-full bg-white/10 overflow-hidden">
              <div
                className="h-full transition-all duration-150"
                style={{
                  width: `${fuelRatio * 100}%`,
                  backgroundColor: hud.lanternOn ? '#FFB65C' : '#5F6C74',
                }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
