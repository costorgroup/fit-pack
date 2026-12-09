import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ThemeModeProvider } from '../../../providers/theme-mode';
import { renderWithTheme } from '../../../test/render';
import { Modal } from './index';

describe('Modal', () => {
  it('renders an accessible dialog in a portal and closes on Escape and backdrop click', () => {
    const onClose = vi.fn();
    renderWithTheme(
      <Modal open onClose={onClose} title="Prekinuti?" description="Napredak je sačuvan.">
        <button type="button">Unutra</button>
      </Modal>,
    );
    const dialog = screen.getByRole('dialog', { name: 'Prekinuti?' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-describedby')).toBeTruthy();
    expect(dialog.parentElement?.parentElement).toBe(document.body);
    expect(document.body.style.overflow).toBe('hidden');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    const backdrop = dialog.parentElement!;
    fireEvent.mouseDown(backdrop);
    fireEvent.click(backdrop);
    expect(onClose).toHaveBeenCalledTimes(2);

    // A click that starts inside the dialog never closes it.
    fireEvent.mouseDown(screen.getByRole('button', { name: 'Unutra' }));
    fireEvent.click(backdrop);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('uses alertdialog for confirmations and unmounts after the exit transition', () => {
    vi.useFakeTimers();
    const { rerender } = render(
      <Modal open role="alertdialog" onClose={() => undefined} title="Sigurno?" />,
      { wrapper: ThemeModeProvider },
    );
    expect(screen.getByRole('alertdialog', { name: 'Sigurno?' })).toBeTruthy();
    rerender(<Modal open={false} role="alertdialog" onClose={() => undefined} title="Sigurno?" />);
    // Still mounted while it animates out.
    expect(screen.queryByRole('alertdialog')).not.toBeNull();
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(document.body.style.overflow).toBe('');
    vi.useRealTimers();
  });
});
