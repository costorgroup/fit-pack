import styled from '@emotion/styled';

export const SPage = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[10]};
  grid-template-columns: minmax(0, 1fr);
  ${({ theme }) => theme.media.lg} {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr);
    gap: 96px;
  }
`;

export const SIntro = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: ${({ theme }) => theme.spacing[6]};
  h1 {
    font-size: clamp(40px, 8vw, 64px);
    line-height: 1.05;
    letter-spacing: -0.03em;
  }
  > p {
    max-width: 44ch;
    color: ${({ theme }) => theme.colors.text.secondary};
    font-size: ${({ theme }) => theme.typography.sizes.lg};
  }
  > a {
    color: ${({ theme }) => theme.colors.accent.text};
    font-weight: ${({ theme }) => theme.typography.weights.semibold};
  }
`;

export const SForm = styled.form`
  position: relative;
  display: grid;
  gap: ${({ theme }) => theme.spacing[5]};
  > p {
    color: ${({ theme }) => theme.colors.text.secondary};
    font-size: ${({ theme }) => theme.typography.sizes.sm};
  }
  > p a {
    color: ${({ theme }) => theme.colors.accent.text};
  }
`;

export const STrap = styled.div`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
`;

export const SSent = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  align-self: start;
  gap: ${({ theme }) => theme.spacing[4]};
  padding: ${({ theme }) => theme.spacing[8]};
  border-radius: ${({ theme }) => theme.radii.xl};
  background: ${({ theme }) => theme.colors.accent.soft};
  color: ${({ theme }) => theme.colors.accent.onSoft};
  h2 {
    font-size: ${({ theme }) => theme.typography.sizes['3xl']};
  }
`;
