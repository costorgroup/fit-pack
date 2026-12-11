import styled from '@emotion/styled';

/** Full-height column: on short pages the footer stays at the bottom of the screen. */
export const SShell = styled.div`
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  min-height: 100dvh;
`;

/** Takes the space the content does not need, pushing the footer down. */
export const SMain = styled.main`
  flex: 1 0 auto;
`;
