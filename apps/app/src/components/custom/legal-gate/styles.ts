import styled from '@emotion/styled';

export const SNotice = styled.aside`
  position: fixed;
  z-index: ${({ theme }) => theme.zIndex.overlay};
  right: ${({ theme }) => theme.spacing[4]};
  bottom: calc(${({ theme }) => theme.spacing[4]} + env(safe-area-inset-bottom, 0px) + 72px);
  left: ${({ theme }) => theme.spacing[4]};
  max-width: 420px;
  margin-left: auto;

  ${({ theme }) => theme.media.lg} {
    bottom: ${({ theme }) => theme.spacing[6]};
  }
`;
