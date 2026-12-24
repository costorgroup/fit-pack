type TWindow = { startMinute: number; endMinute: number; dayOffset: number };

const time = (minute: number) =>
  `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
export const windowTime = (w: TWindow) => `${time(w.startMinute)}–${time(w.endMinute)}`;

/** Delivery windows of the evening before and of the morning of the day. */
export const splitWindows = (windows: readonly TWindow[] | undefined) => ({
  evening: (windows ?? []).filter((w) => w.dayOffset < 0).map(windowTime),
  morning: (windows ?? []).filter((w) => w.dayOffset >= 0).map(windowTime),
});
