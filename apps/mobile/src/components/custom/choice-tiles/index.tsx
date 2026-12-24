import { useTheme } from '@emotion/react';
import styled from '@emotion/native';
import { FoodGroupPicture, Glyph } from '@fitpack/ui-native';
import { Pressable, View } from 'react-native';
import type { TChoiceTilesProps } from './types';

const SGrid = styled.View(({ theme }) => ({
  flexDirection: 'row',
  flexWrap: 'wrap',
  gap: theme.spacingNumber[3],
}));

const SLabel = styled.Text<{ $crossed: boolean }>(({ theme, $crossed }) => ({
  ...theme.typography.fonts.semibold,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.text.primary,
  textAlign: 'center',
  textDecorationLine: $crossed ? 'line-through' : 'none',
}));

const SCaption = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  fontSize: theme.typography.sizesNumber.xs,
  color: theme.colors.text.muted,
  textAlign: 'center',
}));

/** Picture tiles (multi or single choice); accessible as checkboxes or radios. */
export const ChoiceTiles = ({
  legend,
  options,
  selected,
  onChange,
  multiple = true,
  tone = 'select',
  size = 'md',
}: TChoiceTilesProps) => {
  const theme = useTheme();
  const accent = tone === 'select' ? theme.colors.accent.strong : theme.colors.danger.solid;
  const soft = tone === 'select' ? theme.colors.accent.soft : theme.colors.danger.soft;
  return (
    <SGrid accessibilityRole={multiple ? undefined : 'radiogroup'} accessibilityLabel={legend}>
      {options.map((o) => {
        const on = selected.includes(o.value);
        return (
          <Pressable
            key={o.value}
            accessibilityRole={multiple ? 'checkbox' : 'radio'}
            accessibilityState={{ checked: on, disabled: !!o.disabled }}
            accessibilityLabel={o.caption ? `${o.label}, ${o.caption}` : o.label}
            disabled={o.disabled}
            onPress={() =>
              onChange(
                multiple
                  ? on
                    ? selected.filter((v) => v !== o.value)
                    : [...selected, o.value]
                  : [o.value],
              )
            }
            style={({ pressed }) => ({
              // Two and four large tiles in pairs, three in one row.
              flexBasis: size === 'lg' && options.length !== 3 ? '47%' : '30%',
              flexGrow: 1,
              minHeight: size === 'lg' ? 150 : 120,
              alignItems: 'center',
              justifyContent: 'center',
              gap: theme.spacingNumber[2],
              padding: theme.spacingNumber[3],
              borderRadius: theme.radii.mdNumber,
              borderWidth: 2,
              borderColor: on ? accent : theme.colors.border.subtle,
              backgroundColor: on ? soft : theme.colors.surface.primary,
              opacity: o.disabled ? 0.45 : 1,
              transform: [{ scale: pressed ? 0.97 : 1 }],
            })}
          >
            {on ? (
              <View
                style={{
                  position: 'absolute',
                  top: 8,
                  right: 8,
                  width: 22,
                  height: 22,
                  borderRadius: 11,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor:
                    tone === 'select' ? theme.colors.accent.solid : theme.colors.danger.solid,
                }}
              >
                <Glyph
                  name={tone === 'select' ? 'check' : 'close'}
                  size={13}
                  strokeWidth={3}
                  color={
                    tone === 'select' ? theme.colors.accent.onSolid : theme.colors.danger.onSolid
                  }
                />
              </View>
            ) : null}
            <View style={{ opacity: on && tone === 'exclude' ? 0.45 : 1 }}>
              <FoodGroupPicture
                illustration={o.illustration}
                svgMarkup={o.svgMarkup}
                size={size === 'lg' ? 64 : 52}
              />
            </View>
            <SLabel $crossed={on && tone === 'exclude'}>{o.label}</SLabel>
            {o.caption ? <SCaption>{o.caption}</SCaption> : null}
          </Pressable>
        );
      })}
    </SGrid>
  );
};
