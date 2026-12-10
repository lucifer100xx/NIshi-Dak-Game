import React, { useRef, useState } from 'react';
import { InputManager } from '../game/InputManager';
import { t, UI_STRINGS } from '../game/i18n';
import { Language } from '../game/types';

interface MobileControlsProps {
  input: InputManager;
  language: Language;
  hasLantern: boolean;
  lanternOn: boolean;
  canInteract: boolean;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  input,
  language,
  hasLantern,
  lanternOn,
  canInteract,
}) => {
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const activeTouchId = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [crouchActive, setCrouchActive] = useState(false);
  const [runActive, setRunActive] = useState(false);

  const handleJoyStart = (e: React.TouchEvent) => {
    e.preventDefault();
    if (activeTouchId.current !== null) return;
    const touch = e.changedTouches[0];
    activeTouchId.current = touch.identifier;
    updateJoy(touch.clientX, touch.clientY);
  };

  const handleJoyMove = (e: React.TouchEvent) => {
    e.preventDefault();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i];
      if (touch.identifier === activeTouchId.current) {
        updateJoy(touch.clientX, touch.clientY);
      }
    }
  };

  const handleJoyEnd = (e: React.TouchEvent) => {
    e.preventDefault();
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === activeTouchId.current) {
        activeTouchId.current = null;
        setKnob({ x: 0, y: 0 });
        input.touchMoveX = 0;
        input.touchMoveZ = 0;
      }
    }
  };

  const updateJoy = (clientX: number, clientY: number) => {
    const el = joyBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.4;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    input.touchMoveX = dx / maxR;
    input.touchMoveZ = dy / maxR;
  };

  return (
    <>
      {/* Landscape guidance banner on narrow portrait mobile screens */}
      <div className="portrait-hint fixed top-16 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 bg-[#0A0F15]/92 border border-[#FFB65C]/40 text-[11px] text-[#E6D6BC] text-center max-w-[85vw] pointer-events-none">
        {t(UI_STRINGS.rotatePhone, language)}
      </div>

      {/* Multi-touch Controls Layer */}
      <div className="fixed inset-x-0 bottom-14 z-20 flex items-end justify-between px-4 sm:px-8 pointer-events-none touch-none select-none">
        {/* Left Virtual Joystick */}
        <div
          ref={joyBaseRef}
          onTouchStart={handleJoyStart}
          onTouchMove={handleJoyMove}
          onTouchEnd={handleJoyEnd}
          onTouchCancel={handleJoyEnd}
          className="relative w-28 h-28 rounded-full bg-[#0A0F15]/60 border border-white/20 pointer-events-auto flex items-center justify-center"
        >
          <div
            className="w-11 h-11 rounded-full bg-[#FFB65C]/75 border border-[#080A0C]"
            style={{
              transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
            }}
          />
        </div>

        {/* Right Action Cluster */}
        <div className="grid grid-cols-3 gap-2 pointer-events-auto">
          <button
            onTouchStart={(e) => {
              e.preventDefault();
              setRunActive(true);
              input.touchRun = true;
            }}
            onTouchEnd={(e) => {
              e.preventDefault();
              setRunActive(false);
              input.touchRun = false;
            }}
            onClick={() => {
              const next = !runActive;
              setRunActive(next);
              input.touchRun = next;
            }}
            className={`w-12 h-12 rounded-full border text-[11px] font-medium flex items-center justify-center ${
              runActive
                ? 'bg-[#FFB65C] text-[#080A0C] border-[#FFB65C]'
                : 'bg-[#0A0F15]/75 text-[#E0E6EB] border-white/20'
            }`}
          >
            {language === 'bn' ? 'দৌড়' : 'Run'}
          </button>

          <button
            onTouchStart={(e) => {
              e.preventDefault();
              input.triggerTouchAction('jump');
            }}
            onClick={() => input.triggerTouchAction('jump')}
            className="w-12 h-12 rounded-full bg-[#0A0F15]/75 active:bg-[#FFB65C] active:text-[#080A0C] border border-white/20 text-[11px] text-[#E0E6EB] flex items-center justify-center"
          >
            {language === 'bn' ? 'লাফ' : 'Jump'}
          </button>

          <button
            onTouchStart={(e) => {
              e.preventDefault();
              const next = !crouchActive;
              setCrouchActive(next);
              input.touchCrouch = next;
            }}
            onClick={() => {
              const next = !crouchActive;
              setCrouchActive(next);
              input.touchCrouch = next;
            }}
            className={`w-12 h-12 rounded-full border text-[11px] flex items-center justify-center ${
              crouchActive
                ? 'bg-[#82B89A] text-[#080A0C] border-[#82B89A]'
                : 'bg-[#0A0F15]/75 text-[#E0E6EB] border-white/20'
            }`}
          >
            {language === 'bn' ? 'লুকাও' : 'Hide'}
          </button>

          <button
            onTouchStart={(e) => {
              e.preventDefault();
              input.triggerTouchAction('interact');
            }}
            onClick={() => input.triggerTouchAction('interact')}
            className={`w-12 h-12 rounded-full border text-[11px] font-semibold flex items-center justify-center ${
              canInteract
                ? 'bg-[#FFB65C] text-[#080A0C] border-[#FFB65C]'
                : 'bg-[#0A0F15]/75 text-[#9EB0BE] border-white/15'
            }`}
          >
            {language === 'bn' ? 'দেখো' : 'Use'}
          </button>

          {hasLantern && (
            <button
              onTouchStart={(e) => {
                e.preventDefault();
                input.triggerTouchAction('lantern');
              }}
              onClick={() => input.triggerTouchAction('lantern')}
              className={`w-12 h-12 rounded-full border text-[11px] flex items-center justify-center ${
                lanternOn
                  ? 'bg-[#FFB65C]/30 text-[#FFB65C] border-[#FFB65C]'
                  : 'bg-[#0A0F15]/75 text-[#9EB0BE] border-white/20'
              }`}
            >
              {language === 'bn' ? 'আলো' : 'Light'}
            </button>
          )}

          <button
            onTouchStart={(e) => {
              e.preventDefault();
              input.triggerTouchAction('inventory');
            }}
            onClick={() => input.triggerTouchAction('inventory')}
            className="w-12 h-12 rounded-full bg-[#0A0F15]/75 border border-white/20 text-[11px] text-[#E0E6EB] flex items-center justify-center"
          >
            {language === 'bn' ? 'ব্যাগ' : 'Bag'}
          </button>
        </div>
      </div>
    </>
  );
};
