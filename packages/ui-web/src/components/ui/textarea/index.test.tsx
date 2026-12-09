import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithTheme } from '../../../test/render';
import { Textarea } from './index';

describe('Textarea', () => {
  it('counts characters against maxLength', () => {
    renderWithTheme(<Textarea label="Napomena za dostavu" maxLength={200} />);
    expect(screen.getByText('0/200')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Napomena za dostavu'), { target: { value: 'Ulaz 2' } });
    expect(screen.getByText('6/200')).toBeTruthy();
  });
});
