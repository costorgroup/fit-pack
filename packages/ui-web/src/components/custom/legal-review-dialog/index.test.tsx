import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithTheme } from '../../../test/render';
import { LegalReviewDialog } from './index';
import type { TLegalReviewItem } from './types';

const doc = (id: string, type: string, title: string) => ({
  id,
  type,
  title,
  versionLabel: '2027-02',
  effectiveAt: '2027-02-01T10:00:00Z',
  changeSummary: 'Novi rok za otkazivanje.',
  content: '## Član 1\n\nTekst dokumenta.',
  pendingLegalReview: false,
});

const items: TLegalReviewItem[] = [
  { action: 'ACCEPTED', document: doc('t2', 'TERMS_AND_CONDITIONS', 'Uslovi korišćenja') },
  { action: 'ACKNOWLEDGED', document: doc('p2', 'PRIVACY_POLICY', 'Politika privatnosti') },
];

const setup = (onConfirm = vi.fn(async () => undefined)) => {
  const onSignOut = vi.fn();
  renderWithTheme(
    <LegalReviewDialog
      open
      items={items}
      onConfirm={onConfirm}
      onSignOut={onSignOut}
      documentHref={(i) => `/legal/${i.document.id}`}
      supportHref="/support"
    />,
  );
  return { onConfirm, onSignOut };
};

describe('LegalReviewDialog', () => {
  it('cannot be dismissed but always offers sign-out and support', () => {
    const { onSignOut } = setup();
    const dialog = screen.getByRole('alertdialog');
    expect(screen.queryByRole('button', { name: 'Zatvori' })).toBeNull();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByRole('alertdialog')).toBe(dialog);
    expect(screen.getByRole('link', { name: 'Podrška i prava na privatnost' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ne prihvatam — odjavi me' }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  it('uses separate confirmations for accepting terms and acknowledging the privacy policy', async () => {
    const { onConfirm } = setup();
    const confirm = screen.getByRole('button', { name: 'Potvrdi i nastavi' }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    await userEvent.click(screen.getByLabelText('Prihvatam uslove korišćenja (verzija 2027-02)'));
    expect(confirm.disabled).toBe(true);
    await userEvent.click(
      screen.getByLabelText('Upoznat/a sam sa politikom privatnosti (verzija 2027-02)'),
    );
    expect(confirm.disabled).toBe(false);
    await userEvent.click(confirm);
    expect(onConfirm).toHaveBeenCalledWith([
      { documentVersionId: 't2', action: 'ACCEPTED' },
      { documentVersionId: 'p2', action: 'ACKNOWLEDGED' },
    ]);
  });

  it('shows the change summary and the full text on request', async () => {
    setup();
    expect(screen.getAllByText('Novi rok za otkazivanje.')).toHaveLength(2);
    await userEvent.click(screen.getAllByRole('button', { name: 'Pročitaj ceo dokument' })[0]!);
    expect(screen.getByRole('heading', { name: 'Član 1' })).toBeTruthy();
  });

  it('keeps the dialog and reports a failed save', async () => {
    setup(vi.fn(async () => Promise.reject(new Error('offline'))));
    await userEvent.click(screen.getByLabelText(/Prihvatam uslove/));
    await userEvent.click(screen.getByLabelText(/Upoznat\/a sam/));
    await userEvent.click(screen.getByRole('button', { name: 'Potvrdi i nastavi' }));
    await waitFor(() =>
      expect(screen.getByText('Potvrda nije sačuvana. Pokušajte ponovo.')).toBeTruthy(),
    );
    expect(screen.getByRole('alertdialog')).toBeTruthy();
  });
});
