import styled from '@emotion/native';
import { ICON_SIZE, TAB_BAR_HEIGHT } from './data';

/** Full-width, touch-through layer that centres the pill above the bottom edge. */
export const SPositioner = styled.View(({ theme }) => ({
  position: 'absolute',
  left: 0,
  right: 0,
  alignItems: 'center',
  paddingHorizontal: theme.spacingNumber[6],
}));

export const SBar = styled.View(({ theme }) => ({
  width: '100%',
  maxWidth: 360,
  height: TAB_BAR_HEIGHT,
  borderRadius: theme.radii.fullNumber,
  overflow: 'hidden',
  ...theme.nativeShadows.lg,
}));

export const SRow = styled.View(({ theme }) => ({
  flex: 1,
  flexDirection: 'row',
  alignItems: 'center',
  paddingHorizontal: theme.spacingNumber[1],
}));

export const SItem = styled.Pressable({
  flex: 1,
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: 48,
});

export const SIconWrap = styled.View({
  width: ICON_SIZE,
  height: ICON_SIZE,
  borderRadius: ICON_SIZE / 2,
  alignItems: 'center',
  justifyContent: 'center',
});
