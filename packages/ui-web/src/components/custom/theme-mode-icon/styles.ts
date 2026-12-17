import styled from '@emotion/styled';
import { THEME_PREFERENCE_ATTRIBUTE } from '@fitpack/theme';

const PREF = THEME_PREFERENCE_ATTRIBUTE;

/**
 * All three icons are rendered; CSS shows the one matching `<html data-theme-preference>`,
 * which the `<head>` script sets before first paint. The icon is right in server HTML and
 * never flips during hydration. (`html`, not `:root`: stylis reads a selector that starts with
 * a colon as a pseudo-class of the component itself.)
 */
export const SIcons = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;

  > svg {
    display: none;
  }
  html:not([${PREF}='light']):not([${PREF}='dark']) & > [data-mode='system'],
  html[${PREF}='light'] & > [data-mode='light'],
  html[${PREF}='dark'] & > [data-mode='dark'] {
    display: block;
  }
`;
