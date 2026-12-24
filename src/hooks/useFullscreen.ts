import { RefObject, useCallback, useEffect, useState } from 'react';

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  mozFullScreenElement?: Element | null;
  msFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  mozCancelFullScreen?: () => Promise<void> | void;
  msExitFullscreen?: () => Promise<void> | void;
  webkitFullscreenEnabled?: boolean;
};

type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
  mozRequestFullScreen?: () => Promise<void> | void;
  msRequestFullscreen?: () => Promise<void> | void;
};

function getFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null;
  const doc = document as FullscreenDocument;
  return (
    doc.fullscreenElement ??
    doc.webkitFullscreenElement ??
    doc.mozFullScreenElement ??
    doc.msFullscreenElement ??
    null
  );
}

function checkFullscreenSupport(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDocument;
  const root = document.documentElement as FullscreenElement;
  const enabled =
    doc.fullscreenEnabled === true ||
    doc.webkitFullscreenEnabled === true ||
    typeof root.requestFullscreen === 'function' ||
    typeof root.webkitRequestFullscreen === 'function';
  return enabled;
}

export async function tryLockLandscapeOrientation(): Promise<boolean> {
  try {
    const orientation = screen?.orientation as
      | (ScreenOrientation & { lock?: (mode: string) => Promise<void> })
      | undefined;
    if (orientation && typeof orientation.lock === 'function') {
      await orientation.lock('landscape');
      return true;
    }
  } catch {
    // Gracefully ignore unsupported or browser-rejected orientation locks
  }
  return false;
}

export interface FullscreenController {
  isSupported: boolean;
  isFullscreen: boolean;
  error: string | null;
  enterFullscreen: (lockLandscape?: boolean) => Promise<boolean>;
  exitFullscreen: () => Promise<void>;
  toggleFullscreen: (lockLandscape?: boolean) => Promise<void>;
  clearError: () => void;
}

export function useFullscreen(targetRef: RefObject<HTMLElement | null>): FullscreenController {
  const [isSupported] = useState<boolean>(() => checkFullscreenSupport());
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => Boolean(getFullscreenElement()));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleChange = () => {
      setIsFullscreen(Boolean(getFullscreenElement()));
    };

    const handleError = () => {
      setError('Fullscreen request was blocked by the browser.');
      setIsFullscreen(Boolean(getFullscreenElement()));
    };

    document.addEventListener('fullscreenchange', handleChange);
    document.addEventListener('webkitfullscreenchange', handleChange);
    document.addEventListener('fullscreenerror', handleError);
    document.addEventListener('webkitfullscreenerror', handleError);

    return () => {
      document.removeEventListener('fullscreenchange', handleChange);
      document.removeEventListener('webkitfullscreenchange', handleChange);
      document.removeEventListener('fullscreenerror', handleError);
      document.removeEventListener('webkitfullscreenerror', handleError);
    };
  }, []);

  const enterFullscreen = useCallback(
    async (lockLandscape = false): Promise<boolean> => {
      setError(null);
      const target = (targetRef.current ?? document.documentElement) as FullscreenElement;
      if (!target) return false;

      if (getFullscreenElement()) {
        setIsFullscreen(true);
        if (lockLandscape) void tryLockLandscapeOrientation();
        return true;
      }

      try {
        if (typeof target.requestFullscreen === 'function') {
          await target.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
        } else if (typeof target.webkitRequestFullscreen === 'function') {
          await target.webkitRequestFullscreen();
        } else if (typeof target.mozRequestFullScreen === 'function') {
          await target.mozRequestFullScreen();
        } else if (typeof target.msRequestFullscreen === 'function') {
          await target.msRequestFullscreen();
        } else {
          setError('Fullscreen is not supported in this browser. Add to Home Screen for full viewport.');
          return false;
        }

        setIsFullscreen(true);
        if (lockLandscape) {
          void tryLockLandscapeOrientation();
        }
        return true;
      } catch {
        setError('Fullscreen unavailable or denied. Using maximum viewport.');
        return false;
      }
    },
    [targetRef],
  );

  const exitFullscreen = useCallback(async (): Promise<void> => {
    setError(null);
    if (!getFullscreenElement()) {
      setIsFullscreen(false);
      return;
    }
    const doc = document as FullscreenDocument;
    try {
      if (typeof doc.exitFullscreen === 'function') {
        await doc.exitFullscreen();
      } else if (typeof doc.webkitExitFullscreen === 'function') {
        await doc.webkitExitFullscreen();
      } else if (typeof doc.mozCancelFullScreen === 'function') {
        await doc.mozCancelFullScreen();
      } else if (typeof doc.msExitFullscreen === 'function') {
        await doc.msExitFullscreen();
      }
    } catch {
      // Ignore exit errors
    } finally {
      try {
        screen?.orientation?.unlock?.();
      } catch {
        // Ignore unlock errors
      }
      setIsFullscreen(Boolean(getFullscreenElement()));
    }
  }, []);

  const toggleFullscreen = useCallback(
    async (lockLandscape = false): Promise<void> => {
      if (getFullscreenElement()) {
        await exitFullscreen();
      } else {
        await enterFullscreen(lockLandscape);
      }
    },
    [enterFullscreen, exitFullscreen],
  );

  const clearError = useCallback(() => setError(null), []);

  return {
    isSupported,
    isFullscreen,
    error,
    enterFullscreen,
    exitFullscreen,
    toggleFullscreen,
    clearError,
  };
}
