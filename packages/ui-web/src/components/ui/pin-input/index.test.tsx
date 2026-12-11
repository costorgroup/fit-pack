import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithTheme } from '../../../test/render';
import { PinInput } from './index';

const Harness = ({ onComplete }: { onComplete?: (value: string) => void }) => {
  const [value, setValue] = useState('');
  return (
    <>
      <PinInput label="Kod" value={value} onChange={setValue} onComplete={onComplete} />
      <output data-testid="value">{value}</output>
      <button type="button" onClick={() => setValue('')}>
        Obriši
      </button>
    </>
  );
};

const boxes = () => screen.getAllByRole('textbox');
const value = () => screen.getByTestId('value').textContent;

describe('PinInput', () => {
  it('shows six labelled boxes in two groups of three', () => {
    renderWithTheme(<Harness />);
    expect(screen.getByRole('group', { name: 'Kod' })).toBeTruthy();
    expect(boxes()).toHaveLength(6);
    expect(boxes()[1]!.getAttribute('aria-label')).toBe('Kod: cifra 2 od 6');
    expect(boxes()[0]!.getAttribute('autocomplete')).toBe('one-time-code');
  });

  it('moves to the next box while typing and reports the complete code once', async () => {
    const onComplete = vi.fn();
    renderWithTheme(<Harness onComplete={onComplete} />);
    await userEvent.click(boxes()[0]!);
    await userEvent.keyboard('12a3456');
    expect(value()).toBe('123456');
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith('123456');
    expect(document.activeElement).toBe(boxes()[5]);
  });

  it('fills every box from a pasted code, ignoring spaces and dashes', async () => {
    const onComplete = vi.fn();
    renderWithTheme(<Harness onComplete={onComplete} />);
    await userEvent.click(boxes()[3]!);
    await userEvent.paste('123-456');
    expect(value()).toBe('123456');
    expect(onComplete).toHaveBeenCalledWith('123456');
  });

  it('pastes a partial code from the focused box', async () => {
    renderWithTheme(<Harness />);
    await userEvent.click(boxes()[0]!);
    await userEvent.keyboard('9');
    await userEvent.paste('87');
    expect(value()).toBe('987');
    expect(document.activeElement).toBe(boxes()[3]);
  });

  it('Backspace clears the box, then steps back and clears the previous one', async () => {
    renderWithTheme(<Harness />);
    await userEvent.click(boxes()[0]!);
    await userEvent.keyboard('123');
    expect(document.activeElement).toBe(boxes()[3]);
    await userEvent.keyboard('{Backspace}');
    expect(value()).toBe('12');
    expect(document.activeElement).toBe(boxes()[2]);
    await userEvent.keyboard('{Backspace}{Backspace}');
    expect(value()).toBe('');
    expect(document.activeElement).toBe(boxes()[0]);
  });

  it('moves with the arrow keys and overwrites a digit in place', async () => {
    renderWithTheme(<Harness />);
    await userEvent.click(boxes()[0]!);
    await userEvent.keyboard('123{ArrowLeft}{ArrowLeft}7');
    expect(value()).toBe('173');
  });

  it('empties the boxes when the parent clears the code (e.g. after a wrong attempt)', async () => {
    renderWithTheme(<Harness />);
    await userEvent.click(boxes()[0]!);
    await userEvent.paste('123456');
    await userEvent.click(screen.getByRole('button', { name: 'Obriši' }));
    expect(value()).toBe('');
    expect(boxes().map((b) => (b as HTMLInputElement).value)).toEqual(['', '', '', '', '', '']);
  });
});
