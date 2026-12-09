import styled from '@emotion/styled';
import Link from 'next/link';

export const SPage = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[6]};
  max-width: 720px;
`;

export const SHeader = styled.header`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[4]};

  h1 {
    font-size: ${({ theme }) => theme.typography.sizes['2xl']};
  }
  p {
    color: ${({ theme }) => theme.colors.text.secondary};
  }
`;

export const SStats = styled.div`
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  border-radius: ${({ theme }) => theme.radii.lg};
  border: 1px solid ${({ theme }) => theme.colors.border.subtle};
  background: ${({ theme }) => theme.colors.surface.primary};
  overflow: hidden;
`;

export const SStat = styled(Link)`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: ${({ theme }) => theme.spacing[3]};
  color: inherit;
  text-decoration: none;

  strong {
    font-family: ${({ theme }) => theme.typography.fontFamilyNumeric};
    font-size: ${({ theme }) => theme.typography.sizes.lg};
  }
  span {
    font-size: ${({ theme }) => theme.typography.sizes.xs};
    color: ${({ theme }) => theme.colors.text.secondary};
  }
  &:hover {
    background: ${({ theme }) => theme.colors.surface.secondary};
  }
  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: -2px;
  }
`;

export const SSearch = styled.label`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  min-height: 48px;
  padding: 0 ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.lg};
  border: 1px solid ${({ theme }) => theme.colors.border.subtle};
  background: ${({ theme }) => theme.colors.surface.secondary};
  color: ${({ theme }) => theme.colors.text.muted};

  input {
    flex: 1;
    border: 0;
    background: transparent;
    font: inherit;
    color: ${({ theme }) => theme.colors.text.primary};
    padding: ${({ theme }) => theme.spacing[3]} 0;
    outline: none;
  }
  &:focus-within {
    outline: 2px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: 2px;
  }
`;

export const SGroup = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[2]};

  h2 {
    margin-left: ${({ theme }) => theme.spacing[1]};
    font-size: ${({ theme }) => theme.typography.sizes.xs};
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: ${({ theme }) => theme.colors.text.secondary};
  }
`;

export const SList = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  border-radius: ${({ theme }) => theme.radii.lg};
  border: 1px solid ${({ theme }) => theme.colors.border.subtle};
  background: ${({ theme }) => theme.colors.surface.primary};
  overflow: hidden;

  li + li {
    border-top: 1px solid ${({ theme }) => theme.colors.border.subtle};
  }
`;

const row = `
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 56px;
  text-align: left;
  text-decoration: none;
  border: 0;
  background: transparent;
  font: inherit;
  cursor: pointer;
`;

export const SRowLink = styled(Link)`
  ${row}
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[2]} ${({ theme }) => theme.spacing[4]};
  color: ${({ theme }) => theme.colors.text.primary};
  &:hover {
    background: ${({ theme }) => theme.colors.surface.secondary};
  }
  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: -2px;
  }
`;

export const SRowButton = styled.button`
  ${row}
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[2]} ${({ theme }) => theme.spacing[4]};
  color: ${({ theme }) => theme.colors.danger.text};
  &:hover {
    background: ${({ theme }) => theme.colors.surface.secondary};
  }
  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: -2px;
  }
`;

export const STile = styled.span<{ $danger?: boolean }>`
  display: inline-grid;
  place-items: center;
  flex: none;
  width: 34px;
  height: 34px;
  border-radius: ${({ theme }) => theme.radii.md};
  background: ${({ theme, $danger }) =>
    $danger ? theme.colors.danger.soft : theme.colors.surface.secondary};
  color: ${({ theme, $danger }) =>
    $danger ? theme.colors.danger.text : theme.colors.text.secondary};
`;

export const SRowText = styled.span`
  flex: 1;
  display: flex;
  flex-direction: column;
  font-weight: ${({ theme }) => theme.typography.weights.medium};

  small {
    font-weight: ${({ theme }) => theme.typography.weights.regular};
    color: ${({ theme }) => theme.colors.text.secondary};
  }
`;

export const SChevron = styled.span`
  color: ${({ theme }) => theme.colors.text.muted};
  display: inline-flex;
`;

export const SEmpty = styled.p`
  color: ${({ theme }) => theme.colors.text.muted};
`;
