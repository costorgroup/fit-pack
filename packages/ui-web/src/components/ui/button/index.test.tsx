import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithTheme } from '../../../test/render';
import { Button } from './index';

describe('Button', () => {
  it('renders a non-submitting button by default and handles clicks', async () => {
    const onClick = vi.fn();
    renderWithTheme(<Button onClick={onClick}>Sačuvaj</Button>);
    const button = screen.getByRole('button', { name: 'Sačuvaj' });
    expect(button).toHaveProperty('type', 'button');
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('is disabled and busy while loading', async () => {
    const onClick = vi.fn();
    renderWithTheme(
      <Button loading loadingLabel="Čuvanje…" onClick={onClick}>
        Sačuvaj
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Čuvanje…' });
    expect(button).toHaveProperty('disabled', true);
    expect(button.getAttribute('aria-busy')).toBe('true');
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });
});
