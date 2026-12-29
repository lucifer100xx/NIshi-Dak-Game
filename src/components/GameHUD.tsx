import React, { useState } from 'react';
import {
  Backpack,
  Camera,
  Eye,
  Flame,
  HelpCircle,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Pause,
  Save,
  Settings,
  ShieldCheck,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CHAPTER_META, t, UI_STRINGS } from '../game/i18n';
import { GameSettings, HUDSnapshot } from '../game/types';
import { FullscreenController } from '../hooks/useFullscreen';
import { ViewportState } from '../hooks/useViewport';

interface GameHUDProps {
  hud: HUDSnapshot;
  settings: GameSettings;
  viewport: ViewportState;
  fullscreen: FullscreenController;
  isMuted: boolean;
  showPerfOverlay: boolean;
  onPause: () => void;
  onOpenInventory: () => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
  onShowHint: () => void;
  onTogglePhotoMode: () => void;
  onSkipCinematic: () => void;
  onTriggerInteract?: () => void;
  onTriggerHide?: () => void;
}

export function computeLetterboxHeightPx(
  mode: GameSettings['cinematicLetterbox'],
  viewport: Pick<ViewportState, 'isMobile' | 'isShortLandscape' | 'height'>,
): number {
  if (mode === 'off') return 0;
  const compact = viewport.isMobile || viewport.isShortLandscape || viewport.height < 520;
  if (mode === 'auto') {
    return compact ? 0 : 44;
  }
  // mode === 'on'
  return compact ? 10 : 44;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  settings,
  viewport,
  fullscreen,
  isMuted,
  showPerfOverlay,
  onPause,
  onOpenInventory,
  onOpenSettings,
  onToggleMute,
  onShowHint,
  onTogglePhotoMode,
  onSkipCinematic,
  onTriggerInteract,
  onTriggerHide,
}) => {
  const [moreOpen, setMoreOpen] = useState(false);
  const [confirmSkipScene, setConfirmSkipScene] = useState(false);

  const lang = settings.language;
  const fearRatio = Math.max(0, Math.min(1, hud.fear / 100));
  const staminaRatio = Math.max(0, Math.min(1, hud.stamina / 100));
  const fuelRatio = Math.max(0, Math.min(1, hud.lanternFuel / 100));
  const isChase = hud.enemyState === 'CHASING';
  const isCompactHud = viewport.isMobile || viewport.isShortLandscape;
  const isTouch = viewport.isTouchDevice;
  const hudScale = isCompactHud ? Math.max(0.8, Math.min(1.15, settings.hudScale ?? 1.0)) : 1.0;

  // Hide HUD during active Photo Mode or Flashbacks
  if (hud.photoMode || hud.activeFlashback) {
    return null;
  }

  // Responsive Cinematic Mode: zero/minimal letterbox on mobile landscape + floating top-right controls + scene skip confirmation
  if (hud.cinematicActive) {
    const titleCard = hud.cinematicTitleCard;
    const barPx = computeLetterboxHeightPx(settings.cinematicLetterbox ?? 'auto', viewport);

    return (
      <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between">
        {barPx > 0 && <div className="bg-[#040608] w-full shrink-0" style={{ height: `${barPx}px` }} />}

        {/* Floating Safe-Area Top-Right Cinematic Controls (Fullscreen + Scene Skip) */}
        <div
          className="fixed top-2 right-2 sm:top-3.5 sm:right-5 z-20 flex items-center gap-2 pointer-events-auto nishi-safe-top"
          style={{ paddingRight: 'max(0px, var(--sar))' }}
        >
          {fullscreen.isSupported && (
            <button
              type="button"
              onClick={() => void fullscreen.toggleFullscreen(viewport.isMobile)}
              title={
                fullscreen.isFullscreen
                  ? lang === 'bn'
                    ? 'পূর্ণস্ক্রিন বন্ধ'
                    : 'Exit Fullscreen'
                  : lang === 'bn'
                    ? 'পূর্ণস্ক্রিন'
                    : 'Fullscreen'
              }
              aria-label={fullscreen.isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              className="w-11 h-11 rounded-lg bg-[#080C12]/80 hover:bg-[#131C26]/90 border border-white/15 text-[#D8E2EA] hover:text-[#FFB65C] flex items-center justify-center transition-colors cursor-pointer"
            >
              {fullscreen.isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onSkipCinematic}
            className={`min-h-[44px] px-3.5 rounded-lg bg-[#080C12]/82 hover:bg-[#131C26]/92 border border-white/20 hover:border-[#FFB65C]/60 text-xs sm:text-sm text-[#E5ECF2] hover:text-[#FFB65C] flex items-center gap-1.5 transition-colors cursor-pointer ${
              lang === 'bn' ? 'font-bengali' : ''
            }`}
          >
            <SkipForward className="w-3.5 h-3.5 shrink-0" />
            <span>{lang === 'bn' ? 'দৃশ্য এড়িয়ে যান' : 'Skip Scene'}</span>
          </button>
        </div>

        {/* Fluid-scaled Cinematic Title Reveal */}
        {titleCard && titleCard.opacity > 0.01 && (
          <div
            className="flex-1 flex flex-col items-center justify-center px-6 text-center transition-opacity duration-300"
            style={{ opacity: titleCard.opacity }}
          >
            <h1
              className="font-display tracking-[0.26em] text-[#F4EFE6] drop-shadow-[0_4px_20px_rgba(0,0,0,0.88)] leading-none"
              style={{ fontSize: 'clamp(1.75rem, 6.2vw, 4.5rem)' }}
            >
              {titleCard.main}
            </h1>
            <p
              className="font-display tracking-[0.38em] text-[#FFB65C] mt-1.5 sm:mt-2 drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]"
              style={{ fontSize: 'clamp(0.65rem, 1.5vw, 0.9rem)' }}
            >
              {titleCard.sub}
            </p>
            <p
              className="font-bengali-serif text-[#D8DEE4] mt-2 sm:mt-3 drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]"
              style={{ fontSize: 'clamp(0.95rem, 2.6vw, 1.5rem)' }}
            >
              {titleCard.bengali}
            </p>
          </div>
        )}

        {barPx > 0 && <div className="bg-[#040608] w-full shrink-0" style={{ height: `${barPx}px` }} />}

        {/* Confirmation Dialog before skipping an entire cinematic sequence */}
        {confirmSkipScene && (
          <div
            className="fixed inset-0 z-40 bg-[#04070B]/82 flex items-center justify-center p-4 pointer-events-auto"
            onClick={() => setConfirmSkipScene(false)}
          >
            <div
              className="w-full max-w-sm rounded-xl bg-[#0B1118]/98 border border-[#FFB65C]/40 p-4 sm:p-5 space-y-4 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="space-y-1.5">
                <h3
                  className={`text-sm sm:text-base font-semibold text-[#F4ECE0] ${
                    lang === 'bn' ? 'font-bengali' : ''
                  }`}
                >
                  {lang === 'bn' ? 'পুরো দৃশ্যটি এড়িয়ে যাবেন?' : 'Skip the entire cinematic scene?'}
                </h3>
                <p className={`text-xs text-[#9EB0BE] leading-relaxed ${lang === 'bn' ? 'font-bengali' : ''}`}>
                  {lang === 'bn'
                    ? 'এতে বর্তমান সিনাম্যাটিক দৃশ্য শেষ হয়ে সরাসরি পরবর্তী গেমপ্লেতে চলে যাবে।'
                    : 'This will skip the current cinematic sequence and resume directly into gameplay.'}
                </p>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmSkipScene(false)}
                  className={`min-h-[44px] px-4 rounded-lg bg-[#141E28] hover:bg-[#1D2B38] border border-white/15 text-xs sm:text-sm text-[#DCE4EC] cursor-pointer ${
                    lang === 'bn' ? 'font-bengali' : ''
                  }`}
                >
                  {lang === 'bn' ? 'না, দেখুন' : 'Keep Watching'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmSkipScene(false);
                    onSkipCinematic();
                  }}
                  className={`min-h-[44px] px-4 rounded-lg bg-[#FFB65C] hover:bg-[#FFC77D] text-[#080B0F] font-semibold text-xs sm:text-sm cursor-pointer ${
                    lang === 'bn' ? 'font-bengali' : ''
                  }`}
                >
                  {lang === 'bn' ? 'হ্যাঁ, দৃশ্য এড়িয়ে যান' : 'Yes, Skip Scene'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  const inDanger = hud.enemyState === 'CHASING' || hud.enemyState === 'AMBUSH_WARNING';
  const vignetteScale = settings.reducedHorrorIntensity ? 0.55 : 1;
  const vignetteAlpha = Math.min(
    0.85,
    (hud.fearTier === 'extreme'
      ? 0.56
      : hud.fearTier === 'high'
        ? 0.44
        : hud.fearTier === 'moderate'
          ? 0.36
          : 0.3) +
      fearRatio * 0.34 * vignetteScale,
  );
  const vignetteRgb =
    isChase || (hud.fearTier === 'extreme' && !settings.reducedFlashing)
      ? '54, 12, 14'
      : hud.fearTier === 'high'
        ? '24, 12, 14'
        : '6, 9, 13';

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* Dynamic Graduated 4-Tier Fear & Horror Vignette */}
      <div
        className="absolute inset-0 transition-opacity duration-300"
        style={{
          background: `radial-gradient(circle at center, transparent ${
            hud.fearTier === 'extreme' && !settings.reducedHorrorIntensity ? '36%' : '42%'
          }, rgba(${vignetteRgb}, ${vignetteAlpha.toFixed(3)}) 100%)`,
        }}
      />

      {/* Top Row: Objective (+ Inline Mini-Meters on Mobile) & Minimal Safe-Area Controls */}
      <div
        className={`relative flex items-start justify-between gap-2 ${
          isCompactHud ? 'px-2.5 pt-2' : 'p-4 sm:p-6'
        }`}
        style={{
          paddingTop: isCompactHud ? 'max(8px, var(--sat))' : undefined,
          paddingLeft: isCompactHud ? 'max(10px, var(--sal))' : undefined,
          paddingRight: isCompactHud ? 'max(10px, var(--sar))' : undefined,
        }}
      >
        <div
          className={`${isCompactHud ? 'max-w-[58vw] space-y-1' : 'max-w-xs sm:max-w-md space-y-1'} bg-[#080C11]/55 rounded-lg px-2.5 py-1.5`}
          style={
            isCompactHud && hudScale !== 1
              ? { transform: `scale(${hudScale})`, transformOrigin: 'top left' }
              : undefined
          }
        >
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] sm:text-[11px] tracking-wider text-[#FFB65C]/90">
            <span className={lang === 'bn' ? 'font-bengali' : 'uppercase'}>
              {t(UI_STRINGS.objectiveHeader, lang)}
            </span>
            <span aria-hidden="true" className="text-white/30">
              ·
            </span>
            <span className="text-[#829CB0] font-mono-num">
              {CHAPTER_META[hud.chapter].number}
            </span>
            {hud.inSafeZone && isCompactHud && (
              <span className="inline-flex items-center gap-0.5 text-[#82B89A]">
                <ShieldCheck className="w-3 h-3" />
              </span>
            )}
            {hud.isReplayMode && (
              <span className="px-1 py-0.5 text-[9px] bg-[#14231D] border border-[#82B89A]/50 text-[#CBEAD7]">
                {lang === 'bn' ? 'রিপ্লে' : 'Replay'}
              </span>
            )}
            {hud.difficulty === 'story' && (
              <span className="px-1 py-0.5 text-[9px] bg-[#14231D] border border-[#82B89A]/50 text-[#BFE5CE]">
                {lang === 'bn' ? 'গল্প' : 'Story'}
              </span>
            )}
            {hud.nightmareMode && (
              <span className="px-1 py-0.5 text-[9px] bg-[#3A1416] border border-[#8E3232]/60 text-[#F2C2C2] uppercase">
                {lang === 'bn' ? 'নাইটমেয়ার' : 'Nightmare'}
              </span>
            )}
            {hud.assistActive && (
              <span className="px-1 py-0.5 text-[9px] bg-[#1D251A] border border-[#96B882]/50 text-[#CFE5B8]">
                {lang === 'bn' ? 'সাহায্য' : 'Assist'}
              </span>
            )}
          </div>
          <p
            className={`${
              isCompactHud ? 'text-xs leading-tight line-clamp-2' : 'text-sm sm:text-base leading-snug'
            } text-[#F0EAE0] drop-shadow-[0_1px_4px_rgba(0,0,0,0.92)] ${
              lang === 'bn' ? 'font-bengali' : ''
            }`}
          >
            {t(hud.objective, lang)}
          </p>
          {settings.guidanceEnabled && hud.missionGuide && (
            <div className="flex items-center flex-wrap gap-1.5 text-[10px] sm:text-xs">
              <span className="text-[#FFDC99] font-medium">{t(hud.missionGuide.direction,lang)} {hud.missionGuide.distance!==null && hud.missionGuide.distance>0 ? '· '+hud.missionGuide.distance+' '+(lang==='bn'?'মি':'m'):''}</span>
              <button type="button" onClick={onShowHint} className="pointer-events-auto rounded-md border border-[#FFB65C]/40 bg-[#182416]/95 px-2 py-1 text-[#EDE4C9]">{lang==='bn'?'কীভাবে করব?':'How to proceed?'}</button>
            </div>
          )}

          {settings.guidanceEnabled && hud.survivalPrompt && (
            <div className={`rounded-md border px-2 py-1 text-[10px] sm:text-xs font-medium leading-tight ${inDanger?'border-[#D98178]/70 bg-[#381919]/92 text-[#FFE4D9]':hud.enemyState==='RETREATING'||hud.inSafeZone?'border-[#82B89A]/65 bg-[#14291F]/92 text-[#DBF6E5]':'border-[#D39A5D]/55 bg-[#201711]/92 text-[#FFE6B2]'}`}>
              {inDanger&&<strong>{lang==='bn'?'বিপদ · ':'Danger · '}</strong>}{hud.enemyState==='RETREATING'&&<strong>{lang==='bn'?'নিরাপদ বিরতি · ':'Calm window · '}</strong>}{t(hud.survivalPrompt,lang)}
            </div>
          )}

          {!isTouch && (hud.distractionReady || hud.distractionCooldown>0) && !inDanger && !hud.isHiding && (
            <p className="text-[10px] text-[#B7DCE1]">{hud.distractionReady
              ? (lang==='bn'?'[G] ঢিল ছুড়ে নিশির মনোযোগ সরাও':'[G] Throw stone to distract Nishi')
              : (lang==='bn'?'ঢিল আবার: ':'Stone ready in: ')+hud.distractionCooldown+'s'}</p>
          )}
          {/* Compact Mobile Mini-Gauges tucked cleanly under Objective so bottom corners stay 100% open for touch controls */}
          {isCompactHud && (
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {/* Fear Mini-Bar */}
              <div className="flex items-center gap-1.5 bg-[#080D13]/75 border border-white/10 px-2 py-0.5 rounded">
                <span className={`text-[10px] text-[#A8BAC8] ${lang === 'bn' ? 'font-bengali' : ''}`}>
                  {lang === 'bn' ? 'ভয়' : 'Fear'}
                </span>
                <div className="w-12 h-1.5 bg-white/10 overflow-hidden rounded-sm">
                  <div
                    className="h-full transition-all duration-150"
                    style={{
                      width: `${fearRatio * 100}%`,
                      backgroundColor:
                        hud.fearTier === 'extreme'
                          ? '#B93A3A'
                          : hud.fearTier === 'high'
                            ? '#A64D3E'
                            : hud.fearTier === 'moderate'
                              ? '#B87C44'
                              : '#778A8E',
                    }}
                  />
                </div>
                <span className="text-[10px] font-mono-num text-[#D2DCE4]">{hud.fear}%</span>
              </div>

              {/* Stamina Mini-Bar (only while draining/recovering) */}
              {(hud.stamina < 99 || hud.isExhausted) && (
                <div className="flex items-center gap-1 bg-[#080D13]/75 border border-white/10 px-1.5 py-0.5 rounded">
                  <div className="w-10 h-1.5 bg-white/10 overflow-hidden rounded-sm">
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

              {/* Lantern Mini-Bar */}
              {hud.hasLantern && (
                <div className="flex items-center gap-1 bg-[#080D13]/75 border border-white/10 px-2 py-0.5 rounded">
                  <Flame
                    className={`w-3 h-3 text-[#FFB65C] ${hud.lanternOn ? 'opacity-100' : 'opacity-40'}`}
                  />
                  <div className="w-10 h-1.5 bg-white/10 overflow-hidden rounded-sm">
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
                  <span className="text-[10px] font-mono-num text-[#E2D6C2]">{hud.lanternFuel}%</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Top-Right Controls */}
        <div className="relative flex items-center gap-1.5 sm:gap-2 pointer-events-auto shrink-0">
          {isCompactHud ? (
            <>
              {fullscreen.isSupported && (
                <button
                  type="button"
                  onClick={() => void fullscreen.toggleFullscreen(viewport.isMobile)}
                  title={fullscreen.isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                  aria-label={fullscreen.isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                  className="w-11 h-11 rounded-lg flex items-center justify-center bg-[#0A0F15]/82 hover:bg-[#141E28] border border-white/15 text-[#D2DCE4] hover:text-[#FFB65C] transition-colors cursor-pointer"
                >
                  {fullscreen.isFullscreen ? (
                    <Minimize2 className="w-4 h-4" />
                  ) : (
                    <Maximize2 className="w-4 h-4" />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => setMoreOpen((v) => !v)}
                title={lang === 'bn' ? 'অন্যান্য' : 'More'}
                aria-label="More actions"
                className="w-11 h-11 rounded-lg flex items-center justify-center bg-[#0A0F15]/82 hover:bg-[#141E28] border border-white/15 text-[#D2DCE4] hover:text-[#FFB65C] transition-colors cursor-pointer"
              >
                {moreOpen ? <X className="w-4 h-4" /> : <MoreHorizontal className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={onPause}
                title={t(UI_STRINGS.pause, lang)}
                aria-label="Pause"
                className="w-11 h-11 rounded-lg flex items-center justify-center bg-[#0A0F15]/82 hover:bg-[#141E28] border border-white/15 text-[#D2DCE4] hover:text-[#FFB65C] transition-colors cursor-pointer"
              >
                <Pause className="w-4 h-4" />
              </button>

              {/* Compact Secondary Dropdown Menu for Mobile Landscape */}
              {moreOpen && (
                <div className="absolute top-12 right-0 w-44 rounded-xl bg-[#0A1017]/96 border border-white/15 shadow-2xl p-1.5 flex flex-col gap-1 z-30">
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      onOpenInventory();
                    }}
                    className={`min-h-[44px] px-3 rounded-lg bg-[#101822] hover:bg-[#192634] text-left text-xs text-[#E4ECF2] flex items-center justify-between cursor-pointer ${
                      lang === 'bn' ? 'font-bengali' : ''
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Backpack className="w-4 h-4 text-[#FFB65C]" />
                      {lang === 'bn' ? 'ব্যাগ ও ডায়েরি' : 'Bag & Journal'}
                    </span>
                    <span className="font-mono-num text-[11px] text-[#9EB0BE]">
                      {hud.inventory.length}
                    </span>
                  </button>

                  {settings.guidanceEnabled && (
                    <button
                      type="button"
                      onClick={() => {
                        setMoreOpen(false);
                        onShowHint();
                      }}
                      className={`min-h-[44px] px-3 rounded-lg bg-[#101822] hover:bg-[#192634] text-left text-xs text-[#E4ECF2] flex items-center gap-2 cursor-pointer ${
                        lang === 'bn' ? 'font-bengali' : ''
                      }`}
                    >
                      <HelpCircle className="w-4 h-4 text-[#FFB65C]" />
                      <span>{lang === 'bn' ? 'ইঙ্গিত দেখুন' : 'Show Hint'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      onToggleMute();
                    }}
                    className={`min-h-[44px] px-3 rounded-lg bg-[#101822] hover:bg-[#192634] text-left text-xs text-[#E4ECF2] flex items-center gap-2 cursor-pointer ${
                      lang === 'bn' ? 'font-bengali' : ''
                    }`}
                  >
                    {isMuted ? (
                      <VolumeX className="w-4 h-4 text-[#C86A6A]" />
                    ) : (
                      <Volume2 className="w-4 h-4 text-[#82B89A]" />
                    )}
                    <span>
                      {isMuted
                        ? lang === 'bn'
                          ? 'শব্দ চালু করুন'
                          : 'Unmute Audio'
                        : lang === 'bn'
                          ? 'শব্দ বন্ধ করুন'
                          : 'Mute Audio'}
                    </span>
                  </button>

                  {!inDanger && (
                    <button
                      type="button"
                      onClick={() => {
                        setMoreOpen(false);
                        onTogglePhotoMode();
                      }}
                      className={`min-h-[44px] px-3 rounded-lg bg-[#101822] hover:bg-[#192634] text-left text-xs text-[#E4ECF2] flex items-center gap-2 cursor-pointer ${
                        lang === 'bn' ? 'font-bengali' : ''
                      }`}
                    >
                      <Camera className="w-4 h-4 text-[#9FB4C6]" />
                      <span>{lang === 'bn' ? 'ফটো মোড' : 'Photo Mode'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      onOpenSettings();
                    }}
                    className={`min-h-[44px] px-3 rounded-lg bg-[#101822] hover:bg-[#192634] text-left text-xs text-[#E4ECF2] flex items-center gap-2 cursor-pointer ${
                      lang === 'bn' ? 'font-bengali' : ''
                    }`}
                  >
                    <Settings className="w-4 h-4 text-[#9FB4C6]" />
                    <span>{t(UI_STRINGS.settings, lang)}</span>
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              {settings.guidanceEnabled && (
                <button
                  type="button"
                  onClick={onShowHint}
                  title={lang === 'bn' ? 'ইঙ্গিত দেখুন' : 'Show Hint'}
                  className="w-9 h-9 flex items-center justify-center bg-[#0A0F15]/80 hover:bg-[#141E28] border border-white/10 text-[#C8D3DC] hover:text-[#FFB65C] transition-colors cursor-pointer"
                >
                  <HelpCircle className="w-4 h-4" />
                </button>
              )}
              {!inDanger && (
                <button
                  type="button"
                  onClick={onTogglePhotoMode}
                  title={lang === 'bn' ? 'ফটো মোড' : 'Photo Mode'}
                  className="hidden sm:flex w-9 h-9 items-center justify-center bg-[#0A0F15]/80 hover:bg-[#141E28] border border-white/10 text-[#C8D3DC] hover:text-[#FFB65C] transition-colors cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                </button>
              )}
              {fullscreen.isSupported && (
                <button
                  type="button"
                  onClick={() => void fullscreen.toggleFullscreen(false)}
                  title={fullscreen.isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                  className="w-9 h-9 flex items-center justify-center bg-[#0A0F15]/80 hover:bg-[#141E28] border border-white/10 text-[#C8D3DC] hover:text-[#FFB65C] transition-colors cursor-pointer"
                >
                  {fullscreen.isFullscreen ? (
                    <Minimize2 className="w-4 h-4" />
                  ) : (
                    <Maximize2 className="w-4 h-4" />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={onToggleMute}
                title={isMuted ? 'Unmute' : 'Mute'}
                className="w-9 h-9 flex items-center justify-center bg-[#0A0F15]/80 hover:bg-[#141E28] border border-white/10 text-[#C8D3DC] hover:text-[#FFB65C] transition-colors cursor-pointer"
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={onOpenInventory}
                title={t(UI_STRINGS.inventory, lang)}
                className="h-9 px-3 flex items-center gap-2 bg-[#0A0F15]/80 hover:bg-[#141E28] border border-white/10 text-xs text-[#C8D3DC] hover:text-[#FFB65C] transition-colors cursor-pointer"
              >
                <Backpack className="w-4 h-4" />
                <span className="hidden sm:inline font-mono-num">{hud.inventory.length}</span>
              </button>
              <button
                type="button"
                onClick={onPause}
                title={t(UI_STRINGS.pause, lang)}
                className="w-9 h-9 flex items-center justify-center bg-[#0A0F15]/80 hover:bg-[#141E28] border border-white/10 text-[#C8D3DC] hover:text-[#FFB65C] transition-colors cursor-pointer"
              >
                <Pause className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Subtle Cinematic Location Banner */}
      {hud.locationBanner && !hud.notification && (
        <div
          className={`absolute ${
            isCompactHud ? 'top-14' : 'top-20'
          } left-1/2 -translate-x-1/2 text-center px-4 sm:px-6 py-1.5 sm:py-2 border-y border-[#FFB65C]/25 bg-[#080C11]/78 max-w-[80vw]`}
        >
          <div
            className={`${
              isCompactHud ? 'text-xs' : 'text-sm sm:text-base'
            } text-[#F2E9DA] tracking-wide ${
              lang === 'bn' ? 'font-bengali-serif font-medium' : 'font-display tracking-[0.18em] uppercase'
            }`}
          >
            {t(hud.locationBanner, lang)}
          </div>
          {hud.locationSubtitle && <div className={"mt-1 text-[10px] sm:text-xs text-[#D4C5AB]/90 " + (lang === 'bn' ? 'font-bengali' : 'tracking-wide')}>{t(hud.locationSubtitle, lang)}</div>}
        </div>
      )}

      {/* Transient Notification Banner */}
      {hud.notification && (
        <div
          className={`absolute ${
            isCompactHud ? 'top-14' : 'top-20'
          } left-1/2 -translate-x-1/2 px-3.5 py-1.5 bg-[#0A0F15]/92 border border-[#FFB65C]/30 text-xs sm:text-sm text-[#F2E6D0] text-center max-w-[82vw] sm:max-w-md`}
        >
          <span className={lang === 'bn' ? 'font-bengali' : ''}>{t(hud.notification, lang)}</span>
        </div>
      )}

      {/* Optional On-Demand Hint Banner */}
      {hud.chapterHint && !hud.voiceEncounter && !hud.activePuzzle && (
        <div
          className={`absolute ${
            isCompactHud ? 'top-24' : 'top-32'
          } left-1/2 -translate-x-1/2 px-3.5 py-2 bg-[#0C141D]/94 border border-[#FFB65C]/40 text-xs sm:text-sm text-[#EADBC4] text-center max-w-[85vw] sm:max-w-lg`}
        >
          <span className={lang === 'bn' ? 'font-bengali' : ''}>{t(hud.chapterHint, lang)}</span>
        </div>
      )}

      {/* Atmospheric Horror Director Flash / Whisper Note */}
      {hud.horrorFlashText && !hud.chapterHint && !hud.voiceEncounter && !hud.activePuzzle && (
        <div
          className={`absolute ${
            isCompactHud ? 'top-24' : 'top-32'
          } left-1/2 -translate-x-1/2 px-4 py-1.5 bg-[#14090B]/88 border border-[#6B2020]/50 text-xs sm:text-sm text-[#EAD4D4] text-center max-w-[85vw] sm:max-w-lg`}
        >
          <span className={lang === 'bn' ? 'font-bengali' : 'italic'}>
            {t(hud.horrorFlashText, lang)}
          </span>
        </div>
      )}

      {/* Subtle Auto-Save Notice */}
      {hud.autoSaveNotice && (
        <div
          className={`absolute ${
            isCompactHud ? 'top-14 right-3' : 'top-20 right-4 sm:right-6'
          } flex items-center gap-1.5 px-2.5 py-1 bg-[#0A0F15]/82 border border-white/10 text-[10px] sm:text-[11px] text-[#A4B8C8]`}
        >
          <Save className="w-3 h-3 text-[#FFB65C]" />
          <span className={lang === 'bn' ? 'font-bengali' : ''}>
            {lang === 'bn' ? 'সংরক্ষিত' : 'Auto-saved'}
          </span>
        </div>
      )}

      {/* Subtle Nishi Awareness Indicator (only when actively sensing player) */}
      {hud.enemyAwareness > 15 && !hud.inSafeZone && (
        <div
          className={`absolute ${
            isCompactHud ? 'top-14 right-3 w-32' : 'top-28 right-4 sm:right-6 w-40'
          } bg-[#140A0C]/85 border border-[#7E2929]/55 px-2.5 py-1.5 space-y-1`}
        >
          <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-[#E6A4A4]">
            <span className={`flex items-center gap-1 ${lang === 'bn' ? 'font-bengali' : ''}`}>
              <Eye className="w-3 h-3" />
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

      {/* Hidden Dev-Only Performance & Audio Audit Overlay (Ctrl+Shift+P) */}
      {showPerfOverlay && (
        <div className="absolute top-24 left-4 sm:left-6 bg-[#070B10]/92 border border-white/15 px-3 py-2 text-[11px] font-mono-num text-[#9EB8CC] space-y-0.5">
          <div>FPS: {hud.perfStats.fps} · Draws: {hud.perfStats.drawCalls}</div>
          {hud.perfStats.renderScale!==undefined&&<div>Auto scale: {Math.round(hud.perfStats.renderScale*100)}%</div>}
          <div>Tris: {hud.perfStats.triangles.toLocaleString()} · Geo: {hud.perfStats.geometries}</div>
          <div>Voices: {hud.perfStats.activeVoices} · MissingAudio: {hud.perfStats.missingAudioCount}</div>
        </div>
      )}

      {/* Center Contextual Interaction / Hiding / Sit Prompt (Zero keyboard keycaps on touch devices!) */}
      {hud.activeHidingSpotLabel && !hud.voiceEncounter && !hud.activePuzzle ? (
        <div
          className={`absolute ${
            isCompactHud ? 'bottom-16' : 'bottom-28 sm:bottom-32'
          } left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 max-w-[72vw]`}
        >
          <button
            type="button"
            onClick={() => onTriggerInteract?.()}
            className={`pointer-events-auto flex items-center gap-2 px-3.5 py-1.5 bg-[#091211]/92 border border-[#82B89A]/50 text-xs sm:text-sm text-[#DDF0E5] ${
              isTouch ? 'min-h-[40px] rounded-lg active:bg-[#17302A]' : ''
            }`}
          >
            {!isTouch && (
              <span className="px-1.5 py-0.5 text-xs font-mono-num bg-[#82B89A]/20 text-[#9AD4B4] border border-[#82B89A]/50">
                E / Space
              </span>
            )}
            <span className={lang === 'bn' ? 'font-bengali' : ''}>
              {lang === 'bn'
                ? `বের হয়ে এসো · ${t(hud.activeHidingSpotLabel, lang)}`
                : `Exit Hiding · ${t(hud.activeHidingSpotLabel, lang)}`}
            </span>
          </button>
          <div className="px-2.5 py-0.5 bg-[#0A1015]/88 border border-white/12 text-[10px] sm:text-[11px] text-[#AFC2D0]">
            <span className={lang === 'bn' ? 'font-bengali' : ''}>
              {hud.isPeeking
                ? hud.peekDir < 0
                  ? lang === 'bn'
                    ? '← বামে উঁকি দিচ্ছ'
                    : '← Peeking Left'
                  : lang === 'bn'
                    ? 'ডানে উঁকি দিচ্ছ →'
                    : 'Peeking Right →'
                : isTouch
                  ? lang === 'bn'
                    ? 'বাম বা ডান উঁকি বাটন ধরে রাখো'
                    : 'Hold Left or Right Peek button'
                  : lang === 'bn'
                    ? 'বামে-ডানে উঁকি দিতে [Q / R] অথবা [A / D] চাপো'
                    : 'Hold [Q / R] or [A / D] to peek safely'}
            </span>
          </div>
          {hud.lanternOn && (
            <div className="px-2.5 py-0.5 bg-[#26140D]/92 border border-[#FFB65C]/55 text-[10px] sm:text-[11px] text-[#FFD394]">
              <span className={lang === 'bn' ? 'font-bengali' : ''}>
                {isTouch
                  ? lang === 'bn'
                    ? 'আলো জ্বলছে! লুকিয়ে থাকতে আলো বাটন চাপো'
                    : 'Lantern is ON! Tap Light to extinguish'
                  : lang === 'bn'
                    ? 'আলো জ্বলছে! লুকিয়ে থাকতে [F] চেপে হারিকেন নেভাও'
                    : 'Lantern is ON! Press [F] to extinguish while hiding'}
              </span>
            </div>
          )}
        </div>
      ) : hud.isSitting && !hud.voiceEncounter && !hud.activePuzzle ? (
        <button
          type="button"
          onClick={() => onTriggerInteract?.()}
          className={`pointer-events-auto absolute ${
            isCompactHud ? 'bottom-16 rounded-lg min-h-[40px]' : 'bottom-28 sm:bottom-32'
          } left-1/2 -translate-x-1/2 flex items-center gap-2 px-3.5 py-1.5 bg-[#090E14]/90 border border-white/20 text-xs sm:text-sm text-[#DCE3E8] cursor-pointer`}
        >
          {!isTouch && (
            <span className="px-1.5 py-0.5 text-xs font-mono-num bg-white/10 text-[#FFB65C] border border-white/15">
              A / D / Space
            </span>
          )}
          <span className={lang === 'bn' ? 'font-bengali' : ''}>
            {lang === 'bn' ? 'চেয়ার থেকে দাঁড়াও' : 'Stand Up'}
          </span>
        </button>
      ) : hud.nearbyHidingSpotLabel &&
        (inDanger || !hud.nearbyInteractable) &&
        !hud.voiceEncounter &&
        !hud.activePuzzle ? (
        <button
          type="button"
          onClick={() => (onTriggerHide??onTriggerInteract)?.()}
          className={`pointer-events-auto absolute ${
            isCompactHud ? 'bottom-16 rounded-lg min-h-[40px]' : 'bottom-28 sm:bottom-32'
          } left-1/2 -translate-x-1/2 flex items-center gap-2 px-3.5 py-1.5 bg-[#091211]/92 border border-[#82B89A]/55 text-xs sm:text-sm text-[#E2F2E8] cursor-pointer`}
        >
          {!isTouch && (
            <span className="px-1.5 py-0.5 text-xs font-mono-num bg-[#82B89A]/20 text-[#9AD4B4] border border-[#82B89A]/55">
              C / E
            </span>
          )}
          <span className={lang === 'bn' ? 'font-bengali' : ''}>
            {t(hud.nearbyHidingSpotLabel, lang)}
          </span>
        </button>
      ) : hud.nearbyInteractable && !hud.voiceEncounter && !hud.activePuzzle ? (
        <button
          type="button"
          onClick={() => onTriggerInteract?.()}
          className={`pointer-events-auto absolute ${
            isCompactHud ? 'bottom-16 rounded-lg min-h-[40px]' : 'bottom-28 sm:bottom-32'
          } left-1/2 -translate-x-1/2 flex items-center gap-2 px-3.5 py-1.5 bg-[#090E14]/92 border border-[#FFB65C]/45 text-xs sm:text-sm text-[#F4ECE0] cursor-pointer`}
        >
          {!isTouch && (
            <span className="px-1.5 py-0.5 text-xs font-mono-num bg-[#FFB65C]/20 text-[#FFB65C] border border-[#FFB65C]/50">
              E
            </span>
          )}
          <span className={lang === 'bn' ? 'font-bengali' : ''}>
            {t(hud.nearbyInteractable.label, lang)}
          </span>
        </button>
      ) : null}

      {/* Desktop Bottom Perimeter Status Clusters (hidden on compact mobile where inline top gauges keep touch corners free) */}
      {!isCompactHud && (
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

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className={`text-[#9EB0BE] ${lang === 'bn' ? 'font-bengali' : ''}`}>
                  {t(UI_STRINGS.fearLabel, lang)}
                  {hud.isHiding ? (
                    <span className="text-[#82B89A] ml-2">
                      · {t(UI_STRINGS.hidingTag, lang)}
                    </span>
                  ) : hud.fearTier !== 'low' ? (
                    <span
                      className={`ml-1.5 text-[10px] ${
                        hud.fearTier === 'extreme'
                          ? 'text-[#D66A6A]'
                          : hud.fearTier === 'high'
                            ? 'text-[#D9975A]'
                            : 'text-[#B2BFC8]'
                      }`}
                    >
                      ·{' '}
                      {hud.fearTier === 'extreme'
                        ? lang === 'bn'
                          ? 'চরম'
                          : 'Extreme'
                        : hud.fearTier === 'high'
                          ? lang === 'bn'
                            ? 'উচ্চ'
                            : 'High'
                          : lang === 'bn'
                            ? 'মাঝারি'
                            : 'Tense'}
                    </span>
                  ) : null}
                </span>
                <span
                  className={`font-mono-num ${
                    hud.fearTier === 'extreme' || hud.fearTier === 'high'
                      ? 'text-[#C85A5A]'
                      : 'text-[#C8D3DC]'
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
                    backgroundColor:
                      hud.fearTier === 'extreme'
                        ? '#B93A3A'
                        : hud.fearTier === 'high'
                          ? '#A64D3E'
                          : hud.fearTier === 'moderate'
                            ? '#B87C44'
                            : '#778A8E',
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
      )}
    </div>
  );
};
