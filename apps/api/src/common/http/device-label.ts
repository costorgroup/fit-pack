/**
 * A short, human name for the device behind a sign-in (ADR 033): "Chrome na Windows-u",
 * "Safari na iPhone-u", "Mobilna aplikacija (Android)". Shown in device lists and compared to
 * decide whether a sign-in comes from a device the account has not used before.
 */
const BROWSERS: [RegExp, string][] = [
  [/Edg(e|A|iOS)?\//, 'Edge'],
  [/OPR\/|Opera/, 'Opera'],
  [/SamsungBrowser\//, 'Samsung Internet'],
  [/Firefox\/|FxiOS\//, 'Firefox'],
  [/Chrome\/|CriOS\//, 'Chrome'],
  [/Safari\//, 'Safari'],
];

const SYSTEMS: [RegExp, string][] = [
  [/iPhone/, 'iPhone-u'],
  [/iPad/, 'iPad-u'],
  [/Android/, 'Android-u'],
  [/Windows/, 'Windows-u'],
  [/Mac OS X|Macintosh/, 'Mac-u'],
  [/CrOS/, 'Chromebook-u'],
  [/Linux/, 'Linux-u'],
];

export const deviceLabel = (clientType: string, userAgent: string | null | undefined): string => {
  const ua = userAgent ?? '';
  if (clientType === 'MOBILE') {
    const os = /Android|okhttp/i.test(ua)
      ? 'Android'
      : /iPhone|iPad|iOS|CFNetwork|Darwin/i.test(ua)
        ? 'iPhone'
        : null;
    return os ? `Mobilna aplikacija (${os})` : 'Mobilna aplikacija';
  }
  const browser = BROWSERS.find(([re]) => re.test(ua))?.[1];
  const system = SYSTEMS.find(([re]) => re.test(ua))?.[1];
  if (browser && system) return `${browser} na ${system}`;
  if (browser) return browser;
  if (system) return `Pregledač na ${system}`;
  return 'Nepoznat uređaj';
};
