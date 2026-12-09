import { useTheme } from '@emotion/react';
import { t } from '@fitpack/i18n';
import { useNativeThemeMode } from '@fitpack/ui-native';
import { useState } from 'react';
import { View } from 'react-native';
import { PREVIEW_COLORS, THEME_MODE_OPTIONS } from './data';
import { SChoice, SChoices, SHalf, SHint, SLabel, SPhone } from './styles';
import type { TPreviewColors } from './types';

/** One mode drawn as a tiny app screen: header, two cards, accent button, tab bar. */
const Screen = ({ c, accent, width }: { c: TPreviewColors; accent: string; width: number }) => (
  <View style={{ width, flex: 1, backgroundColor: c.canvas, padding: 5, gap: 4 }}>
    <View
      style={{ height: 5, width: '55%', borderRadius: 3, backgroundColor: c.ink, opacity: 0.8 }}
    />
    <View
      style={{
        height: 22,
        borderRadius: 5,
        backgroundColor: c.surface,
        borderWidth: 1,
        borderColor: c.line,
      }}
    />
    <View
      style={{
        height: 22,
        borderRadius: 5,
        backgroundColor: c.surface,
        borderWidth: 1,
        borderColor: c.line,
      }}
    />
    <View style={{ height: 8, width: '60%', borderRadius: 4, backgroundColor: accent }} />
    <View style={{ flex: 1 }} />
    <View
      style={{
        height: 10,
        borderRadius: 4,
        flexDirection: 'row',
        justifyContent: 'space-around',
        alignItems: 'center',
        backgroundColor: c.surface,
      }}
    >
      {[0, 1, 2].map((i) => (
        <View
          key={i}
          style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: i ? c.line : accent }}
        />
      ))}
    </View>
  </View>
);

/** Light / dark / system as previewed cards (radio group); the choice applies immediately. */
export const ThemeModePicker = () => {
  const theme = useTheme();
  const { mode, setMode } = useNativeThemeMode();
  const accent = theme.colors.accent.brand;
  // Each half of the system preview is a full-width screen, clipped to its side.
  const [phone, setPhone] = useState(0);
  return (
    <SChoices accessibilityRole="radiogroup" accessibilityLabel={t('theme.label')}>
      {THEME_MODE_OPTIONS.map((option) => {
        const selected = mode === option.value;
        return (
          <SChoice
            key={option.value}
            selected={selected}
            accessibilityRole="radio"
            accessibilityLabel={t(option.labelKey)}
            accessibilityHint={t(option.hintKey)}
            accessibilityState={{ checked: selected }}
            onPress={() => setMode(option.value)}
          >
            <SPhone
              onLayout={(e) => setPhone(Math.round(e.nativeEvent.layout.width))}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              {option.value === 'system' ? (
                <>
                  <SHalf>
                    <Screen c={PREVIEW_COLORS.light} accent={accent} width={phone} />
                  </SHalf>
                  <SHalf style={{ alignItems: 'flex-end' }}>
                    <Screen c={PREVIEW_COLORS.dark} accent={accent} width={phone} />
                  </SHalf>
                </>
              ) : (
                <SHalf>
                  <Screen c={PREVIEW_COLORS[option.value]} accent={accent} width={phone} />
                </SHalf>
              )}
            </SPhone>
            <SLabel>{t(option.labelKey)}</SLabel>
            <SHint numberOfLines={2}>{t(option.hintKey)}</SHint>
          </SChoice>
        );
      })}
    </SChoices>
  );
};
