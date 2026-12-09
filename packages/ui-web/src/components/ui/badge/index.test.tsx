import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithTheme } from '../../../test/render';
import { Badge } from './index';

describe('Badge', () => {
  it('renders its label as text so meaning never depends on color', () => {
    renderWithTheme(<Badge tone="success">Aktivan</Badge>);
    expect(screen.getByText('Aktivan').tagName).toBe('SPAN');
  });
});
