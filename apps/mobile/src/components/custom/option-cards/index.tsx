import { useTheme } from '@emotion/react';
import styled from '@emotion/native';
import { FoodGroupPicture, Glyph } from '@fitpack/ui-native';
import { Pressable, View } from 'react-native';
import type { TOptionCardsProps } from './types';

const STitle = styled.Text(({ theme }) => ({
  ...theme.typography.display.semibold,
  fontSize: theme.typography.sizesNumber.lg,
  color: theme.colors.text.primary,
}));
const SDescription = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.text.secondary,
}));
const SMeta = styled.Text(({ theme }) => ({
  ...theme.typography.numeric.medium,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.text.primary,
}));
const SBadge = styled.Text(({ theme }) => ({
  alignSelf: 'flex-start',
  paddingHorizontal: 8,
  paddingVertical: 2,
  borderRadius: 999,
  overflow: 'hidden',
  backgroundColor: theme.colors.highlight.soft,
  color: theme.colors.highlight.text,
  ...theme.typography.fonts.bold,
  fontSize: 11,
}));

/** Single choice as large cards with a picture, description and optional price. */
export const OptionCards = ({ legend, options, value, onChange }: TOptionCardsProps) => {
  const theme = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={legend}
      style={{ gap: theme.spacingNumber[3] }}
    >
      {options.map((o) => {
        const on = value === o.value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: on, disabled: !!o.disabled }}
            accessibilityLabel={[o.label, o.badge, o.description, o.meta]
              .filter(Boolean)
              .join(', ')}
            disabled={o.disabled}
            onPress={() => onChange(o.value)}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: theme.spacingNumber[3],
              minHeight: 88,
              padding: theme.spacingNumber[4],
              borderRadius: theme.radii.lgNumber,
              borderWidth: 2,
              borderColor: on ? theme.colors.accent.strong : theme.colors.border.subtle,
              backgroundColor: on ? theme.colors.accent.soft : theme.colors.surface.primary,
              opacity: o.disabled ? 0.5 : 1,
              transform: [{ scale: pressed ? 0.99 : 1 }],
            })}
          >
            {o.visual || o.illustration ? (
              <View
                style={{
                  width: 60,
                  height: 60,
                  borderRadius: 30,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: on
                    ? theme.colors.surface.primary
                    : theme.colors.surface.secondary,
                }}
              >
                {o.visual ?? <FoodGroupPicture illustration={o.illustration} size={42} />}
              </View>
            ) : null}
            <View style={{ flex: 1, gap: 2 }}>
              {o.badge ? <SBadge>{o.badge}</SBadge> : null}
              <STitle>{o.label}</STitle>
              {o.description ? <SDescription>{o.description}</SDescription> : null}
            </View>
            <View style={{ alignItems: 'flex-end', gap: theme.spacingNumber[2] }}>
              {o.meta ? <SMeta>{o.meta}</SMeta> : null}
              <View
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  borderWidth: 2,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderColor: on ? theme.colors.accent.solid : theme.colors.border.strong,
                  backgroundColor: on ? theme.colors.accent.solid : 'transparent',
                }}
              >
                {on ? (
                  <Glyph
                    name="check"
                    size={13}
                    strokeWidth={3}
                    color={theme.colors.accent.onSolid}
                  />
                ) : null}
              </View>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
};
