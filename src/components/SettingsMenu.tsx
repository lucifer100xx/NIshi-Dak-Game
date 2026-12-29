import React, { useState } from 'react';
import { Maximize2, Minimize2, Move, RotateCcw, X } from 'lucide-react';
import { t, UI_STRINGS } from '../game/i18n';
import { createDefaultMobileControlsSettings } from '../game/SaveManager';
import {
  CinematicLetterboxMode,
  DifficultyMode,
  GameSettings,
  GraphicsQuality,
  VoiceDiagnosticsSnapshot,
  VoiceFallbackMode,
} from '../game/types';
import { FullscreenController } from '../hooks/useFullscreen';
import { ViewportState } from '../hooks/useViewport';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsMenuProps {
  settings: GameSettings;
  viewport: ViewportState;
  fullscreen: FullscreenController;
  canCustomizeTouchLayout?: boolean;
  voiceDiagnostics?: VoiceDiagnosticsSnapshot;
  onChange: (next: GameSettings) => void;
  onStartCustomizeTouchLayout?: () => void;
  onClose: () => void;
}

type SettingsTab = 'display' | 'audio' | 'controls' | 'graphics';

export const SettingsMenu: React.FC<SettingsMenuProps> = ({
  settings,
  viewport,
  fullscreen,
  canCustomizeTouchLayout = false,
  voiceDiagnostics,
  onChange,
  onStartCustomizeTouchLayout,
  onClose,
}) => {
  const [tab, setTab] = useState<SettingsTab>('display');
  const lang = settings.language;

  const setField = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  const resetMobileControls = () => {
    onChange({
      ...settings,
      ...createDefaultMobileControlsSettings(),
    });
  };

  const tabs: { id: SettingsTab; label: { bn: string; en: string } }[] = [
    { id: 'display', label: { bn: 'ডিসপ্লে ও ভাষা', en: 'Display' } },
    { id: 'audio', label: { bn: 'অডিও ও সাবটাইটেল', en: 'Audio & Subs' } },
    { id: 'controls', label: { bn: 'মোবাইল কন্ট্রোল', en: 'Controls' } },
    { id: 'graphics', label: { bn: 'গ্রাফিক্স ও অ্যাপ', en: 'Graphics & App' } },
  ];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-4 bg-[#06090D]/88 pointer-events-auto nishi-safe-top nishi-safe-bottom nishi-safe-x"
      onClick={onClose}
    >
      <div
        className="max-w-2xl w-full rounded-xl bg-[#0A0F15]/98 border border-white/15 flex flex-col max-h-[92dvh] overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Modal Header */}
        <div className="px-4 sm:px-6 pt-3 sm:pt-4 pb-2.5 border-b border-white/10 shrink-0 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2
              className={`text-base sm:text-xl text-[#F0EAE0] ${
                lang === 'bn' ? 'font-bengali-serif font-semibold' : 'font-display tracking-wider'
              }`}
            >
              {t(UI_STRINGS.settings, lang)}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] min-w-[40px] px-3 rounded-lg bg-[#121B24] hover:bg-[#1B2836] border border-white/10 text-xs sm:text-sm text-[#B4C4D2] hover:text-[#FFB65C] cursor-pointer flex items-center justify-center gap-1.5"
            >
              <X className="w-4 h-4" />
              <span className={lang === 'bn' ? 'font-bengali' : ''}>{t(UI_STRINGS.close, lang)}</span>
            </button>
          </div>

          {/* Horizontal Scrollable Tab Strip */}
          <div className="grid grid-cols-4 gap-1.5 pb-0.5">
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`min-h-[38px] px-1 rounded-lg text-[11px] sm:text-xs truncate border transition-colors cursor-pointer ${
                  tab === item.id
                    ? 'bg-[#FFB65C] text-[#080A0C] border-[#FFB65C] font-semibold'
                    : 'bg-[#101822] text-[#B8C4CE] border-white/10 hover:border-white/30'
                } ${lang === 'bn' ? 'font-bengali' : ''}`}
              >
                {t(item.label, lang)}
              </button>
            ))}
          </div>
        </div>

        {/* Touch-Scrollable Tab Body */}
        <div className="flex-1 nishi-scroll-surface px-4 sm:px-6 py-4 space-y-4 text-sm">
          {/* TAB 1: Display, Fullscreen, Letterbox, Difficulty & Language */}
          {tab === 'display' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-3.5">
                <SectionTitle lang={lang} bn="পূর্ণস্ক্রিন ও সিনাম্যাটিক" en="Fullscreen & Cinematic" />

                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={!fullscreen.isSupported}
                    onClick={() => void fullscreen.toggleFullscreen(viewport.isMobile)}
                    className={`w-full min-h-[44px] px-3.5 rounded-lg border text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
                      fullscreen.isSupported
                        ? 'bg-[#162330] hover:bg-[#1F3142] border-[#FFB65C]/50 text-[#FFE2B5] cursor-pointer'
                        : 'bg-[#0E141B] border-white/10 text-[#687886] cursor-not-allowed'
                    } ${lang === 'bn' ? 'font-bengali' : ''}`}
                  >
                    {fullscreen.isFullscreen ? (
                      <Minimize2 className="w-4 h-4" />
                    ) : (
                      <Maximize2 className="w-4 h-4" />
                    )}
                    <span>
                      {fullscreen.isFullscreen
                        ? lang === 'bn'
                          ? 'পূর্ণস্ক্রিন বন্ধ করুন'
                          : 'Exit Fullscreen'
                        : fullscreen.isSupported
                          ? lang === 'bn'
                            ? 'পূর্ণস্ক্রিন চালু করুন'
                            : 'Enter Fullscreen'
                          : lang === 'bn'
                            ? 'এই ব্রাউজারে পূর্ণস্ক্রিন সীমিত'
                            : 'Fullscreen Limited in Browser'}
                    </span>
                  </button>
                  {!fullscreen.isSupported && (
                    <p className={`text-[11px] text-[#8FA2B2] leading-relaxed ${lang === 'bn' ? 'font-bengali' : ''}`}>
                      {lang === 'bn'
                        ? 'আইফোন সাফারিতে পূর্ণস্ক্রিন পেতে Share → Add to Home Screen ব্যবহার করুন।'
                        : 'On iOS Safari, use Share → Add to Home Screen for fullscreen play.'}
                    </p>
                  )}
                </div>

                <ToggleRow
                  label={lang === 'bn' ? 'খেলা শুরুতে পূর্ণস্ক্রিন চালু' : 'Start in Fullscreen'}
                  checked={settings.startInFullscreen}
                  onToggle={() => setField('startInFullscreen', !settings.startInFullscreen)}
                />

                <div className="space-y-1.5">
                  <label className={`text-xs text-[#A5B4C0] ${lang === 'bn' ? 'font-bengali' : ''}`}>
                    {lang === 'bn' ? 'সিনাম্যাটিক কালো বার (Letterbox)' : 'Cinematic Letterbox Bars'}
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['auto', 'on', 'off'] as CinematicLetterboxMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setField('cinematicLetterbox', mode)}
                        className={`min-h-[40px] rounded-lg text-xs border transition-colors cursor-pointer ${
                          settings.cinematicLetterbox === mode
                            ? 'bg-[#FFB65C] text-[#080A0C] border-[#FFB65C] font-semibold'
                            : 'bg-[#101822] text-[#B8C4CE] border-white/10'
                        } ${lang === 'bn' ? 'font-bengali' : ''}`}
                      >
                        {mode === 'auto'
                          ? lang === 'bn'
                            ? 'অটো (মোবাইলে বন্ধ)'
                            : 'Auto'
                          : mode === 'on'
                            ? lang === 'bn'
                              ? 'চালু'
                              : 'On'
                            : lang === 'bn'
                              ? 'বন্ধ'
                              : 'Off'}
                      </button>
                    ))}
                  </div>
                </div>

                <SliderRow
                  label={lang === 'bn' ? 'উজ্জ্বলতা (Brightness)' : 'Brightness'}
                  value={settings.brightness}
                  min={0.75}
                  max={1.5}
                  step={0.05}
                  display={`${Math.round(settings.brightness * 100)}%`}
                  onChange={(v) => setField('brightness', v)}
                />
              </div>

              <div className="space-y-3.5">
                <SectionTitle lang={lang} bn="ভাষা, কঠিনতা ও সহজলভ্যতা" en="Language, Difficulty & Comfort" />

                <div className="space-y-1.5">
                  <label className={`text-xs text-[#A5B4C0] ${lang === 'bn' ? 'font-bengali' : ''}`}>
                    {lang === 'bn' ? 'সাবটাইটেল ও মেনু ভাষা' : 'Subtitle & UI Language'}
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setField('language', 'bn')}
                      className={`min-h-[40px] rounded-lg text-xs font-bengali border cursor-pointer ${
                        settings.language === 'bn'
                          ? 'bg-[#FFB65C] text-[#080A0C] border-[#FFB65C] font-semibold'
                          : 'bg-[#101822] text-[#B8C4CE] border-white/10'
                      }`}
                    >
                      বাংলা
                    </button>
                    <button
                      type="button"
                      onClick={() => setField('language', 'en')}
                      className={`min-h-[40px] rounded-lg text-xs border cursor-pointer ${
                        settings.language === 'en'
                          ? 'bg-[#FFB65C] text-[#080A0C] border-[#FFB65C] font-semibold'
                          : 'bg-[#101822] text-[#B8C4CE] border-white/10'
                      }`}
                    >
                      English
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className={`text-xs text-[#A5B4C0] ${lang === 'bn' ? 'font-bengali' : ''}`}>
                    {lang === 'bn' ? 'খেলার কঠিনতা' : 'Difficulty Mode'}
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['story', 'normal', 'nightmare'] as DifficultyMode[]).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setField('difficulty', d)}
                        className={`min-h-[40px] rounded-lg text-xs border transition-colors cursor-pointer ${
                          settings.difficulty === d
                            ? 'bg-[#FFB65C] text-[#080A0C] border-[#FFB65C] font-semibold'
                            : 'bg-[#101822] text-[#B8C4CE] border-white/10'
                        } ${lang === 'bn' ? 'font-bengali' : ''}`}
                      >
                        {d === 'story'
                          ? lang === 'bn'
                            ? 'গল্প'
                            : 'Story'
                          : d === 'normal'
                            ? lang === 'bn'
                              ? 'স্বাভাবিক'
                              : 'Normal'
                            : lang === 'bn'
                              ? 'নাইটমেয়ার'
                              : 'Nightmare'}
                      </button>
                    ))}
                  </div>
                </div>

                <ToggleRow
                  label={lang === 'bn' ? 'ক্যামেরা শেক' : 'Camera Shake'}
                  checked={settings.cameraShake}
                  onToggle={() => setField('cameraShake', !settings.cameraShake)}
                />
                <ToggleRow
                  label={lang === 'bn' ? 'ফ্ল্যাশিং কমানো (বজ্রপাত)' : 'Reduced Flashing'}
                  checked={settings.reducedFlashing}
                  onToggle={() => setField('reducedFlashing', !settings.reducedFlashing)}
                />
                <ToggleRow
                  label={lang === 'bn' ? 'ভৌতিক তীব্রতা কমানো' : 'Reduced Horror Intensity'}
                  checked={settings.reducedHorrorIntensity}
                  onToggle={() => setField('reducedHorrorIntensity', !settings.reducedHorrorIntensity)}
                />
                <ToggleRow
                  label={lang === 'bn' ? 'ইঙ্গিত ও সহায়তা বাটন' : 'Guidance & Hints'}
                  checked={settings.guidanceEnabled}
                  onToggle={() => setField('guidanceEnabled', !settings.guidanceEnabled)}
                />
              </div>
            </div>
          )}

          {/* TAB 2: Audio Mix & Subtitles */}
          {tab === 'audio' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-3">
                <SectionTitle lang={lang} bn="অডিও চ্যানেল মিক্স" en="Audio Mix" />
                <SliderRow
                  label={lang === 'bn' ? 'মাস্টার ভলিউম' : 'Master Volume'}
                  value={settings.masterVolume}
                  min={0}
                  max={1}
                  step={0.05}
                  display={`${Math.round(settings.masterVolume * 100)}%`}
                  onChange={(v) => setField('masterVolume', v)}
                />
                <SliderRow
                  label={lang === 'bn' ? 'বাংলা ভয়েস সংলাপ' : 'Bengali Voice Volume'}
                  value={settings.voiceVolume}
                  min={0}
                  max={1}
                  step={0.05}
                  display={`${Math.round(settings.voiceVolume * 100)}%`}
                  onChange={(v) => setField('voiceVolume', v)}
                />
                <SliderRow
                  label={lang === 'bn' ? 'ব্যাকগ্রাউন্ড মিউজিক' : 'Background Music Volume'}
                  value={settings.musicVolume}
                  min={0}
                  max={1}
                  step={0.05}
                  display={`${Math.round(settings.musicVolume * 100)}%`}
                  onChange={(v) => setField('musicVolume', v)}
                />
                <SliderRow
                  label={lang === 'bn' ? 'পরিবেশের শব্দ (বৃষ্টি ও নদী)' : 'Environmental Sound Volume'}
                  value={settings.environmentVolume}
                  min={0}
                  max={1}
                  step={0.05}
                  display={`${Math.round(settings.environmentVolume * 100)}%`}
                  onChange={(v) => setField('environmentVolume', v)}
                />
                <SliderRow
                  label={lang === 'bn' ? 'সাউন্ড ইফেক্ট (SFX)' : 'Sound Effects Volume'}
                  value={settings.sfxVolume}
                  min={0}
                  max={1}
                  step={0.05}
                  display={`${Math.round(settings.sfxVolume * 100)}%`}
                  onChange={(v) => setField('sfxVolume', v)}
                />
                <SliderRow
                  label={lang === 'bn' ? 'হরর ইফেক্ট ও নিশির ডাক' : 'Horror Effects & Nishi Whispers'}
                  value={settings.horrorEffectsVolume ?? settings.whisperVolume}
                  min={0}
                  max={1}
                  step={0.05}
                  display={`${Math.round((settings.horrorEffectsVolume ?? settings.whisperVolume) * 100)}%`}
                  onChange={(v) =>
                    onChange({
                      ...settings,
                      horrorEffectsVolume: v,
                      whisperVolume: v,
                    })
                  }
                />
                <ToggleRow
                  label={lang === 'bn' ? 'তীব্র শব্দ কমানো' : 'Reduced Loud Sounds'}
                  checked={settings.reducedLoudSounds}
                  onToggle={() => setField('reducedLoudSounds', !settings.reducedLoudSounds)}
                />
                <ToggleRow
                  label={lang === 'bn' ? 'ভৌতিক অডিও তীব্রতা কমানো' : 'Reduced Horror Intensity'}
                  checked={settings.reducedHorrorIntensity}
                  onToggle={() => setField('reducedHorrorIntensity', !settings.reducedHorrorIntensity)}
                />
              </div>

              <div className="space-y-3.5">
                <SectionTitle lang={lang} bn="সাবটাইটেল ও বাংলা ভয়েস" en="Subtitles & Bengali Voice" />

                <ToggleRow
                  label={lang === 'bn' ? 'সাবটাইটেল দেখান' : 'Show Subtitles'}
                  checked={settings.subtitles}
                  onToggle={() => setField('subtitles', !settings.subtitles)}
                />

                <div className="space-y-1.5">
                  <label className={`text-xs text-[#A5B4C0] ${lang === 'bn' ? 'font-bengali' : ''}`}>
                    {lang === 'bn' ? 'সাবটাইটেল সাইজ (৪ স্তর)' : 'Subtitle Size'}
                  </label>
                  <div className="grid grid-cols-4 gap-1">
                    {(['small', 'normal', 'large', 'xlarge'] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setField('subtitleSize', sz)}
                        className={`min-h-[40px] rounded-lg text-[11px] border cursor-pointer ${
                          settings.subtitleSize === sz
                            ? 'bg-[#FFB65C] text-[#080A0C] border-[#FFB65C] font-semibold'
                            : 'bg-[#101822] text-[#B8C4CE] border-white/10'
                        }`}
                      >
                        {sz === 'small'
                          ? lang === 'bn'
                            ? 'ছোট'
                            : 'S'
                          : sz === 'normal'
                            ? lang === 'bn'
                              ? 'মাঝারি'
                              : 'M'
                            : sz === 'large'
                              ? lang === 'bn'
                                ? 'বড়'
                                : 'L'
                              : lang === 'bn'
                                ? 'অতি বড়'
                                : 'XL'}
                      </button>
                    ))}
                  </div>
                </div>

                <SliderRow
                  label={lang === 'bn' ? 'সাবটাইটেল ব্যাকগ্রাউন্ড' : 'Subtitle Opacity'}
                  value={settings.subtitleBgOpacity}
                  min={0.55}
                  max={0.94}
                  step={0.04}
                  display={`${Math.round(settings.subtitleBgOpacity * 100)}%`}
                  onChange={(v) => setField('subtitleBgOpacity', v)}
                />

                <ToggleRow
                  label={lang === 'bn' ? 'শব্দের দিক নির্দেশক (←/→)' : 'Directional Audio Cues'}
                  checked={settings.directionalCues}
                  onToggle={() => setField('directionalCues', !settings.directionalCues)}
                />

                <div className="space-y-1.5 pt-1">
                  <label className={`text-xs text-[#A5B4C0] ${lang === 'bn' ? 'font-bengali' : ''}`}>
                    {lang === 'bn' ? 'বাংলা ভয়েস ফলব্যাক মোড' : 'Bengali Voice Mode'}
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {(['auto', 'mp3_only', 'subtitles_only'] as VoiceFallbackMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setField('voiceFallbackMode', mode)}
                        className={`min-h-[40px] px-1 rounded-lg text-[11px] border cursor-pointer ${
                          settings.voiceFallbackMode === mode
                            ? 'bg-[#FFB65C] text-[#080A0C] border-[#FFB65C] font-semibold'
                            : 'bg-[#101822] text-[#B8C4CE] border-white/10'
                        } ${lang === 'bn' ? 'font-bengali' : ''}`}
                      >
                        {mode === 'auto'
                          ? lang === 'bn'
                            ? 'অটো'
                            : 'Auto'
                          : mode === 'mp3_only'
                            ? lang === 'bn'
                              ? 'রেকর্ডকৃত'
                              : 'MP3 Only'
                            : lang === 'bn'
                              ? 'সাবটাইটেল'
                              : 'Subtitles'}
                      </button>
                    ))}
                  </div>
                  {voiceDiagnostics && (
                    <div className="mt-1.5 p-2.5 rounded-lg bg-[#0D141D] border border-white/10 text-[11px] space-y-1 text-[#9CB0C0]">
                      <div className="flex items-center justify-between">
                        <span className={lang === 'bn' ? 'font-bengali' : ''}>
                          {lang === 'bn' ? 'রেকর্ডকৃত বাংলা ভয়েস (MP3)' : 'Recorded Bengali MP3s'}
                        </span>
                        <span className="font-mono-num text-[#FFB65C]">
                          {voiceDiagnostics.generatedMp3Count}/{voiceDiagnostics.totalLines}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className={lang === 'bn' ? 'font-bengali' : ''}>
                          {lang === 'bn' ? 'ডিভাইস ভয়েস ফলব্যাক' : 'Device Speech'}
                        </span>
                        <span
                          className={
                            voiceDiagnostics.bengaliSpeechVoiceAvailable
                              ? 'text-emerald-400 truncate'
                              : 'text-[#8899A6]'
                          }
                        >
                          {voiceDiagnostics.bengaliSpeechVoiceAvailable
                            ? voiceDiagnostics.bengaliSpeechVoiceName
                            : lang === 'bn'
                              ? 'সাবটাইটেল সক্রিয়'
                              : 'Subtitles active'}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Full Mobile Touch Controls Customization */}
          {tab === 'controls' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-3">
                  <SectionTitle lang={lang} bn="জয়স্টিক ও বাটন স্কেল" en="Joystick & Button Sizing" />

                  <SliderRow
                    label={lang === 'bn' ? 'জয়স্টিক সাইজ' : 'Joystick Size'}
                    value={settings.joystickSize}
                    min={0.75}
                    max={1.35}
                    step={0.05}
                    display={`${Math.round(settings.joystickSize * 100)}%`}
                    onChange={(v) => setField('joystickSize', v)}
                  />
                  <SliderRow
                    label={lang === 'bn' ? 'অ্যাকশন বাটন সাইজ' : 'Action Button Size'}
                    value={settings.actionButtonSize}
                    min={0.75}
                    max={1.35}
                    step={0.05}
                    display={`${Math.round(settings.actionButtonSize * 100)}%`}
                    onChange={(v) => setField('actionButtonSize', v)}
                  />
                  <SliderRow
                    label={lang === 'bn' ? 'HUD স্কেল' : 'HUD Scale'}
                    value={settings.hudScale}
                    min={0.8}
                    max={1.15}
                    step={0.05}
                    display={`${Math.round(settings.hudScale * 100)}%`}
                    onChange={(v) => setField('hudScale', v)}
                  />
                  <SliderRow
                    label={lang === 'bn' ? 'বাটনের স্বচ্ছতা (Opacity)' : 'Button Opacity'}
                    value={settings.touchOpacity}
                    min={0.35}
                    max={1.0}
                    step={0.05}
                    display={`${Math.round(settings.touchOpacity * 100)}%`}
                    onChange={(v) => setField('touchOpacity', v)}
                  />
                  <SliderRow
                    label={lang === 'bn' ? 'জয়স্টিক ডেড-জোন' : 'Joystick Dead Zone'}
                    value={settings.touchDeadZone}
                    min={0.06}
                    max={0.3}
                    step={0.02}
                    display={`${Math.round(settings.touchDeadZone * 100)}%`}
                    onChange={(v) => setField('touchDeadZone', v)}
                  />
                </div>

                <div className="space-y-3">
                  <SectionTitle lang={lang} bn="ক্যামেরা ও টাচ আচরণ" en="Camera Look & Behavior" />

                  <SliderRow
                    label={lang === 'bn' ? 'ক্যামেরা সেন্সিটিভিটি' : 'Camera Look Sensitivity'}
                    value={settings.cameraSensitivity}
                    min={0.4}
                    max={2.0}
                    step={0.1}
                    display={`${settings.cameraSensitivity.toFixed(1)}x`}
                    onChange={(v) => setField('cameraSensitivity', v)}
                  />
                  <SliderRow
                    label={lang === 'bn' ? 'হাঁটার সেন্সিটিভিটি' : 'Movement Sensitivity'}
                    value={settings.touchSensitivity}
                    min={0.6}
                    max={1.5}
                    step={0.1}
                    display={`${settings.touchSensitivity.toFixed(1)}x`}
                    onChange={(v) => setField('touchSensitivity', v)}
                  />
                  <ToggleRow
                    label={lang === 'bn' ? 'ভাসমান জয়স্টিক (Floating)' : 'Floating Joystick'}
                    checked={settings.floatingJoystick}
                    onToggle={() => setField('floatingJoystick', !settings.floatingJoystick)}
                  />
                  <ToggleRow
                    label={lang === 'bn' ? 'বামহাতি লেআউট (Left-Handed)' : 'Left-Handed Layout'}
                    checked={settings.leftHandedMode}
                    onToggle={() => setField('leftHandedMode', !settings.leftHandedMode)}
                  />
                  <ToggleRow
                    label={lang === 'bn' ? 'ক্যামেরা Y-অক্ষ উল্টানো' : 'Invert Camera Y'}
                    checked={settings.invertCameraY}
                    onToggle={() => setField('invertCameraY', !settings.invertCameraY)}
                  />
                  <ToggleRow
                    label={lang === 'bn' ? 'দৌড় বাটন টগল মোড' : 'Sprint Toggle Mode'}
                    checked={settings.touchSprintToggle}
                    onToggle={() => setField('touchSprintToggle', !settings.touchSprintToggle)}
                  />
                  <ToggleRow
                    label={lang === 'bn' ? 'টাচ ভাইব্রেশন' : 'Touch Vibration'}
                    checked={settings.touchVibration}
                    onToggle={() => setField('touchVibration', !settings.touchVibration)}
                  />
                  <ToggleRow
                    label={lang === 'bn' ? 'টাচ কন্ট্রোল সবসময় দেখান' : 'Always Show Touch Controls'}
                    checked={settings.forceTouchControls}
                    onToggle={() => setField('forceTouchControls', !settings.forceTouchControls)}
                  />
                </div>
              </div>

              {/* Customize Layout & Reset Controls Actions */}
              <div className="pt-3 border-t border-white/10 flex flex-wrap items-center gap-2.5">
                {canCustomizeTouchLayout && onStartCustomizeTouchLayout && (
                  <button
                    type="button"
                    onClick={onStartCustomizeTouchLayout}
                    className={`flex-1 min-w-[180px] min-h-[44px] px-4 rounded-lg bg-[#FFB65C] hover:bg-[#FFC77D] text-[#080B0F] font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer ${
                      lang === 'bn' ? 'font-bengali' : ''
                    }`}
                  >
                    <Move className="w-4 h-4" />
                    <span>{lang === 'bn' ? 'বাটনের অবস্থান কাস্টমাইজ করুন' : 'Customize Control Layout'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={resetMobileControls}
                  className={`min-h-[44px] px-4 rounded-lg bg-[#141E28] hover:bg-[#1E2D3C] border border-white/15 text-xs text-[#DCE4EC] flex items-center justify-center gap-2 cursor-pointer ${
                    lang === 'bn' ? 'font-bengali' : ''
                  }`}
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{lang === 'bn' ? 'কন্ট্রোল ডিফল্টে রিসেট করুন' : 'Reset Controls to Default'}</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 4: Graphics Quality, Mobile FPS Target & PWA Install */}
          {tab === 'graphics' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-3.5">
                <SectionTitle lang={lang} bn="গ্রাফিক্স ও পারফরম্যান্স" en="Graphics & Mobile FPS" />

                <div className="space-y-1.5">
                  <label className={`text-xs text-[#A5B4C0] ${lang === 'bn' ? 'font-bengali' : ''}`}>
                    {lang === 'bn' ? 'গ্রাফিক্স মান' : 'Graphics Quality'}
                  </label>
                  <div className="grid grid-cols-5 gap-1">
                    {(['auto', 'low', 'medium', 'high', 'cinematic'] as GraphicsQuality[]).map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setField('graphics', q)}
                        className={`min-h-[40px] px-1 rounded-lg text-[11px] border transition-colors cursor-pointer ${
                          settings.graphics === q
                            ? 'bg-[#FFB65C] text-[#080A0C] border-[#FFB65C] font-semibold'
                            : 'bg-[#101822] text-[#B8C4CE] border-white/10'
                        } ${lang === 'bn' ? 'font-bengali' : ''}`}
                      >
                        {q === 'auto'
                          ? lang === 'bn'
                            ? 'অটো'
                            : 'Auto'
                          : q === 'low'
                            ? lang === 'bn'
                              ? 'লো'
                              : 'Low'
                            : q === 'medium'
                              ? lang === 'bn'
                                ? 'মিডিয়াম'
                                : 'Med'
                              : q === 'high'
                                ? lang === 'bn'
                                  ? 'হাই'
                                  : 'High'
                                : lang === 'bn'
                                  ? 'সিনেমা'
                                  : 'Cinema'}
                      </button>
                    ))}
                  </div>
                </div>

                {settings.graphics==='auto'&&<p className="text-[11px] leading-relaxed text-[#A9B9C5]">{lang==='bn'?'অটো মোডে ফ্রেম কমলে আগে রেজোলিউশন ধীরে কমে; ফ্রেম স্থির হলে বাড়ে। গল্প বা নিয়ন্ত্রণ বদলায় না।':'Auto preserves scene detail first, reducing render resolution gradually and restoring it when performance stabilizes. Story and controls are unchanged.'}</p>}
                <div className="space-y-1.5">
                  <label className={`text-xs text-[#A5B4C0] ${lang === 'bn' ? 'font-bengali' : ''}`}>
                    {lang === 'bn' ? 'মোবাইল ফ্রেম রেট লক্ষ্য (ব্যাটারি সাশ্রয়)' : 'Mobile Frame Rate Target'}
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {([30, 60] as const).map((fps) => (
                      <button
                        key={fps}
                        type="button"
                        onClick={() => setField('mobileFpsTarget', fps)}
                        className={`min-h-[40px] rounded-lg text-xs border cursor-pointer ${
                          settings.mobileFpsTarget === fps
                            ? 'bg-[#FFB65C] text-[#080A0C] border-[#FFB65C] font-semibold'
                            : 'bg-[#101822] text-[#B8C4CE] border-white/10'
                        }`}
                      >
                        {fps === 30
                          ? lang === 'bn'
                            ? '৩০ FPS (স্থিতিশীল ও ঠান্ডা)'
                            : '30 FPS (Battery Saver)'
                          : lang === 'bn'
                            ? '৬০ FPS (মসৃণ)'
                            : '60 FPS (Smooth)'}
                      </button>
                    ))}
                  </div>
                </div>

                <SliderRow
                  label={lang === 'bn' ? 'রেজোলিউশন স্কেল' : 'Resolution Scale'}
                  value={settings.resolutionScale}
                  min={0.6}
                  max={1.0}
                  step={0.05}
                  display={`${Math.round(settings.resolutionScale * 100)}%`}
                  onChange={(v) => setField('resolutionScale', v)}
                />
              </div>

              <div className="space-y-3.5">
                <SectionTitle lang={lang} bn="হোম স্ক্রিন অ্যাপ (PWA)" en="Home Screen Web App" />
                <p className={`text-xs text-[#9EB0BE] leading-relaxed ${lang === 'bn' ? 'font-bengali' : ''}`}>
                  {lang === 'bn'
                    ? 'হোম স্ক্রিনে নিশি ইনস্টল করলে ব্রাউজারের অ্যাড্রেস বার ছাড়াই আরও বড় পূর্ণস্ক্রিনে খেলা যায়।'
                    : 'Installing NISHI to your Home Screen launches it without browser toolbars for maximum 3D screen space.'}
                </p>
                <PWAInstallButton language={lang} className="w-full" />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const SectionTitle: React.FC<{ lang: 'bn' | 'en'; bn: string; en: string }> = ({ lang, bn, en }) => (
  <h3 className={`text-xs text-[#FFB65C] tracking-wider ${lang === 'bn' ? 'font-bengali font-semibold' : 'uppercase'}`}>
    {lang === 'bn' ? bn : en}
  </h3>
);

const SliderRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (val: number) => void;
}> = ({ label, value, min, max, step, display, onChange }) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between text-xs gap-2">
      <span className="text-[#C4D0DA] truncate">{label}</span>
      <span className="font-mono-num text-[#FFB65C] shrink-0">{display}</span>
    </div>
    <input
      type="range"
      className="w-full nishi-slider"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
    />
  </div>
);

const ToggleRow: React.FC<{
  label: string;
  checked: boolean;
  onToggle: () => void;
}> = ({ label, checked, onToggle }) => (
  <div className="flex items-center justify-between gap-2 text-xs py-0.5">
    <span className="text-[#C4D0DA]">{label}</span>
    <button
      type="button"
      onClick={onToggle}
      className={`min-h-[36px] min-w-[54px] px-3 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
        checked
          ? 'bg-[#FFB65C]/20 border-[#FFB65C] text-[#FFB65C]'
          : 'bg-[#101822] border-white/15 text-[#778A8E]'
      }`}
    >
      {checked ? 'ON' : 'OFF'}
    </button>
  </div>
);
