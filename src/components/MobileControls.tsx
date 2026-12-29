import React, { useEffect, useRef, useState } from 'react';
import { Check, Flame, RotateCcw } from 'lucide-react';
import { InputManager } from '../game/InputManager';
import { GameSettings, TouchLayoutOffsets } from '../game/types';
import {shortAction} from '../game/MissionGuide';
import { ViewportState } from '../hooks/useViewport';

interface MobileControlsProps {
  input: InputManager;
  settings: GameSettings;
  viewport: ViewportState;
  hasLantern: boolean;
  lanternOn: boolean;
  distractionReady?: boolean;
  distractionCooldown?: number;
  canInteract: boolean;
  interactId?: string|null;
  dangerChase?: boolean;
  canHide?: boolean;
  isHidingActive?: boolean;
  isSitting?: boolean;
  isCrouching?: boolean;
  customizationMode?: boolean;
  onUpdateOffsets?: (offsets: TouchLayoutOffsets) => void;
  onExitCustomization?: () => void;
}

const DEFAULT_OFFSETS: TouchLayoutOffsets = {
  joystickX: 0,
  joystickY: 0,
  actionsX: 0,
  actionsY: 0,
};

export const MobileControls: React.FC<MobileControlsProps> = ({
  input,
  settings,
  viewport,
  hasLantern,
  lanternOn,
  distractionReady=false,
  distractionCooldown=0,
  canInteract,
  interactId,
  dangerChase=false,
  canHide = false,
  isHidingActive = false,
  isSitting = false,
  isCrouching = false,
  customizationMode = false,
  onUpdateOffsets,
  onExitCustomization,
}) => {
  const language = settings.language;
  const leftHanded = Boolean(settings.leftHandedMode);
  const floatingJoy = settings.floatingJoystick !== false;
  const deadZone = Math.max(0.05, Math.min(0.35, settings.touchDeadZone ?? 0.08));
  const opacity = Math.max(0.3, Math.min(1.0, settings.touchOpacity ?? 0.78));
  const offsets = settings.touchLayoutOffsets ?? DEFAULT_OFFSETS;

  // Compute physical pixel sizes ensuring comfortable >= 44px touch targets
  const sizeBase =
    settings.touchControlSize === 'large'
      ? 1.12
      : settings.touchControlSize === 'compact'
        ? 0.9
        : 1.0;
  const joyScale = Math.max(0.75, Math.min(1.4, (settings.joystickSize ?? 1.0) * sizeBase));
  const btnScale = Math.max(0.75, Math.min(1.4, (settings.actionButtonSize ?? 1.0) * sizeBase));
  const shortFactor = viewport.isUltraShort ? 0.86 : viewport.isShortLandscape ? 0.94 : 1.0;

  const joyDiameter = Math.round(108 * joyScale * shortFactor);
  const knobDiameter = Math.round(44 * joyScale * shortFactor);
  const btnSize = Math.max(44, Math.round(50 * btnScale * shortFactor));
  const primaryBtnSize = Math.max(48, Math.round(58 * btnScale * shortFactor));

  // Joystick multi-touch pointer tracking
  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const joyFixedBaseRef = useRef<HTMLDivElement | null>(null);
  const [joyActive, setJoyActive] = useState(false);
  const [floatingPos, setFloatingPos] = useState<{ x: number; y: number } | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  // Camera look multi-touch pointer tracking
  const lookPointerId = useRef<number | null>(null);
  const lookLast = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lookStart = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lookDragging = useRef(false);

  // Action toggle states
  const [runActive, setRunActive] = useState(false);
  const [crouchActive, setCrouchActive] = useState(isCrouching);

  // Drag-to-reposition state for Customization Mode
  const dragTarget = useRef<'joystick' | 'actions' | null>(null);
  const dragPointerId = useRef<number | null>(null);
  const dragStartPos = useRef<{ x: number; y: number; origX: number; origY: number }>({
    x: 0,
    y: 0,
    origX: 0,
    origY: 0,
  });

  useEffect(() => {
    setCrouchActive(isCrouching);
  }, [isCrouching]);

  // Clear touch inputs cleanly on unmount, hiding switch, or customization toggle
  useEffect(() => {
    const resetMovement = () => {
      joyPointerId.current = null;
      lookPointerId.current = null;
      setJoyActive(false);
      setFloatingPos(null);
      setKnob({ x: 0, y: 0 });
      input.touchMoveX = 0;
      input.touchMoveZ = 0;
      input.touchRun = false;
      setRunActive(false);
      input.touchPeekDir = 0;
    };
    if (isHidingActive || customizationMode) {
      resetMovement();
    }
    window.addEventListener('blur', resetMovement);
    window.addEventListener('orientationchange', resetMovement);
    return () => {
      window.removeEventListener('blur', resetMovement);
      window.removeEventListener('orientationchange', resetMovement);
      input.touchMoveX = 0;
      input.touchMoveZ = 0;
      input.touchRun = false;
      input.touchPeekDir = 0;
    };
  }, [input, isHidingActive, customizationMode]);

  const pulseHaptic = (ms = 10) => {
    if (settings.touchVibration && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(ms);
      } catch {
        // Ignore browser vibration restrictions
      }
    }
  };

  const applyJoystickDelta = (clientX: number, clientY: number) => {
    const maxR = joyDiameter * 0.4;
    const rawDx = clientX - joyOrigin.current.x;
    const rawDy = clientY - joyOrigin.current.y;
    const dist = Math.hypot(rawDx, rawDy);
    const clampedDist = Math.min(dist, maxR);
    const angle = dist > 0.001 ? Math.atan2(rawDy, rawDx) : 0;
    const kx = Math.cos(angle) * clampedDist;
    const ky = Math.sin(angle) * clampedDist;
    setKnob({ x: kx, y: ky });

    const norm = maxR > 0 ? clampedDist / maxR : 0;
    if (norm < deadZone) {
      input.touchMoveX = 0;
      input.touchMoveZ = 0;
      return;
    }
    const scaled = Math.pow((norm - deadZone) / (1 - deadZone), 0.72); // handy: quick response, still fine at low tilt
    input.touchMoveX = Math.cos(angle) * scaled;
    input.touchMoveZ = Math.sin(angle) * scaled;
  };

  const endJoystick = (pointerId: number) => {
    if (joyPointerId.current !== pointerId) return;
    joyPointerId.current = null;
    setJoyActive(false);
    setFloatingPos(null);
    setKnob({ x: 0, y: 0 });
    input.touchMoveX = 0;
    input.touchMoveZ = 0;
  };

  // Floating Movement Zone Pointer Handlers
  const onMoveZonePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (customizationMode || isHidingActive || !floatingJoy) return;
    if (joyPointerId.current !== null) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    joyOrigin.current = { x: e.clientX, y: e.clientY };
    setFloatingPos({ x: e.clientX, y: e.clientY });
    setJoyActive(true);
    setKnob({ x: 0, y: 0 });
  };

  const onMoveZonePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.preventDefault();
    applyJoystickDelta(e.clientX, e.clientY);
  };

  const onMoveZonePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.preventDefault();
    endJoystick(e.pointerId);
  };

  // Fixed Joystick Pointer Handlers
  const onFixedJoyPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (customizationMode || isHidingActive) return;
    if (joyPointerId.current !== null) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = joyFixedBaseRef.current?.getBoundingClientRect();
    if (!rect) return;
    joyPointerId.current = e.pointerId;
    joyOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    setJoyActive(true);
    applyJoystickDelta(e.clientX, e.clientY);
  };

  // Camera Look Surface Pointer Handlers (Simultaneous with Joystick & Action Buttons)
  const onLookPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (customizationMode || isHidingActive) return;
    if (lookPointerId.current !== null) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    lookPointerId.current = e.pointerId;
    lookStart.current = { x: e.clientX, y: e.clientY };
    lookLast.current = { x: e.clientX, y: e.clientY };
    lookDragging.current = false;
  };

  const onLookPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    e.preventDefault();
    const dx = e.clientX - lookLast.current.x;
    const dy = e.clientY - lookLast.current.y;
    lookLast.current = { x: e.clientX, y: e.clientY };

    if (!lookDragging.current) {
      const distFromStart = Math.hypot(
        e.clientX - lookStart.current.x,
        e.clientY - lookStart.current.y,
      );
      if (distFromStart < 6) return;
      lookDragging.current = true;
    }

    input.addTouchLook(dx, dy);
  };

  const onLookPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    e.preventDefault();
    lookPointerId.current = null;
    lookDragging.current = false;
  };

  // Drag-to-reposition handlers for Customization Mode
  const startClusterDrag = (
    target: 'joystick' | 'actions',
    e: React.PointerEvent<HTMLDivElement>,
  ) => {
    if (!customizationMode || !onUpdateOffsets) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragTarget.current = target;
    dragPointerId.current = e.pointerId;
    dragStartPos.current = {
      x: e.clientX,
      y: e.clientY,
      origX: target === 'joystick' ? offsets.joystickX : offsets.actionsX,
      origY: target === 'joystick' ? offsets.joystickY : offsets.actionsY,
    };
  };

  const moveClusterDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!customizationMode || !onUpdateOffsets || dragPointerId.current !== e.pointerId || !dragTarget.current) {
      return;
    }
    e.preventDefault();
    const dx = e.clientX - dragStartPos.current.x;
    const dy = e.clientY - dragStartPos.current.y;
    const clampedX = Math.max(-120, Math.min(120, Math.round(dragStartPos.current.origX + dx)));
    const clampedY = Math.max(-110, Math.min(60, Math.round(dragStartPos.current.origY + dy)));
    if (dragTarget.current === 'joystick') {
      onUpdateOffsets({ ...offsets, joystickX: clampedX, joystickY: clampedY });
    } else {
      onUpdateOffsets({ ...offsets, actionsX: clampedX, actionsY: clampedY });
    }
  };

  const endClusterDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragPointerId.current !== e.pointerId) return;
    dragPointerId.current = null;
    dragTarget.current = null;
  };

  const showPrimaryAction = isHidingActive || canInteract || canHide || isSitting;

  const primaryIsHide = !isHidingActive && !isSitting && canHide && (!canInteract || dangerChase);
  const extraHide = !isHidingActive && !isSitting && canHide && canInteract && !dangerChase && !customizationMode;
  const primaryLabel = isHidingActive
    ? language === 'bn'
      ? 'বের'
      : 'Exit'
    : isSitting
      ? language === 'bn'
        ? 'দাঁড়াও'
        : 'Stand'
      : canHide && (!canInteract||dangerChase)
        ? language === 'bn'
          ? 'লুকাও'
          : 'Hide'
        : shortAction(interactId)[language];

  const joyTransform = `translate3d(${offsets.joystickX}px, ${offsets.joystickY}px, 0)`;
  const actionsTransform = `translate3d(${offsets.actionsX}px, ${offsets.actionsY}px, 0)`;

  return (
    <div className="fixed inset-0 z-15 pointer-events-none select-none nishi-play-surface">
      {/* Customization Mode Banner */}
      {customizationMode && (
        <div className="fixed top-2 left-1/2 -translate-x-1/2 z-50 pointer-events-auto flex items-center gap-2 px-3 py-2 rounded-xl bg-[#0A1118]/96 border border-[#FFB65C]/60 shadow-2xl nishi-safe-top">
          <span className={`text-xs text-[#F2E6D2] px-1 ${language === 'bn' ? 'font-bengali' : ''}`}>
            {language === 'bn'
              ? 'জয়স্টিক বা বাটন টেনে সরান'
              : 'Drag joystick or buttons to reposition'}
          </span>
          <button
            type="button"
            onClick={() => onUpdateOffsets?.({ ...DEFAULT_OFFSETS })}
            className="min-h-[38px] px-2.5 rounded-lg bg-[#14202B] hover:bg-[#1E2E3E] border border-white/15 text-xs text-[#C8D8E4] flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{language === 'bn' ? 'রিসেট' : 'Reset'}</span>
          </button>
          <button
            type="button"
            onClick={() => onExitCustomization?.()}
            className="min-h-[38px] px-3 rounded-lg bg-[#FFB65C] hover:bg-[#FFC77D] text-[#080B0F] font-semibold text-xs flex items-center gap-1 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{language === 'bn' ? 'সম্পন্ন' : 'Done'}</span>
          </button>
        </div>
      )}

      {/* Split Full-Screen Touch Surfaces: Movement Zone (floating joystick) + Camera Look Zone */}
      {!isHidingActive && !customizationMode && (
        <div
          className={`fixed inset-0 top-14 flex ${leftHanded ? 'flex-row-reverse' : 'flex-row'} pointer-events-none`}
        >
          {/* Movement Half (active only when floating joystick is enabled) */}
          <div
            onPointerDown={onMoveZonePointerDown}
            onPointerMove={onMoveZonePointerMove}
            onPointerUp={onMoveZonePointerUp}
            onPointerCancel={onMoveZonePointerUp}
            onLostPointerCapture={onMoveZonePointerUp}
            className={`w-[46%] h-full nishi-play-surface ${
              floatingJoy ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
          />

          {/* Camera Look Half (drag anywhere on open canvas to pan/look around smoothly) */}
          <div
            onPointerDown={onLookPointerDown}
            onPointerMove={onLookPointerMove}
            onPointerUp={onLookPointerUp}
            onPointerCancel={onLookPointerUp}
            onLostPointerCapture={onLookPointerUp}
            className="w-[54%] h-full pointer-events-auto nishi-play-surface"
          />
        </div>
      )}

      {/* Floating Joystick Visual Indicator (appears right where thumb touches) */}
      {floatingJoy && joyActive && floatingPos && !isHidingActive && !customizationMode && (
        <div
          className="fixed rounded-full border border-[#FFB65C]/55 bg-[#080D13]/55 flex items-center justify-center pointer-events-none"
          style={{
            width: `${joyDiameter}px`,
            height: `${joyDiameter}px`,
            left: `${floatingPos.x - joyDiameter / 2}px`,
            top: `${floatingPos.y - joyDiameter / 2}px`,
            opacity,
          }}
        >
          <div
            className="rounded-full bg-[#FFB65C]/80 border border-[#080A0C]"
            style={{
              width: `${knobDiameter}px`,
              height: `${knobDiameter}px`,
              transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
            }}
          />
        </div>
      )}

      {/* Anchored Bottom Perimeter Control Clusters */}
      <div
        className={`fixed inset-x-0 bottom-0 flex items-end justify-between pointer-events-none ${
          leftHanded ? 'flex-row-reverse' : 'flex-row'
        }`}
        style={{
          paddingBottom: 'max(10px, var(--sab))',
          paddingLeft: 'max(14px, var(--sal))',
          paddingRight: 'max(14px, var(--sar))',
        }}
      >
        {/* Movement / Peek Cluster */}
        <div
          onPointerDown={(e) => startClusterDrag('joystick', e)}
          onPointerMove={moveClusterDrag}
          onPointerUp={endClusterDrag}
          onPointerCancel={endClusterDrag}
          style={{ transform: joyTransform, opacity: customizationMode ? 0.95 : opacity }}
          className={`${floatingJoy && !isHidingActive && !customizationMode ? 'pointer-events-none' : 'pointer-events-auto'} ${
            customizationMode ? 'p-2 rounded-2xl border-2 border-dashed border-[#FFB65C] bg-[#080D13]/60' : ''
          }`}
        >
          {isHidingActive && !customizationMode ? (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  pulseHaptic(8);
                  input.touchPeekDir = -1;
                }}
                onPointerUp={(e) => {
                  e.preventDefault();
                  input.touchPeekDir = 0;
                }}
                onPointerCancel={() => {
                  input.touchPeekDir = 0;
                }}
                style={{ width: `${primaryBtnSize}px`, height: `${primaryBtnSize}px` }}
                className={`rounded-full bg-[#0A1613]/85 active:bg-[#82B89A] active:text-[#080A0C] border border-[#82B89A]/60 text-[#DDF2E5] text-[11px] font-medium flex items-center justify-center ${
                  language === 'bn' ? 'font-bengali' : ''
                }`}
              >
                {language === 'bn' ? '← উঁকি' : '← Peek'}
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  pulseHaptic(8);
                  input.touchPeekDir = 1;
                }}
                onPointerUp={(e) => {
                  e.preventDefault();
                  input.touchPeekDir = 0;
                }}
                onPointerCancel={() => {
                  input.touchPeekDir = 0;
                }}
                style={{ width: `${primaryBtnSize}px`, height: `${primaryBtnSize}px` }}
                className={`rounded-full bg-[#0A1613]/85 active:bg-[#82B89A] active:text-[#080A0C] border border-[#82B89A]/60 text-[#DDF2E5] text-[11px] font-medium flex items-center justify-center ${
                  language === 'bn' ? 'font-bengali' : ''
                }`}
              >
                {language === 'bn' ? 'উঁকি →' : 'Peek →'}
              </button>
            </div>
          ) : (
            <div
              ref={joyFixedBaseRef}
              onPointerDown={floatingJoy ? undefined : onFixedJoyPointerDown}
              onPointerMove={floatingJoy ? undefined : onMoveZonePointerMove}
              onPointerUp={floatingJoy ? undefined : onMoveZonePointerUp}
              onPointerCancel={floatingJoy ? undefined : onMoveZonePointerUp}
              onLostPointerCapture={floatingJoy ? undefined : onMoveZonePointerUp}
              style={{
                width: `${joyDiameter}px`,
                height: `${joyDiameter}px`,
                opacity: floatingJoy && joyActive ? 0.15 : 1,
              }}
              className={`relative rounded-full bg-[#0A0F15]/55 border ${
                joyActive ? 'border-[#FFB65C]/65' : 'border-white/22'
              } flex items-center justify-center transition-opacity ${
                floatingJoy && !customizationMode ? 'pointer-events-none' : 'pointer-events-auto'
              }`}
            >
              {/* Subtle directional guide dots */}
              <span className="absolute top-2 w-1 h-1 rounded-full bg-white/30" />
              <span className="absolute bottom-2 w-1 h-1 rounded-full bg-white/30" />
              <span className="absolute left-2 w-1 h-1 rounded-full bg-white/30" />
              <span className="absolute right-2 w-1 h-1 rounded-full bg-white/30" />
              <div
                className="rounded-full bg-[#FFB65C]/78 border border-[#080A0C] shadow"
                style={{
                  width: `${knobDiameter}px`,
                  height: `${knobDiameter}px`,
                  transform: floatingJoy
                    ? 'translate3d(0,0,0)'
                    : `translate3d(${knob.x}px, ${knob.y}px, 0)`,
                }}
              />
            </div>
          )}
        </div>

        {/* Context-Aware Action Cluster */}
        <div
          onPointerDown={(e) => startClusterDrag('actions', e)}
          onPointerMove={moveClusterDrag}
          onPointerUp={endClusterDrag}
          onPointerCancel={endClusterDrag}
          style={{ transform: actionsTransform, opacity: customizationMode ? 0.95 : opacity }}
          className={`pointer-events-auto flex flex-col items-end gap-2 ${
            customizationMode ? 'p-2 rounded-2xl border-2 border-dashed border-[#FFB65C] bg-[#080D13]/60' : ''
          }`}
        >
          {/* Optional stone action only when useful; never covers the emergency Hide or Exit control. */}
          <div className="flex gap-2 items-end">
            {!isHidingActive && !dangerChase && !customizationMode && (distractionReady || distractionCooldown > 0) && (
              <button
                type="button"
                disabled={!distractionReady}
                aria-label={language==='bn'?'ঢিল ছোড়ো':'Throw stone'}
                onPointerDown={(e) => {e.preventDefault();if(distractionReady){pulseHaptic(10);input.triggerTouchAction('distraction');}}}
                style={{width:`${btnSize}px`,height:`${btnSize}px`}}
                className="rounded-full bg-[#19292B]/90 border border-[#9BBBC1]/60 text-[#E1F1F2] text-[10px] font-semibold disabled:opacity-50 active:scale-95"
              >
                {distractionReady ? (language==='bn'?'ঢিল':'Stone') : `${distractionCooldown}s`}
              </button>
            )}
            {extraHide && (
              <button type="button" aria-label={language==='bn'?'আশ্রয়ে লুকাও':'Hide in shelter'} onPointerDown={e=>{e.preventDefault();pulseHaptic(14);input.triggerTouchAction('hide')}} style={{width:`${btnSize}px`,height:`${btnSize}px`}} className="rounded-full border-2 bg-[#82B89A] border-[#B6E2C8] text-[#070B0A] text-[11px] font-semibold shadow-lg active:scale-95">{language==='bn'?'লুকাও':'Hide'}</button>
            )}
          {/* Context-Sensitive Primary Action Button (Interact / Hide / Exit Hiding / Stand Up) */}
          {(showPrimaryAction || customizationMode) && (
            <button
              type="button"
              onPointerDown={(e) => {
                if (customizationMode) return;
                e.preventDefault();
                pulseHaptic(14);
                input.triggerTouchAction(primaryIsHide?'hide':'interact');
              }}
              style={{ width: `${primaryBtnSize}px`, height: `${primaryBtnSize}px` }}
              className={`rounded-full border-2 font-semibold text-xs flex items-center justify-center shadow-lg transition-transform active:scale-95 ${
                isHidingActive || (canHide && (!canInteract||dangerChase))
                  ? 'bg-[#82B89A] text-[#070B0A] border-[#B6E2C8]'
                  : 'bg-[#FFB65C] text-[#080A0C] border-[#FFE0B0]'
              } ${language === 'bn' ? 'font-bengali' : ''}`}
            >
              {primaryLabel}
            </button>
          )}

          </div>

          {/* Secondary Ergonomic Row */}
          <div className="flex items-center gap-2">
            {/* Lantern Toggle (shown only once Arif owns the hurricane lantern, or in customization mode) */}
            {(hasLantern || customizationMode) && (
              <button
                type="button"
                onPointerDown={(e) => {
                  if (customizationMode) return;
                  e.preventDefault();
                  pulseHaptic(10);
                  input.triggerTouchAction('lantern');
                }}
                style={{ width: `${btnSize}px`, height: `${btnSize}px` }}
                className={`rounded-full border text-[11px] font-medium flex flex-col items-center justify-center leading-none gap-0.5 active:scale-95 ${
                  lanternOn
                    ? 'bg-[#FFB65C]/28 text-[#FFD294] border-[#FFB65C]'
                    : 'bg-[#0A0F15]/80 text-[#B4C3CF] border-white/22'
                } ${language === 'bn' ? 'font-bengali' : ''}`}
              >
                <Flame className="w-3.5 h-3.5" />
                <span>{language === 'bn' ? lanternOn?'নেভাও':'জ্বালাও' : lanternOn?'Douse':'Light'}</span>
              </button>
            )}

            {/* Exploration-Only Movement Modifiers (hidden while tucked inside hiding spots) */}
            {(!isHidingActive || customizationMode) && (
              <>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    if (customizationMode) return;
                    e.preventDefault();
                    pulseHaptic(8);
                    const next = !crouchActive;
                    setCrouchActive(next);
                    input.touchCrouch = next;
                  }}
                  style={{ width: `${btnSize}px`, height: `${btnSize}px` }}
                  className={`rounded-full border text-[11px] font-medium flex items-center justify-center active:scale-95 ${
                    crouchActive
                      ? 'bg-[#82B89A] text-[#080A0C] border-[#B2DEC5]'
                      : 'bg-[#0A0F15]/80 text-[#DCE4EC] border-white/22'
                  } ${language === 'bn' ? 'font-bengali' : ''}`}
                >
                  {language === 'bn' ? 'নুয়ে' : 'Crouch'}
                </button>

                <button
                  type="button"
                  onPointerDown={(e) => {
                    if (customizationMode) return;
                    e.preventDefault();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    pulseHaptic(8);
                    if (settings.touchSprintToggle) {
                      const next = !runActive;
                      setRunActive(next);
                      input.touchRun = next;
                    } else {
                      setRunActive(true);
                      input.touchRun = true;
                    }
                  }}
                  onPointerUp={(e) => {
                    if (customizationMode) return;
                    e.preventDefault();
                    if (!settings.touchSprintToggle) {
                      setRunActive(false);
                      input.touchRun = false;
                    }
                  }}
                  onPointerCancel={() => {
                    if (!settings.touchSprintToggle) {
                      setRunActive(false);
                      input.touchRun = false;
                    }
                  }}
                  style={{ width: `${btnSize}px`, height: `${btnSize}px` }}
                  className={`rounded-full border text-[11px] font-medium flex items-center justify-center active:scale-95 ${
                    runActive
                      ? 'bg-[#FFB65C] text-[#080A0C] border-[#FFE0B0]'
                      : 'bg-[#0A0F15]/80 text-[#DCE4EC] border-white/22'
                  } ${language === 'bn' ? 'font-bengali' : ''}`}
                >
                  {language === 'bn' ? 'দৌড়' : 'Sprint'}
                </button>

                {!isSitting && (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      if (customizationMode) return;
                      e.preventDefault();
                      pulseHaptic(8);
                      input.triggerTouchAction('jump');
                    }}
                    style={{ width: `${btnSize}px`, height: `${btnSize}px` }}
                    className={`rounded-full bg-[#0A0F15]/80 active:bg-[#FFB65C] active:text-[#080A0C] border border-white/22 text-[#DCE4EC] text-[11px] font-medium flex items-center justify-center active:scale-95 ${
                      language === 'bn' ? 'font-bengali' : ''
                    }`}
                  >
                    {language === 'bn' ? 'লাফ' : 'Jump'}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
