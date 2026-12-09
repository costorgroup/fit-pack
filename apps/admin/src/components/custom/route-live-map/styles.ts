import styled from '@emotion/styled';

export const SMapFigure = styled.figure`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[2]};

  .leaflet-container {
    height: 340px;
    width: 100%;
    border-radius: ${({ theme }) => theme.radii.lg};
    border: 1px solid ${({ theme }) => theme.colors.border.subtle};
    z-index: 0;
  }
  figcaption {
    color: ${({ theme }) => theme.colors.text.secondary};
    font-size: ${({ theme }) => theme.typography.sizes.xs};
  }

  /* Numbered stop pins and the kitchen square (Leaflet divIcons). */
  .fp-stop,
  .fp-kitchen {
    display: grid;
    place-items: center;
    border: 2px solid #ffffff;
    box-shadow: 0 1px 4px rgb(0 0 0 / 35%);
    color: #ffffff;
    font: 700 13px/1 ${({ theme }) => theme.typography.fontFamilyNumeric};
  }
  .fp-stop {
    border-radius: 50%;
    background: #4d7b14;
  }
  .fp-stop--next {
    background: #c2410c;
    transform: scale(1.15);
  }
  .fp-stop--done {
    background: #6b7280;
  }
  .fp-stop--failed {
    background: #b91c1c;
  }
  .fp-kitchen {
    border-radius: 6px;
    background: #111827;
  }
  /* The driver's own position: a blue dot with a soft pulse. */
  .fp-me span {
    display: block;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: #2563eb;
    border: 3px solid #ffffff;
    box-shadow:
      0 0 0 6px rgb(37 99 235 / 25%),
      0 1px 4px rgb(0 0 0 / 35%);
  }
`;

export const SMapFallback = styled.div`
  display: grid;
  place-items: center;
  height: 340px;
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.colors.surface.secondary};
  color: ${({ theme }) => theme.colors.text.secondary};
`;
