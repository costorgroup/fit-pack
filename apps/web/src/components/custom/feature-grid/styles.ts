import styled from '@emotion/styled';

export const SSection = styled.section`
  max-width: 1200px;
  margin: 0 auto;
  padding: ${({ theme }) => theme.spacing[12]} ${({ theme }) => theme.spacing[4]} 0;
`;

export const STitle = styled.h2`
  font-size: ${({ theme }) => theme.typography.sizes['2xl']};
  ${({ theme }) => theme.media.md} {
    font-size: ${({ theme }) => theme.typography.sizes['3xl']};
  }
  margin-bottom: ${({ theme }) => theme.spacing[2]};
`;

export const SIntro = styled.p`
  max-width: 65ch;
  color: ${({ theme }) => theme.colors.text.secondary};
  margin-bottom: ${({ theme }) => theme.spacing[6]};
`;

export const SGrid = styled.ul`
  display: grid;
  gap: ${({ theme }) => theme.spacing[4]};
  grid-template-columns: 1fr;
  list-style: none;
  padding: 0;

  ${({ theme }) => theme.media.md} {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
`;

const TILE_TONES = ['accent', 'highlight', 'info'] as const;

/** Numbered tile; the tone rotates so a row of cards reads as distinct items. */
export const STile = styled.span<{ $index: number }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  margin-bottom: ${({ theme }) => theme.spacing[5]};
  border-radius: ${({ theme }) => theme.radii.sm};
  font-weight: ${({ theme }) => theme.typography.weights.extrabold};
  font-variant-numeric: tabular-nums;
  ${({ theme, $index }) => {
    const tone = TILE_TONES[$index % TILE_TONES.length] ?? 'accent';
    return tone === 'accent'
      ? `background: ${theme.colors.accent.soft}; color: ${theme.colors.accent.onSoft};`
      : `background: ${theme.colors[tone].soft}; color: ${theme.colors[tone].text};`;
  }}
`;

export const SFeatureTitle = styled.h3`
  font-size: ${({ theme }) => theme.typography.sizes.lg};
  margin-bottom: ${({ theme }) => theme.spacing[2]};
`;

export const SFeatureBody = styled.p`
  color: ${({ theme }) => theme.colors.text.secondary};
`;
