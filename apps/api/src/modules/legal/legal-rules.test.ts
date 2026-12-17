import { describe, expect, it } from 'vitest';
import {
  hashLegalContent,
  legalContentProblems,
  outstandingRequirements,
  type TRequirement,
} from './legal-rules.js';

const terms: TRequirement = {
  type: 'TERMS_AND_CONDITIONS',
  action: 'ACCEPTED',
  versionId: 't2',
  acceptableIds: ['t2'],
};
const privacy: TRequirement = {
  type: 'PRIVACY_POLICY',
  action: 'ACKNOWLEDGED',
  versionId: 'p2',
  // A non-material correction: acknowledging p1 still counts.
  acceptableIds: ['p1', 'p2'],
};

describe('outstandingRequirements', () => {
  it('asks only for what is missing', () => {
    expect(
      outstandingRequirements(
        [terms, privacy],
        [{ documentVersionId: 'p1', action: 'ACKNOWLEDGED' }],
      ),
    ).toEqual([terms]);
  });

  it('does not count an acknowledgment as an acceptance', () => {
    expect(
      outstandingRequirements([terms], [{ documentVersionId: 't2', action: 'ACKNOWLEDGED' }]),
    ).toEqual([terms]);
  });

  it('requires the exact version after a material update', () => {
    expect(
      outstandingRequirements([terms], [{ documentVersionId: 't1', action: 'ACCEPTED' }]),
    ).toEqual([terms]);
  });
});

describe('legalContentProblems', () => {
  it('accepts the safe Markdown subset', () => {
    expect(
      legalContentProblems(
        '## Naslov\n\nTekst sa [vezom](https://fitpack.rs) i [mejlom](mailto:a@b.rs).',
      ),
    ).toEqual([]);
  });

  it('refuses raw HTML and unsafe links', () => {
    expect(legalContentProblems('<script>alert(1)</script>')).toHaveLength(1);
    expect(legalContentProblems('[x](javascript:alert(1))')).toHaveLength(1);
    expect(legalContentProblems('[x](http://example.com)')).toHaveLength(1);
    expect(legalContentProblems('[x](//evil.example)')).toHaveLength(1);
  });
});

describe('hashLegalContent', () => {
  it('changes with the text', () => {
    expect(hashLegalContent('A', 'b')).toMatch(/^[0-9a-f]{64}$/);
    expect(hashLegalContent('A', 'b')).not.toBe(hashLegalContent('A', 'c'));
  });
});
