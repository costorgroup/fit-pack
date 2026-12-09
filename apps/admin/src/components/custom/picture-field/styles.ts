import styled from '@emotion/styled';

export const SPictureBox = styled.div`
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: ${({ theme }) => theme.colors.surface.secondary};
`;

export const SLibrary = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
  grid-template-columns: repeat(auto-fill, minmax(64px, 1fr));
  padding: ${({ theme }) => theme.spacing[1]};

  button {
    display: grid;
    place-items: center;
    aspect-ratio: 1;
    border: 2px solid transparent;
    border-radius: ${({ theme }) => theme.radii.sm};
    background: ${({ theme }) => theme.colors.surface.secondary};
    cursor: pointer;
  }
  button[aria-pressed='true'] {
    border-color: ${({ theme }) => theme.colors.accent.strong};
    background: ${({ theme }) => theme.colors.accent.soft};
  }
  button:focus-visible {
    outline: 3px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: 2px;
  }
`;

export const SUpload = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[3]};
`;

export const SFileLabel = styled.label`
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 0 ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme }) => theme.colors.surface.secondary};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
  cursor: pointer;

  input {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
  }
  &:focus-within {
    outline: 3px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: 2px;
  }
`;

export const SHelp = styled.p`
  color: ${({ theme }) => theme.colors.text.secondary};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
`;

export const SLook = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[5]};

  ${({ theme }) => theme.media.md} {
    grid-template-columns: 180px minmax(0, 1fr);
    align-items: start;
  }
`;

export const SLookControls = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[3]};
  min-width: 0;
`;

export const SPreview = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[2]};

  /* Stays in view while the picture library scrolls with the dialog. */
  ${({ theme }) => theme.media.md} {
    position: sticky;
    top: 0;
  }

  > span {
    color: ${({ theme }) => theme.colors.text.muted};
    font-size: ${({ theme }) => theme.typography.sizes.xs};
    font-weight: ${({ theme }) => theme.typography.weights.bold};
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }
`;

export const SPreviewTile = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: ${({ theme }) => theme.spacing[2]};
  min-height: 140px;
  padding: ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.md};
  border: 2px solid ${({ theme }) => theme.colors.border.subtle};
  background: ${({ theme }) => theme.colors.surface.primary};
  text-align: center;

  strong {
    font-size: ${({ theme }) => theme.typography.sizes.sm};
  }
`;
