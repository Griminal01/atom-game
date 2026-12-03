let enabled = true;

export function setHaptics(on: boolean): void {
  enabled = on;
}

/** Vibration API (Android browsers). iOS Safari ignores it; Capacitor Haptics comes later. */
export function buzz(pattern: number | number[]): void {
  if (!enabled) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* unsupported */
  }
}

export const haptic = {
  tap: () => buzz(8),
  beat: () => buzz(14),
  buy: () => buzz(6),
  milestone: () => buzz([20, 40, 30]),
  discovery: () => buzz([30, 60, 30, 60, 120]),
  quench: () => buzz([80, 50, 80]),
};
