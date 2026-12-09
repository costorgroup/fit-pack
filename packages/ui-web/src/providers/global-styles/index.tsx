'use client';

import { css, Global, useTheme } from '@emotion/react';

/** Minimal modern reset + base typography driven by theme tokens. */
export const GlobalStyles = () => {
  const theme = useTheme();
  return (
    <Global
      styles={css`
        *,
        *::before,
        *::after {
          box-sizing: border-box;
        }
        * {
          margin: 0;
        }
        html {
          -webkit-text-size-adjust: 100%;
          text-size-adjust: 100%;
        }
        body {
          min-height: 100vh;
          background: ${theme.colors.background};
          color: ${theme.colors.text.primary};
          font-family: ${theme.typography.fontFamily};
          font-size: ${theme.typography.sizes.md};
          line-height: ${theme.typography.lineHeights.normal};
          -webkit-font-smoothing: antialiased;
          -moz-osx-font-smoothing: grayscale;
          text-rendering: optimizeLegibility;
          font-optical-sizing: auto;
        }
        h1,
        h2,
        h3,
        h4 {
          font-family: ${theme.typography.fontFamilyDisplay};
          font-weight: ${theme.typography.weights.semibold};
          line-height: ${theme.typography.lineHeights.tight};
          letter-spacing: ${theme.typography.letterSpacing.tight};
          text-wrap: balance;
        }
        h1 {
          font-weight: ${theme.typography.weights.bold};
        }
        p {
          text-wrap: pretty;
        }
        ::selection {
          background: ${theme.colors.accent.soft};
          color: ${theme.colors.accent.onSoft};
        }
        img,
        picture,
        svg,
        video {
          display: block;
          max-width: 100%;
        }
        input,
        button,
        textarea,
        select {
          font: inherit;
          color: inherit;
        }
        a {
          color: ${theme.colors.accent.text};
          text-underline-offset: 0.2em;
          text-decoration-thickness: 1.5px;
        }
        :focus-visible {
          outline: 3px solid ${theme.colors.accent.focusRing};
          outline-offset: 2px;
        }
        @media (prefers-reduced-motion: reduce) {
          *,
          *::before,
          *::after {
            animation-duration: 0.01ms !important;
            transition-duration: 0.01ms !important;
          }
        }
      `}
    />
  );
};
