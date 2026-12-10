import React from 'react';
import { t, UI_STRINGS } from '../game/i18n';
import { GameSettings, GraphicsQuality } from '../game/types';

interface SettingsMenuProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export const SettingsMenu: React.FC<SettingsMenuProps> = ({
  settings,
  onChange,
  onClose,
}) => {
  const lang = settings.language;

  const setField = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#06090D]/86 pointer-events-auto">
      <div className="max-w-2xl w-full bg-[#0A0F15]/98 border border-white/15 p-6 sm:p-8 space-y-6 max-h-[88vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h2 className={`text-xl text-[#F0EAE0] ${lang === 'bn' ? 'font-bengali font-semibold' : 'font-display tracking-wider'}`}>
            {t(UI_STRINGS.settings, lang)}
          </h2>
          <button
            onClick={onClose}
            className="text-sm text-[#829CB0] hover:text-[#FFB65C] cursor-pointer px-2 py-1"
          >
            {t(UI_STRINGS.close, lang)}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
          {/* Display & Graphics */}
          <div className="space-y-4">
            <h3 className={`text-xs text-[#FFB65C] tracking-wider ${lang === 'bn' ? 'font-bengali' : 'uppercase'}`}>
              {lang === 'bn' ? 'গ্রাফিক্স ও ডিসপ্লে' : 'Display & Graphics'}
            </h3>

            <div className="space-y-1.5">
              <label className="text-xs text-[#A5B4C0]">
                {lang === 'bn' ? 'গ্রাফিক্স মান' : 'Graphics Quality'}
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                  <button
                    key={q}
                    onClick={() => setField('graphics', q)}
                    className={`py-1.5 text-xs border transition-colors cursor-pointer ${
                      settings.graphics === q
                        ? 'bg-[#FFB65C] text-[#080A0C] border-[#FFB65C] font-semibold'
                        : 'bg-[#101822] text-[#B8C4CE] border-white/10 hover:border-white/30'
                    }`}
                  >
                    {q === 'low'
                      ? lang === 'bn'
                        ? 'লো'
                        : 'Low'
                      : q === 'medium'
                        ? lang === 'bn'
                          ? 'মিডিয়াম'
                          : 'Medium'
                        : lang === 'bn'
                          ? 'হাই'
                          : 'High'}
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

            <SliderRow
              label={lang === 'bn' ? 'উজ্জ্বলতা (Brightness)' : 'Brightness'}
              value={settings.brightness}
              min={0.75}
              max={1.5}
              step={0.05}
              display={`${Math.round(settings.brightness * 100)}%`}
              onChange={(v) => setField('brightness', v)}
            />

            <ToggleRow
              label={lang === 'bn' ? 'ক্যামেরা শেক' : 'Camera Shake'}
              checked={settings.cameraShake}
              onToggle={() => setField('cameraShake', !settings.cameraShake)}
            />
            <ToggleRow
              label={lang === 'bn' ? 'ফ্ল্যাশিং কমানো (বজ্রপাত)' : 'Reduced Flashing Effects'}
              checked={settings.reducedFlashing}
              onToggle={() => setField('reducedFlashing', !settings.reducedFlashing)}
            />
          </div>

          {/* Audio & Language */}
          <div className="space-y-4">
            <h3 className={`text-xs text-[#FFB65C] tracking-wider ${lang === 'bn' ? 'font-bengali' : 'uppercase'}`}>
              {lang === 'bn' ? 'সাউন্ড, ভাষা ও কন্ট্রোল' : 'Audio, Language & Controls'}
            </h3>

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
              label={lang === 'bn' ? 'মিউজিক ও ড্রোন' : 'Music Volume'}
              value={settings.musicVolume}
              min={0}
              max={1}
              step={0.05}
              display={`${Math.round(settings.musicVolume * 100)}%`}
              onChange={(v) => setField('musicVolume', v)}
            />
            <SliderRow
              label={lang === 'bn' ? 'পরিবেশের শব্দ (বৃষ্টি)' : 'Environment Audio'}
              value={settings.environmentVolume}
              min={0}
              max={1}
              step={0.05}
              display={`${Math.round(settings.environmentVolume * 100)}%`}
              onChange={(v) => setField('environmentVolume', v)}
            />
            <SliderRow
              label={lang === 'bn' ? 'ভয়েস ও নিশির ডাক' : 'Voice Volume'}
              value={settings.voiceVolume}
              min={0}
              max={1}
              step={0.05}
              display={`${Math.round(settings.voiceVolume * 100)}%`}
              onChange={(v) => setField('voiceVolume', v)}
            />
            <SliderRow
              label={lang === 'bn' ? 'সাউন্ড ইফেক্ট (SFX)' : 'Sound Effects'}
              value={settings.sfxVolume}
              min={0}
              max={1}
              step={0.05}
              display={`${Math.round(settings.sfxVolume * 100)}%`}
              onChange={(v) => setField('sfxVolume', v)}
            />

            <div className="space-y-1.5 pt-1">
              <label className="text-xs text-[#A5B4C0]">
                {lang === 'bn' ? 'ভাষা (Language)' : 'Language'}
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => setField('language', 'bn')}
                  className={`py-1.5 text-xs font-bengali border cursor-pointer ${
                    settings.language === 'bn'
                      ? 'bg-[#FFB65C] text-[#080A0C] border-[#FFB65C] font-semibold'
                      : 'bg-[#101822] text-[#B8C4CE] border-white/10'
                  }`}
                >
                  বাংলা
                </button>
                <button
                  onClick={() => setField('language', 'en')}
                  className={`py-1.5 text-xs border cursor-pointer ${
                    settings.language === 'en'
                      ? 'bg-[#FFB65C] text-[#080A0C] border-[#FFB65C] font-semibold'
                      : 'bg-[#101822] text-[#B8C4CE] border-white/10'
                  }`}
                >
                  English
                </button>
              </div>
            </div>

            <ToggleRow
              label={lang === 'bn' ? 'সাবটাইটেল' : 'Subtitles'}
              checked={settings.subtitles}
              onToggle={() => setField('subtitles', !settings.subtitles)}
            />
            <ToggleRow
              label={lang === 'bn' ? 'টাচ কন্ট্রোল সবসময় দেখান' : 'Show On-Screen Touch Controls'}
              checked={settings.forceTouchControls}
              onToggle={() => setField('forceTouchControls', !settings.forceTouchControls)}
            />
            <SliderRow
              label={lang === 'bn' ? 'টাচ সেন্সিটিভিটি' : 'Touch Sensitivity'}
              value={settings.touchSensitivity}
              min={0.5}
              max={1.5}
              step={0.1}
              display={`${settings.touchSensitivity.toFixed(1)}x`}
              onChange={(v) => setField('touchSensitivity', v)}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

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
    <div className="flex items-center justify-between text-xs">
      <span className="text-[#B8C4CE]">{label}</span>
      <span className="font-mono-num text-[#FFB65C]">{display}</span>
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
  <div className="flex items-center justify-between text-xs py-1">
    <span className="text-[#B8C4CE]">{label}</span>
    <button
      onClick={onToggle}
      className={`px-3 py-1 border text-xs cursor-pointer transition-colors ${
        checked
          ? 'bg-[#FFB65C]/20 border-[#FFB65C] text-[#FFB65C]'
          : 'bg-[#101822] border-white/15 text-[#778A8E]'
      }`}
    >
      {checked ? 'ON' : 'OFF'}
    </button>
  </div>
);
