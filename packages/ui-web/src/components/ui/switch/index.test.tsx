import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithTheme } from '../../../test/render';
import { Switch } from './index';

describe('Switch', () => {
  it('exposes role="switch" with its label and description', () => {
    renderWithTheme(<Switch label="Obaveštenja o dostavi" description="Push i e-pošta" />);
    const toggle = screen.getByRole('switch', {
      name: 'Obaveštenja o dostavi',
    }) as HTMLInputElement;
    expect(toggle.getAttribute('aria-describedby')).toBeTruthy();
    fireEvent.click(toggle);
    expect(toggle.checked).toBe(true);
  });
});
