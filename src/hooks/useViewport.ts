import { useEffect, useState } from 'react';

export interface ViewportState {
  width: number;
  height: number;
  aspect: number;
  isPortrait: boolean;
  isLandscape: boolean;
  isTouchDevice: boolean;
  /** True for smartphones in portrait or landscape */
  isMobile: boolean;
  /** True for short landscape screens (phones in landscape, including 640x360..932x430 & toolbar-reduced 800x240) */
  isShortLandscape: boolean;
  /** True when browser toolbars reduce landscape height below 320px (e.g., 800x240, 915x280) */
  isUltraShort: boolean;
  /** True for touch tablets */
  isTablet: boolean;
}

function readViewport(): ViewportState {
  if (typeof window === 'undefined') {
    return {
      width: 1280,
      height: 720,
      aspect: 16 / 9,
      isPortrait: false,
      isLandscape: true,
      isTouchDevice: false,
      isMobile: false,
      isShortLandscape: false,
      isUltraShort: false,
      isTablet: false,
    };
  }

  const vv = window.visualViewport;
  const width = Math.max(1, Math.round(vv ? vv.width : window.innerWidth));
  const height = Math.max(1, Math.round(vv ? vv.height : window.innerHeight));
  const aspect = width / height;
  const isPortrait = height > width;
  const isLandscape = !isPortrait;

  const hasTouchPoints = (navigator.maxTouchPoints ?? 0) > 0;
  const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const anyCoarse = window.matchMedia?.('(any-pointer: coarse)').matches ?? false;
  const isTouchDevice = 'ontouchstart' in window || hasTouchPoints || coarsePointer || anyCoarse;

  const minDim = Math.min(width, height);
  const maxDim = Math.max(width, height);
  const isMobile =
    (isTouchDevice && minDim <= 560) ||
    (isTouchDevice && isPortrait && width <= 540) ||
    (isLandscape && height <= 460 && maxDim <= 1024);
  const isTablet = isTouchDevice && !isMobile && minDim > 560;
  const isShortLandscape = isLandscape && height <= 460;
  const isUltraShort = isLandscape && height <= 320;

  return {
    width,
    height,
    aspect,
    isPortrait,
    isLandscape,
    isTouchDevice,
    isMobile,
    isShortLandscape,
    isUltraShort,
    isTablet,
  };
}

export function useViewport(): ViewportState {
  const [viewport, setViewport] = useState<ViewportState>(() => readViewport());

  useEffect(() => {
    let rafId = 0;

    const scheduleUpdate = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        const next = readViewport();
        setViewport((prev) => {
          if (
            prev.width === next.width &&
            prev.height === next.height &&
            prev.isTouchDevice === next.isTouchDevice
          ) {
            return prev;
          }
          return next;
        });
      });
    };

    scheduleUpdate();

    window.addEventListener('resize', scheduleUpdate, { passive: true });
    window.addEventListener('orientationchange', scheduleUpdate, { passive: true });
    window.visualViewport?.addEventListener('resize', scheduleUpdate, { passive: true });
    window.visualViewport?.addEventListener('scroll', scheduleUpdate, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', scheduleUpdate);
      window.removeEventListener('orientationchange', scheduleUpdate);
      window.visualViewport?.removeEventListener('resize', scheduleUpdate);
      window.visualViewport?.removeEventListener('scroll', scheduleUpdate);
    };
  }, []);

  return viewport;
}
