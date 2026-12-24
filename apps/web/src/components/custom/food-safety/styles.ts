import styled from '@emotion/styled';
import { DEEP_GRADIENT } from '@fitpack/theme';

/** The text scrolls past the label, which stays in view on a wide screen. */
export const SGuide = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[8]};
  grid-template-columns: minmax(0, 1fr);
  ${({ theme }) => theme.media.lg} {
    grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
    gap: ${({ theme }) => theme.spacing[12]};
  }
`;

export const SSections = styled.ol`
  padding: 0;
  list-style: none;
`;

/** Icons joined by a line, like stops on the way of a meal. */
export const SSection = styled.li`
  position: relative;
  display: grid;
  grid-template-columns: 56px minmax(0, 1fr);
  gap: ${({ theme }) => theme.spacing[5]};
  padding-bottom: ${({ theme }) => theme.spacing[12]};
  &:not(:last-of-type)::before {
    content: '';
    position: absolute;
    top: 56px;
    bottom: 0;
    left: 27px;
    width: 2px;
    background: ${({ theme }) => theme.colors.border.subtle};
  }
  &:last-of-type {
    padding-bottom: 0;
  }
  h2 {
    margin: 10px 0 ${({ theme }) => theme.spacing[3]};
    font-size: clamp(24px, 3vw, 32px);
    line-height: 1.15;
  }
  p {
    max-width: 52ch;
    color: ${({ theme }) => theme.colors.text.secondary};
    font-size: ${({ theme }) => theme.typography.sizes.lg};
    line-height: 1.6;
  }
  p + p {
    margin-top: ${({ theme }) => theme.spacing[3]};
  }
`;

export const SIcon = styled.span<{ $isActive: boolean }>`
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: ${({ theme, $isActive }) =>
    $isActive ? theme.colors.accent.solid : theme.colors.accent.soft};
  color: ${({ theme, $isActive }) =>
    $isActive ? theme.colors.accent.onSolid : theme.colors.accent.onSoft};
  transition:
    background ${({ theme }) => theme.motion.normal} ease,
    color ${({ theme }) => theme.motion.normal} ease;
`;

export const SStage = styled.div`
  display: grid;
  place-items: center;
  padding: ${({ theme }) => theme.spacing[8]} ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.xl};
  background: ${DEEP_GRADIENT};
  ${({ theme }) => theme.media.lg} {
    position: sticky;
    top: 108px;
    order: 1;
    align-self: start;
    min-height: 520px;
  }
`;

/** White paper in both modes. */
export const SLabel = styled.div`
  display: grid;
  gap: 4px;
  width: min(100%, 360px);
  padding: ${({ theme }) => theme.spacing[5]} ${({ theme }) => theme.spacing[3]};
  border-radius: ${({ theme }) => theme.radii.md};
  background: #ffffff;
  color: #14201c;
  box-shadow: 0 30px 60px -20px rgba(0, 0, 0, 0.5);
  > small,
  > svg {
    margin: 0 12px;
  }
  > small {
    color: #55615c;
  }
  > svg {
    width: calc(100% - 24px);
    height: 44px;
    margin-top: 8px;
  }
  h3 {
    font-size: ${({ theme }) => theme.typography.sizes.xl};
    line-height: 1.2;
  }
`;

export const SLabelRow = styled.div<{ $isActive: boolean }>`
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ $isActive }) => ($isActive ? '#d1f2eb' : 'transparent')};
  transition: background ${({ theme }) => theme.motion.normal} ease;
  span {
    color: ${({ $isActive }) => ($isActive ? '#00483a' : '#55615c')};
  }
`;
