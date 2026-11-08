/**
 * Bangladesh Debaters Society (BDS) Digital Platform
 * Production-Ready Haptic Feedback System (Browser Vibration API)
 *
 * Implements subtle, natural tactile feedback for mobile browsers with graceful
 * fallback on unsupported platforms (iOS Safari, desktop).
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
function triggerVibration(pattern: number | number[], minInterval = 40): boolean {
  if (!isHapticsSupported()) return false;

  const now = Date.now();
  if (now - lastVibrateTime < minInterval) {
    return false;
  }

  try {
    lastVibrateTime = now;
    return navigator.vibrate(pattern);
  } catch {
    // Graceful silent fallback for any restricted execution context
    return false;
  }
}

export const haptics = {
  /**
   * Light (15–20ms): Normal button taps, tabs, navigation links.
   */
  light: (): boolean => triggerVibration(18, 40),

  /**
   * Medium (30–40ms): Important actions, primary buttons, drawer triggers.
   */
  medium: (): boolean => triggerVibration(35, 60),

  /**
   * Selection (10ms): Dropdowns, toggles, radio inputs, and quick chips.
   */
  selection: (): boolean => triggerVibration(10, 30),

  /**
   * Success ([30, 40, 30]ms): Successful form submissions, copy-to-clipboard, confirmations.
   */
  success: (): boolean => triggerVibration([30, 40, 30], 120),

  /**
   * Error ([50, 60, 50]ms): Validation errors, failed submissions, alert triggers.
   */
  error: (): boolean => triggerVibration([50, 60, 50], 150),

  /**
   * Custom vibration pattern with custom throttle interval.
   */
  vibrate: (pattern: number | number[], minInterval = 40): boolean =>
    triggerVibration(pattern, minInterval),
};

export default haptics;
