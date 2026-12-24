import styled from '@emotion/styled';
import { DEEP_GRADIENT } from '@fitpack/theme';

/** Closing call to action, on the same dark green as the section with the mobile app. */
export const SCta = styled.section`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: ${({ theme }) => theme.spacing[6]};
  padding: ${({ theme }) => theme.spacing[6]};
  border-radius: ${({ theme }) => theme.radii.xl};
  background: ${DEEP_GRADIENT};
  color: #ffffff;
  a,
  a:hover {
    background: #ffffff;
    color: #0b1f1a;
  }
  h2 {
    font-size: ${({ theme }) => theme.typography.sizes['2xl']};
    margin-bottom: ${({ theme }) => theme.spacing[2]};
  }
  p {
    max-width: 56ch;
    color: rgba(255, 255, 255, 0.86);
  }
  ${({ theme }) => theme.media.md} {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    padding: ${({ theme }) => theme.spacing[10]};
    a {
      flex-shrink: 0;
    }
  }
`;
