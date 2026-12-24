import { useTheme } from '@emotion/react';
import styled from '@emotion/native';
import type { TExclusionTile } from '@fitpack/api-client';
import { groupFoodTiles } from '@fitpack/contracts';
import { Button, FoodGroupPicture, Glyph } from '@fitpack/ui-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { ChoiceTiles } from '../choice-tiles';

const SGroup = styled.View(({ theme }) => ({
  borderWidth: 2,
  borderColor: theme.colors.border.subtle,
  borderRadius: theme.radii.lgNumber,
  backgroundColor: theme.colors.surface.primary,
}));
const STitle = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.semibold,
  fontSize: theme.typography.sizesNumber.lg,
  color: theme.colors.text.primary,
}));
const SFoods = styled.Text<{ $out: boolean }>(({ theme, $out }) => ({
  ...theme.typography.fonts.regular,
  fontSize: theme.typography.sizesNumber.sm,
  color: $out ? theme.colors.danger.text : theme.colors.text.secondary,
  textDecorationLine: $out ? 'line-through' : 'none',
}));

type TFoodGroupsProps = {
  tiles: readonly TExclusionTile[];
  excluded: ReadonlySet<string>;
  /** The excluded ids among `tiles`. */
  onChange: (ids: string[]) => void;
};

/** Foods to leave out, one category open at a time, so the screen stays short. */
export const FoodGroups = ({ tiles, excluded, onChange }: TFoodGroupsProps) => {
  const theme = useTheme();
  const [openName, setOpenName] = useState<string | null>(null);
  const picked = tiles.filter((t) => excluded.has(t.id)).map((t) => t.id);
  return (
    <View style={{ gap: theme.spacingNumber[3] }}>
      {groupFoodTiles(tiles).map((group) => {
        const isOpen = group.name === openName;
        const ids = group.tiles.map((t) => t.id);
        const out = group.tiles.filter((t) => excluded.has(t.id));
        const isAllOut = out.length === ids.length;
        const others = picked.filter((p) => !ids.includes(p));
        const cover = group.tiles.find((t) => t.svgMarkup || t.illustration);
        const foods = (out.length > 0 ? out : group.tiles).map((t) => t.label).join(', ');
        return (
          <SGroup key={group.name}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: isOpen }}
              accessibilityLabel={
                out.length > 0 ? `${group.name}, ne jedete: ${foods}` : group.name
              }
              onPress={() => setOpenName(isOpen ? null : group.name)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: theme.spacingNumber[3],
                minHeight: 76,
                padding: theme.spacingNumber[3],
              }}
            >
              <FoodGroupPicture
                illustration={cover?.illustration}
                svgMarkup={cover?.svgMarkup}
                size={40}
              />
              <View style={{ flex: 1 }}>
                <STitle>{group.name}</STitle>
                <SFoods numberOfLines={1} $out={out.length > 0}>
                  {foods}
                </SFoods>
              </View>
              <View style={{ transform: [{ rotate: isOpen ? '180deg' : '0deg' }] }}>
                <Glyph name="chevronDown" color={theme.colors.text.secondary} />
              </View>
            </Pressable>
            {isOpen ? (
              <View style={{ gap: theme.spacingNumber[2], padding: theme.spacingNumber[3] }}>
                <ChoiceTiles
                  legend={`${group.name}: šta ne jedete`}
                  tone="exclude"
                  options={group.tiles.map((t) => ({
                    value: t.id,
                    label: t.label,
                    illustration: t.illustration,
                    svgMarkup: t.svgMarkup,
                  }))}
                  selected={out.map((t) => t.id)}
                  onChange={(next) => onChange([...others, ...next])}
                />
                {ids.length > 1 ? (
                  <Button
                    label={isAllOut ? 'Vrati sve' : 'Ne jedem ništa od ovoga'}
                    variant="ghost"
                    onPress={() => onChange(isAllOut ? others : [...others, ...ids])}
                  />
                ) : null}
              </View>
            ) : null}
          </SGroup>
        );
      })}
    </View>
  );
};
