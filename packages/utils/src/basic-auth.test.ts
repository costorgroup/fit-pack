import { describe, expect, it } from 'vitest';
import { basicAuthAllows } from './basic-auth';

/** `Basic` headers for the credentials in the comment (UTF-8, base64). */
const H = {
  right: 'Basic Zml0cGFjazp0YWpuYS1sb3ppbmth', // fitpack:tajna-lozinka
  wrongPassword: 'Basic Zml0cGFjazpwb2dyZXNuYQ==', // fitpack:pogresna
  wrongUser: 'Basic ZHJ1Z2k6dGFqbmEtbG96aW5rYQ==', // drugi:tajna-lozinka
  longer: 'Basic Zml0cGFjazp0YWpuYS1sb3ppbmthWA==', // fitpack:tajna-lozinkaX
  unicode: 'Basic xaFlZjphOmI6xI0=', // šef:a:b:č
  unicodeShort: 'Basic xaFlZjphOmI=', // šef:a:b
};

describe('basicAuthAllows', () => {
  it('lets everything through when no password is configured', () => {
    expect(basicAuthAllows(null, undefined)).toBe(true);
    expect(basicAuthAllows(null, '')).toBe(true);
  });

  it('accepts only the configured user and password', () => {
    const expected = 'fitpack:tajna-lozinka';
    expect(basicAuthAllows(H.right, expected)).toBe(true);
    expect(basicAuthAllows(H.right.replace('Basic', 'basic'), expected)).toBe(true); // scheme is case-insensitive
    expect(basicAuthAllows(H.wrongPassword, expected)).toBe(false);
    expect(basicAuthAllows(H.wrongUser, expected)).toBe(false);
    expect(basicAuthAllows(H.longer, expected)).toBe(false);
    expect(basicAuthAllows(null, expected)).toBe(false);
    expect(basicAuthAllows('Bearer abc', expected)).toBe(false);
    expect(basicAuthAllows('Basic !!!not-base64', expected)).toBe(false);
  });

  it('keeps passwords with colons and non-ASCII characters intact', () => {
    expect(basicAuthAllows(H.unicode, 'šef:a:b:č')).toBe(true);
    expect(basicAuthAllows(H.unicodeShort, 'šef:a:b:č')).toBe(false);
  });

  it('locks the site when the configured value is malformed', () => {
    expect(basicAuthAllows('Basic UkVQTEFDRV9NRQ==', 'REPLACE_ME')).toBe(false);
    expect(basicAuthAllows('Basic Om9ubHlwYXNzd29yZA==', ':onlypassword')).toBe(false);
    expect(basicAuthAllows('Basic b25seXVzZXI6', 'onlyuser:')).toBe(false);
  });
});
