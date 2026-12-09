import styled from '@emotion/styled';

export type TSlotTone = 'warning' | 'success' | 'danger' | 'info' | 'highlight';

/** Recipe list on the left, the rotation on the right (stacked on narrow screens). */
export const SLayout = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[5]};
  grid-template-columns: minmax(0, 1fr);
  align-items: start;

  ${({ theme }) => theme.media.lg} {
    grid-template-columns: 300px minmax(0, 1fr);
  }
`;

export const SPanel = styled.aside`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.colors.surface.primary};
  border: 1px solid ${({ theme }) => theme.colors.border.subtle};

  ${({ theme }) => theme.media.lg} {
    position: sticky;
    top: 88px;
    max-height: calc(100vh - 112px);
  }
`;

export const SRecipeList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[2]};
  min-height: 0;
  overflow-y: auto;
  list-style: none;
  padding: 2px;
`;

export const SRecipeCard = styled.li<{ $selected: boolean; $draggable: boolean }>`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[2]} ${({ theme }) => theme.spacing[3]};
  border-radius: ${({ theme }) => theme.radii.md};
  border: 2px solid
    ${({ theme, $selected }) => ($selected ? theme.colors.accent.strong : 'transparent')};
  background: ${({ theme, $selected }) =>
    $selected ? theme.colors.accent.soft : theme.colors.surface.secondary};
  cursor: ${({ $draggable }) => ($draggable ? 'grab' : 'default')};
  user-select: none;

  > span {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }
  strong {
    overflow: hidden;
    font-size: ${({ theme }) => theme.typography.sizes.sm};
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  &:focus-visible {
    outline: 3px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: 2px;
  }
`;

export const SFilters = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing[1]};
`;

/** Horizontal timeline of rotation days. */
export const STimeline = styled.ol`
  display: flex;
  gap: ${({ theme }) => theme.spacing[2]};
  overflow-x: auto;
  padding: ${({ theme }) => theme.spacing[1]} 2px ${({ theme }) => theme.spacing[2]};
  list-style: none;
`;

export const SDayChip = styled.button<{ $active: boolean; $over: boolean; $off: boolean }>`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  min-width: 72px;
  padding: ${({ theme }) => theme.spacing[2]} ${({ theme }) => theme.spacing[3]};
  border: 2px solid
    ${({ theme, $active, $over }) =>
      $over
        ? theme.colors.accent.strong
        : $active
          ? theme.colors.text.primary
          : theme.colors.border.subtle};
  border-radius: ${({ theme }) => theme.radii.md};
  background: ${({ theme, $active }) =>
    $active ? theme.colors.surface.primary : theme.colors.surface.secondary};
  color: inherit;
  font: inherit;
  opacity: ${({ $off }) => ($off ? 0.55 : 1)};
  cursor: pointer;

  strong {
    font-family: ${({ theme }) => theme.typography.fontFamilyDisplay};
    font-size: ${({ theme }) => theme.typography.sizes.sm};
    white-space: nowrap;
  }
  &:focus-visible {
    outline: 3px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: 2px;
  }
`;

export const SDots = styled.span`
  display: flex;
  gap: 3px;
  min-height: 8px;
`;

export const SDot = styled.span<{ $tone: TSlotTone; $empty: boolean }>`
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: ${({ theme, $tone, $empty }) =>
    $empty ? theme.colors.border.subtle : theme.colors[$tone].solid};
`;

export const SAddDay = styled.button`
  display: grid;
  place-items: center;
  min-width: 72px;
  border: 2px dashed ${({ theme }) => theme.colors.border.strong};
  border-radius: ${({ theme }) => theme.radii.md};
  background: transparent;
  color: ${({ theme }) => theme.colors.text.secondary};
  font: inherit;
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
  cursor: pointer;
`;

/** Meal slots of the selected day. */
export const SBoard = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[4]};
  grid-template-columns: repeat(auto-fill, minmax(min(280px, 100%), 1fr));
  align-items: start;
`;

/** One meal group: the rounded, colored box recipes are dropped into. */
export const SSlotBox = styled.section<{ $tone: TSlotTone; $over: boolean }>`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[3]};
  min-height: 160px;
  padding: ${({ theme }) => theme.spacing[4]};
  border: 2px ${({ $over }) => ($over ? 'dashed' : 'solid')}
    ${({ theme, $tone }) => theme.colors[$tone].solid};
  border-radius: ${({ theme }) => theme.radii.xl};
  background: ${({ theme, $tone, $over }) =>
    $over
      ? theme.colors[$tone].soft
      : `color-mix(in srgb, ${theme.colors[$tone].soft} 45%, ${theme.colors.surface.primary})`};
  transition: background-color ${({ theme }) => theme.motion.fast} ease;

  > header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: ${({ theme }) => theme.spacing[2]};
  }
  > header h3 {
    color: ${({ theme, $tone }) => theme.colors[$tone].text};
    font-size: ${({ theme }) => theme.typography.sizes.md};
  }
`;

export const SDropHint = styled.p`
  display: grid;
  place-items: center;
  flex: 1;
  min-height: 72px;
  padding: ${({ theme }) => theme.spacing[3]};
  border: 2px dashed ${({ theme }) => theme.colors.border.strong};
  border-radius: ${({ theme }) => theme.radii.md};
  color: ${({ theme }) => theme.colors.text.secondary};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  text-align: center;
`;

/** One option (alternative) in a slot; may hold several recipes served together. */
export const SOption = styled.article<{ $over: boolean; $draggable: boolean }>`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: ${({ theme }) => theme.spacing[3]};
  border: 2px solid
    ${({ theme, $over }) => ($over ? theme.colors.accent.strong : theme.colors.border.subtle)};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.colors.surface.primary};
  box-shadow: ${({ theme }) => theme.shadows.sm};
  cursor: ${({ $draggable }) => ($draggable ? 'grab' : 'default')};
`;

export const SItems = styled.ul`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[1]};
  list-style: none;
  padding: 0;

  li {
    display: flex;
    align-items: center;
    gap: ${({ theme }) => theme.spacing[2]};
    font-size: ${({ theme }) => theme.typography.sizes.sm};
    font-weight: ${({ theme }) => theme.typography.weights.semibold};
  }
  li + li::before {
    content: '+';
    margin-right: 2px;
    color: ${({ theme }) => theme.colors.text.muted};
  }
`;

export const SOptionBar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[1]};
`;

export const SChecks = styled.ul`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[1]};
  padding-left: ${({ theme }) => theme.spacing[4]};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
`;
