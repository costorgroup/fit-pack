import { describe, expect, it } from 'vitest';
import { deviceLabel } from './device-label.js';

const CHROME_WIN =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const SAFARI_IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const EDGE_MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 Edg/131.0';
const FIREFOX_ANDROID = 'Mozilla/5.0 (Android 15; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0';

describe('deviceLabel (ADR 033)', () => {
  it('names browser and system in Serbian', () => {
    expect(deviceLabel('WEB', CHROME_WIN)).toBe('Chrome na Windows-u');
    expect(deviceLabel('WEB', SAFARI_IPHONE)).toBe('Safari na iPhone-u');
    expect(deviceLabel('ADMIN', EDGE_MAC)).toBe('Edge na Mac-u');
    expect(deviceLabel('WEB', FIREFOX_ANDROID)).toBe('Firefox na Android-u');
  });

  it('names the phone app and unknown clients', () => {
    expect(deviceLabel('MOBILE', 'okhttp/4.12.0')).toBe('Mobilna aplikacija (Android)');
    expect(deviceLabel('MOBILE', 'FitPack/1 CFNetwork/1568 Darwin/24.1.0')).toBe(
      'Mobilna aplikacija (iPhone)',
    );
    expect(deviceLabel('MOBILE', undefined)).toBe('Mobilna aplikacija');
    expect(deviceLabel('OTHER', 'curl/8.7.1')).toBe('Nepoznat uređaj');
  });
});
