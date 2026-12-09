import { useTheme } from '@emotion/react';
import { ICON_PATHS, type TIconName } from '@fitpack/theme';
import { useNativeThemeMode } from '@fitpack/ui-native';
import { BlurView } from 'expo-blur';
import { createContext, useContext } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { GLASS, TAB_BAR_CONTENT_GAP, TAB_BAR_EDGE, TAB_BAR_HEIGHT, TAB_ICONS } from './data';
import { SBar, SIconWrap, SItem, SPositioner, SRow } from './styles';
import type { TFloatingTabBarProps } from './types';

/**
 * iOS gets a real backdrop blur. Android's BlurView needs a dedicated target view, so it uses
 * a nearly opaque tint instead (same look, no blur).
 */
const HAS_BLUR = Platform.OS === 'ios';

/** Space the bar covers at the bottom; tab screens pad their scroll content by this. */
export const useFloatingTabBarSpace = () => {
  const insets = useSafeAreaInsets();
  return Math.max(insets.bottom, TAB_BAR_EDGE) + TAB_BAR_HEIGHT + TAB_BAR_CONTENT_GAP;
};

/** 0 outside the tabs, so pushed screens keep their normal padding. */
export const TabBarSpaceContext = createContext(0);
export const useTabBarSpace = () => useContext(TabBarSpaceContext);

const TabGlyph = ({
  name,
  color,
  focused,
}: {
  name: TIconName;
  color: string;
  focused: boolean;
}) => (
  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
    <Path
      d={ICON_PATHS[name]}
      stroke={color}
      strokeWidth={focused ? 2.2 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

/**
 * Floating, icon-only navigation on a frosted pill (pages scroll underneath it). Each tab keeps
 * its title as the accessible name; the active one sits on a soft highlight.
 */
export const FloatingTabBar = ({
  state,
  descriptors,
  emitter,
  navigateToTab,
}: TFloatingTabBarProps) => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { resolvedMode } = useNativeThemeMode();
  const glass = GLASS[resolvedMode];
  return (
    <SPositioner pointerEvents="box-none" style={{ bottom: Math.max(insets.bottom, TAB_BAR_EDGE) }}>
      <SBar style={{ borderWidth: StyleSheet.hairlineWidth, borderColor: glass.border }}>
        {HAS_BLUR ? (
          <>
            <BlurView intensity={40} tint={glass.blur} style={StyleSheet.absoluteFill} />
            <View style={[StyleSheet.absoluteFill, { backgroundColor: glass.tint }]} />
          </>
        ) : (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: glass.fallback }]} />
        )}
        <SRow accessibilityRole="tablist">
          {state.routes.map((route, index) => {
            const options = descriptors[route.key]?.options ?? {};
            const focused = state.index === index;
            const label = typeof options.title === 'string' ? options.title : route.name;
            const icon = TAB_ICONS[route.name] ?? 'grid';
            const onPress = () => {
              const event = emitter.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!focused && !event.defaultPrevented) navigateToTab(route.key);
            };
            return (
              <SItem
                key={route.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={label}
                onPress={onPress}
                onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
                hitSlop={4}
                style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.92 : 1 }] })}
              >
                <SIconWrap style={focused ? { backgroundColor: glass.active } : undefined}>
                  <TabGlyph
                    name={icon}
                    focused={focused}
                    color={focused ? theme.colors.accent.text : theme.colors.text.secondary}
                  />
                </SIconWrap>
              </SItem>
            );
          })}
        </SRow>
      </SBar>
    </SPositioner>
  );
};
