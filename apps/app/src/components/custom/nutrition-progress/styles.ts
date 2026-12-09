import styled from '@emotion/styled';

export const SPage = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[6]};
`;

export const SHeader = styled.header`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[3]};

  h1 {
    font-size: ${({ theme }) => theme.typography.sizes['3xl']};
  }
  p {
    color: ${({ theme }) => theme.colors.text.secondary};
  }
`;

export const SGrid = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[6]};

  ${({ theme }) => theme.media.lg} {
    grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
    align-items: start;
  }
`;

export const SCardTitle = styled.h2`
  font-size: ${({ theme }) => theme.typography.sizes.xl};
  margin-bottom: ${({ theme }) => theme.spacing[1]};
`;

export const SMuted = styled.p`
  color: ${({ theme }) => theme.colors.text.secondary};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
`;

export const SStats = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing[6]};
  margin: ${({ theme }) => theme.spacing[4]} 0;

  div {
    display: flex;
    flex-direction: column;
  }
  span {
    color: ${({ theme }) => theme.colors.text.muted};
    font-size: ${({ theme }) => theme.typography.sizes.xs};
  }
  strong {
    font-family: ${({ theme }) => theme.typography.fontFamilyNumeric};
    font-size: ${({ theme }) => theme.typography.sizes['2xl']};
    font-weight: ${({ theme }) => theme.typography.weights.medium};
  }
`;

export const SChart = styled.svg`
  width: 100%;
  height: auto;
  overflow: visible;

  .grid {
    stroke: ${({ theme }) => theme.colors.border.subtle};
    stroke-width: 1;
  }
  .axis {
    fill: ${({ theme }) => theme.colors.text.muted};
    font-size: 11px;
  }
  .line {
    fill: none;
    stroke: ${({ theme }) => theme.colors.accent.strong};
    stroke-width: 2;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  .area {
    fill: ${({ theme }) => theme.colors.accent.brand};
    opacity: 0.12;
  }
  circle {
    fill: ${({ theme }) => theme.colors.surface.primary};
    stroke: ${({ theme }) => theme.colors.accent.strong};
    stroke-width: 2;
  }
  circle:hover {
    fill: ${({ theme }) => theme.colors.accent.strong};
  }
`;

export const SAddRow = styled.form`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: ${({ theme }) => theme.spacing[3]};
  margin-top: ${({ theme }) => theme.spacing[4]};

  > div {
    flex: 1 1 140px;
  }
`;

export const SFacts = styled.dl`
  display: grid;
  grid-template-columns: auto 1fr;
  gap: ${({ theme }) => theme.spacing[2]} ${({ theme }) => theme.spacing[4]};
  margin: ${({ theme }) => theme.spacing[4]} 0;

  dt {
    color: ${({ theme }) => theme.colors.text.muted};
  }
  dd {
    font-weight: ${({ theme }) => theme.typography.weights.semibold};
    margin: 0;
  }
`;

export const SActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing[2]};
`;

export const SFormGrid = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[3]};
  grid-template-columns: repeat(auto-fill, minmax(min(200px, 100%), 1fr));
`;

export const SEmpty = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[10]} ${({ theme }) => theme.spacing[4]};
  text-align: center;
`;
