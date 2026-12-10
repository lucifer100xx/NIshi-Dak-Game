import React from 'react';
import { Backpack, Eye, Flame, Pause, ShieldCheck, Volume2, VolumeX } from 'lucide-react';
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
  const staminaRatio = Math.max(0, Math.min(1, hud.stamina / 100));
  const fuelRatio = Math.max(0, Math.min(1, hud.lanternFuel / 100));
  const isChase = hud.enemyState === 'CHASING';

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Dynamic Fear & Horror Vignette */}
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
        <div className="max-w-xs sm:max-w-md space-y-1">
          <div className="flex items-center gap-2 text-[11px] tracking-wider text-[#FFB65C]/90">
            <span className={lang === 'bn' ? 'font-bengali' : 'uppercase'}>
              {t(UI_STRINGS.objectiveHeader, lang)}
            </span>
            <span aria-hidden="true" className="text-white/30">
              ·
            </span>
            <span className="text-[#829CB0] font-mono-num">
              {CHAPTER_META[hud.chapter].number}
            </span>
            {hud.nightmareMode && (
              <span className="px-1.5 py-0.5 text-[10px] bg-[#3A1416] border border-[#8E3232]/60 text-[#F2C2C2] uppercase">
                {lang === 'bn' ? 'নাইটমেয়ার' : 'Nightmare'}
              </span>
            )}
          </div>
          <p
            className={`text-sm sm:text-base text-[#F0EAE0] leading-snug drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)] ${
              lang === 'bn' ? 'font-bengali' : ''
            }`}
          >
            {t(hud.objective, lang)}
          </p>
        </div>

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

      {/* Atmospheric Horror Director Flash / Whisper Note */}
      {hud.horrorFlashText && !hud.voiceEncounter && !hud.activePuzzle && (
        <div className="absolute top-32 left-1/2 -translate-x-1/2 px-5 py-2 bg-[#14090B]/88 border border-[#6B2020]/50 text-xs sm:text-sm text-[#EAD4D4] text-center max-w-lg">
          <span className={lang === 'bn' ? 'font-bengali' : 'italic'}>
            {t(hud.horrorFlashText, lang)}
          </span>
        </div>
      )}

      {/* Subtle Nishi Awareness Indicator (only when actively sensing player) */}
      {hud.enemyAwareness > 15 && !hud.inSafeZone && (
        <div className="absolute top-20 right-4 sm:right-6 w-40 bg-[#140A0C]/85 border border-[#7E2929]/55 px-3 py-1.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] text-[#E6A4A4]">
            <span className={`flex items-center gap-1 ${lang === 'bn' ? 'font-bengali' : ''}`}>
              <Eye className="w-3.5 h-3.5" />
              {t(UI_STRINGS.awarenessTag, lang)}
            </span>
            <span className="font-mono-num">{hud.enemyAwareness}%</span>
          </div>
          <div className="h-1 w-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-[#B93A3A] transition-all duration-150"
              style={{ width: `${Math.min(100, hud.enemyAwareness)}%` }}
            />
          </div>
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
        {/* Bottom-Left: Fear Meter + Stamina + Stealth/Safe Zone State */}
        <div className="w-40 sm:w-48 space-y-2">
          {hud.inSafeZone && (
            <div className="flex items-center gap-1.5 text-[11px] text-[#82B89A]">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span className={lang === 'bn' ? 'font-bengali' : ''}>
                {t(UI_STRINGS.safeZoneTag, lang)}
              </span>
            </div>
          )}

          {/* Stamina Bar (shown only when actively draining or recovering) */}
          {(hud.stamina < 99 || hud.isExhausted) && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className={`text-[#9EB0BE] ${lang === 'bn' ? 'font-bengali' : ''}`}>
                  {t(UI_STRINGS.staminaLabel, lang)}
                </span>
                <span className={`font-mono-num ${hud.isExhausted ? 'text-[#C85A5A]' : 'text-[#C8D3DC]'}`}>
                  {hud.stamina}%
                </span>
              </div>
              <div className="h-1 w-full bg-white/10 overflow-hidden">
                <div
                  className="h-full transition-all duration-100"
                  style={{
                    width: `${staminaRatio * 100}%`,
                    backgroundColor: hud.isExhausted ? '#B54242' : '#82B89A',
                  }}
                />
              </div>
            </div>
          )}

          {/* Fear Meter */}
          <div className="space-y-1">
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
        </div>

        {/* Bottom-Right: Hurricane Lantern Fuel */}
        {hud.hasLantern && (
          <div className="w-40 sm:w-48 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 text-[#FFB65C]">
                <Flame className={`w-3.5 h-3.5 ${hud.lanternOn ? 'opacity-100' : 'opacity-35'}`} />
                <span className={lang === 'bn' ? 'font-bengali' : ''}>
                  {t(UI_STRINGS.fuelLabel, lang)} ·{' '}
                  {hud.lanternMalfunction
                    ? t(UI_STRINGS.lanternGlitch, lang)
                    : hud.lanternOn
                      ? t(UI_STRINGS.lanternOn, lang)
                      : t(UI_STRINGS.lanternOff, lang)}
                </span>
              </span>
              <span className="font-mono-num text-[#E2D6C2]">{hud.lanternFuel}%</span>
            </div>
            <div className="h-1.5 w-full bg-white/10 overflow-hidden">
              <div
                className="h-full transition-all duration-150"
                style={{
                  width: `${fuelRatio * 100}%`,
                  backgroundColor: hud.lanternMalfunction
                    ? '#D96B43'
                    : hud.lanternOn
                      ? '#FFB65C'
                      : '#5F6C74',
                }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
