import { describe, expect, it } from 'vitest';
import { renderEmailLayout } from './layout.js';

describe('renderEmailLayout', () => {
  it('escapes untrusted content', () => {
    const email = renderEmailLayout({
      companyName: 'FitPack',
      accentHex: '#278A58',
      title: 'Zdravo <script>',
      paragraphs: ['"Marko" & <b>prijatelji</b>'],
    });
    expect(email.html).not.toContain('<script>');
    expect(email.html).toContain('&quot;Marko&quot; &amp; &lt;b&gt;');
    expect(email.text).toContain('"Marko" & <b>prijatelji</b>');
  });

  it('rejects non-http action links', () => {
    expect(() =>
      renderEmailLayout({
        companyName: 'FitPack',
        accentHex: '#278A58',
        title: 'Potvrda',
        paragraphs: [],
        action: { label: 'Klik', url: 'javascript:alert(1)' },
      }),
    ).toThrow();
  });

  it('falls back to the default accent when given an invalid color', () => {
    const email = renderEmailLayout({
      companyName: 'FitPack',
      accentHex: 'red;background:url(x)',
      title: 'Test',
      paragraphs: [],
    });
    expect(email.html).not.toContain('url(x)');
  });

  it('gives the button white text on a deep-enough brand fill', () => {
    const render = (accentHex: string) =>
      renderEmailLayout({
        companyName: 'FitPack',
        accentHex,
        title: 'Potvrda',
        paragraphs: [],
        action: { label: 'Potvrdi', url: 'https://app.fitpack.rs/verify' },
      }).html;
    // Deepened lime with white text (same rule as the app theme).
    const lime = render('#8CDF25');
    expect(lime).toMatch(/background:#[0-9A-F]{6};color:#FFFFFF/);
    expect(lime).not.toContain('background:#8CDF25;color');
    expect(render('#1F6F47')).toContain('background:#1F6F47;color:#FFFFFF');
  });
});
