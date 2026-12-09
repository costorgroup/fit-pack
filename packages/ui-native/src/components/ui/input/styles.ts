import styled from '@emotion/native';
import { controlBox } from '../field/styles';

export const SBox = styled.View<{ $invalid: boolean; $focused: boolean; $multiline: boolean }>(
  ({ theme, $invalid, $focused, $multiline }) => ({
    ...controlBox(theme, $invalid, $focused),
    flexDirection: 'row',
    alignItems: $multiline ? 'flex-start' : 'center',
    gap: theme.spacingNumber[2],
    // Keep the text from shifting when the focus border grows from 1 to 2.
    paddingLeft: theme.spacingNumber[4] - ($focused ? 1 : 0),
    paddingRight: theme.spacingNumber[1] - ($focused ? 1 : 0),
  }),
);

export const STextInput = styled.TextInput<{ $multiline: boolean }>(({ theme, $multiline }) => ({
  ...theme.typography.fonts.medium,
  flex: 1,
  minHeight: $multiline ? 120 : 50,
  paddingVertical: $multiline ? theme.spacingNumber[3] : 0,
  paddingRight: theme.spacingNumber[3],
  color: theme.colors.text.primary,
  fontSize: theme.typography.sizesNumber.md,
  textAlignVertical: $multiline ? 'top' : 'center',
}));

export const SAdornmentText = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.semibold,
  fontSize: theme.typography.sizesNumber.md,
  color: theme.colors.text.muted,
  paddingRight: theme.spacingNumber[3],
}));
