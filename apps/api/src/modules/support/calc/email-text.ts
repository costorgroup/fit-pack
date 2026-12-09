/**
 * Text helpers for e-mail into the support inbox (ADR 032): keep only what the customer wrote
 * now (mail clients quote the whole conversation below or above a reply), find the thread
 * reference we put in subjects, and tidy subjects for display.
 */

/** "On Mon, 1 Dec 2026 at 10:00, FitPack <…> wrote:" in the languages our customers use. */
const QUOTE_HEADERS = [
  /^\s*On .+wrote:\s*$/i,
  /^\s*.{0,80}(je napisao|je napisala|je napisao\/la|napisao je|napisala je|написао је|написала је)\s*:?\s*$/i,
  /^\s*(Dana|Dne)\s.+(napisao|napisala|napisao\/la|написао|написала).*$/i,
  /^\s*Am .+ schrieb .+:\s*$/i,
  /^-{2,}\s*(Original Message|Originalna poruka|Prosleđena poruka|Forwarded message)\s*-{2,}\s*$/i,
  /^\s*_{10,}\s*$/,
  /^\s*From:\s.+$/i,
  /^\s*(Od|Šalje|Pošiljalac):\s.+$/i,
];

/** The part of a reply above the quoted conversation; the whole text if nothing is quoted. */
export const stripQuoted = (text: string): string => {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  let end = lines.length;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]!;
    if (QUOTE_HEADERS.some((re) => re.test(line))) {
      end = i;
      break;
    }
    // A block of "> …" lines after some text is the quote of the previous message.
    if (/^\s*>/.test(line) && lines.slice(0, i).some((l) => l.trim() !== '')) {
      end = i;
      break;
    }
  }
  const kept = lines.slice(0, end);
  // Signature separator "-- " (RFC 3676) ends the message too.
  const sig = kept.findIndex((l) => l === '-- ');
  const body = (sig >= 0 ? kept.slice(0, sig) : kept).join('\n').trim();
  return body || text.trim();
};

/** "[#S-1042]" in a subject → 1042. */
export const threadNumberFrom = (subject: string): number | null => {
  const m = /\[#S-(\d{1,9})\]/i.exec(subject);
  return m ? Number(m[1]) : null;
};

/** Subject without reply prefixes and our reference, for a new thread. */
export const cleanSubject = (subject: string): string => {
  let s = subject.replace(/\[#S-\d{1,9}\]/gi, ' ');
  for (let i = 0; i < 5; i += 1) {
    const next = s.replace(/^\s*(re|odg|odgovor|fw|fwd|prosl|aw|sv)\s*(\[\d+\])?\s*:\s*/i, '');
    if (next === s) break;
    s = next;
  }
  const tidy = s.replace(/\s+/g, ' ').trim();
  return (tidy || '(bez naslova)').slice(0, 200);
};

/** Subject of our answer: "Re: <subject> [#S-1042]". */
export const replySubject = (subject: string, number: number) =>
  `Re: ${cleanSubject(subject)} [#S-${number}]`.slice(0, 200);
