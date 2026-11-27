/**
 * Bangladesh Debaters Society (BDS) Digital Platform
 * Silent Haptic Feedback System (Browser Vibration API Only - Zero Sound)
 *
 * Implements subtle, silent physical tactile feedback on supported devices.
 * Completely silent with zero audio generation.
 */

let lastVibrateTime = 0;

/**
 * Checks if the browser and current environment safely support the Vibration API.
 */
export function isHapticsSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof navigator !== "undefined" &&
    typeof navigator.vibrate === "function" &&
    typeof document !== "undefined" &&
    document.visibilityState === "visible"
  );
}

/**
 * Executes a vibration pattern safely with anti-spam interval protection.
 */
function triggerVibration(pattern: number | number[], minInterval = 30): boolean {
  if (!isHapticsSupported()) return false;

  const now = Date.now();
  if (now - lastVibrateTime < minInterval) {
    return false;
  }

  try {
    lastVibrateTime = now;
    return navigator.vibrate(pattern);
  } catch {
    // Graceful silent fallback
    return false;
  }
}

export const haptics = {
  /**
   * Light (14ms): Subtle physical tap vibration (Silent).
   */
  light: (): boolean => triggerVibration(14, 30),

  /**
   * Medium (26ms): Action vibration (Silent).
   */
  medium: (): boolean => triggerVibration(26, 45),

  /**
   * Selection (8ms): Quick chip / toggle vibration (Silent).
   */
  selection: (): boolean => triggerVibration(8, 25),

  /**
   * Squeeze (10ms): Gentle tactile tap vibration (Silent).
   */
  squeeze: (): boolean => triggerVibration(10, 45),

  /**
   * Clock Dial Tick (8ms): Ratchet detent vibration on pull (Silent).
   */
  clockTick: (step?: number): boolean => triggerVibration(8, 20),

  /**
   * Ratchet Lock (Double pulse): Threshold lock vibration (Silent).
   */
  ratchetLock: (): boolean => triggerVibration([10, 20, 14], 50),

  /**
   * Success ([20, 30, 20]ms): Success confirmation vibration (Silent).
   */
  success: (): boolean => triggerVibration([20, 30, 20], 90),

  /**
   * Error ([40, 50, 40]ms): Alert vibration (Silent).
   */
  error: (): boolean => triggerVibration([40, 50, 40], 120),

  /**
   * Custom silent vibration pattern.
   */
  vibrate: (pattern: number | number[], minInterval = 30): boolean =>
    triggerVibration(pattern, minInterval),
};

export default haptics;
