import styled from '@emotion/styled';

export const SPreview = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[4]};
`;

/** The banner panel, in place instead of fixed to the viewport. */
export const SFrame = styled.section`
  display: grid;
  grid-template-columns: 1fr;
  gap: ${({ theme }) => theme.spacing[4]};
  padding: ${({ theme }) => theme.spacing[5]};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.colors.surface.elevated};
  border: 1px solid ${({ theme }) => theme.colors.border.subtle};
  box-shadow: ${({ theme }) => theme.shadows.md};
  pointer-events: none;

  ${({ theme }) => theme.media.md} {
    grid-template-columns: auto 1fr;
  }
`;
