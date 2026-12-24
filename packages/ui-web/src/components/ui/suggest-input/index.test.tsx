import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithTheme } from '../../../test/render';
import { SuggestInput } from './index';

const texts = { searching: 'Tražimo…', empty: 'Nema', failed: 'Greška' };
const STREETS = ['Kneza Mihaila', 'Kneza Miloša'].map((label) => ({ key: label, label }));
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

describe('SuggestInput', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const setup = (search = vi.fn(async () => STREETS)) => {
    const onSelect = vi.fn();
    renderWithTheme(
      <SuggestInput label="Ulica" search={search} onSelect={onSelect} texts={texts} />,
    );
    const input = screen.getByRole<HTMLInputElement>('combobox', { name: 'Ulica' });
    const type = (value: string) => fireEvent.change(input, { target: { value } });
    return { search, onSelect, input, type };
  };

  it('asks once after the last key and says that it is searching', async () => {
    const { search, type } = setup();
    type('k');
    await wait(500);
    expect(search).not.toHaveBeenCalled();
    type('kn');
    await wait(100);
    type('kne');
    expect(screen.getByRole('status').textContent).toBe('Tražimo…');
    await wait(200);
    expect(search).toHaveBeenCalledTimes(1);
    expect(search).toHaveBeenCalledWith('kne', expect.any(AbortSignal));
    expect(screen.getAllByRole('option')).toHaveLength(2);
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('chooses with the arrow keys and Enter, then closes', async () => {
    const { onSelect, input, type } = setup();
    type('kne');
    await wait(200);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledWith(STREETS[1]);
    expect(input.value).toBe('Kneza Miloša');
    expect(screen.queryAllByRole('option')).toHaveLength(0);
  });

  it('ignores an answer to an older text and shows empty and failed searches', async () => {
    const answers: ((found: typeof STREETS) => void)[] = [];
    const search = vi.fn(() => new Promise<typeof STREETS>((resolve) => answers.push(resolve)));
    const { type } = setup(search);
    type('kne');
    await wait(200);
    type('xyz');
    await wait(200);
    await act(async () => answers[1]!([]));
    await act(async () => answers[0]!(STREETS));
    expect(screen.getByRole('status').textContent).toBe('Nema');
    search.mockRejectedValueOnce(new Error('down'));
    type('xyzw');
    await wait(200);
    expect(screen.getByRole('status').textContent).toBe('Greška');
  });
});
