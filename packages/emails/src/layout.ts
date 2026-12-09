import { whiteTextButton } from './contrast.js';
import { escapeHtml } from './escape.js';

export type TEmailParagraph = string;

export type TEmailLayoutInput = {
  companyName: string;
  accentHex: string;
  title: string;
  /** Plain-text paragraphs; escaped automatically. */
  paragraphs: TEmailParagraph[];
  action?: { label: string; url: string };
  footer?: string;
};

export type TRenderedEmail = { subject: string; html: string; text: string };

const SAFE_URL = /^https?:\/\//i;
const SAFE_HEX = /^#[0-9a-f]{6}$/i;

/** Minimal, table-based, inline-styled transactional email layout with a text alternative. */
export const renderEmailLayout = (input: TEmailLayoutInput): TRenderedEmail => {
  if (input.action && !SAFE_URL.test(input.action.url)) {
    throw new Error('Email action URL must be absolute http(s).');
  }
  const accent = SAFE_HEX.test(input.accentHex) ? input.accentHex : '#8CDF25';
  const button = whiteTextButton(accent);
  const paragraphs = input.paragraphs
    .map((p) => `<p style="margin:0 0 16px;line-height:1.5">${escapeHtml(p)}</p>`)
    .join('');
  const action = input.action
    ? `<p style="margin:24px 0"><a href="${escapeHtml(input.action.url)}" style="background:${button.background};color:${button.color};padding:14px 28px;border-radius:999px;text-decoration:none;font-weight:700;display:inline-block">${escapeHtml(input.action.label)}</a></p>`
    : '';
  const footer = input.footer
    ? `<p style="margin:24px 0 0;color:#62645A;font-size:12px">${escapeHtml(input.footer)}</p>`
    : '';

  const html = `<!doctype html><html lang="sr-Latn"><head><meta charset="utf-8"><title>${escapeHtml(input.title)}</title></head><body style="margin:0;background:#F7F6F1;font-family:'DM Sans','Segoe UI',Arial,Helvetica,sans-serif;color:#25271E"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px"><table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border-radius:24px;padding:32px"><tr><td><p style="margin:0 0 24px;font-weight:700;color:#25271E"><span style="display:inline-block;width:12px;height:12px;margin-right:8px;border-radius:4px;background:${accent}"></span>${escapeHtml(input.companyName)}</p><h1 style="margin:0 0 16px;font-size:24px;letter-spacing:-0.02em">${escapeHtml(input.title)}</h1>${paragraphs}${action}${footer}</td></tr></table></td></tr></table></body></html>`;

  const text = [
    input.title,
    '',
    ...input.paragraphs,
    ...(input.action ? ['', `${input.action.label}: ${input.action.url}`] : []),
    ...(input.footer ? ['', input.footer] : []),
    '',
    input.companyName,
  ].join('\n');

  return { subject: input.title, html, text };
};
