import { useTheme } from '@emotion/react';
import { t } from '@fitpack/i18n';
import { Alert, Button, FoodGroupPicture } from '@fitpack/ui-native';
import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, ScrollView, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SBubble, SEyebrow, SFooter, SGrow, SHeader, SHint, SRoot, STitle } from './styles';
import type { TWizardStepProps } from './types';

/** One onboarding screen: friendly header, scrollable content, pinned back/continue bar. */
export const WizardStep = ({
  screenKey,
  eyebrow,
  title,
  hint,
  illustration,
  error,
  children,
  submitLabel = t('common.continue'),
  submitting = false,
  submitDisabled = false,
  onSubmit,
  onBack,
  secondary,
}: TWizardStepProps) => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollViewInstance>(null);
  const [enter] = useState(() => new Animated.Value(0));
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
    enter.setValue(0);
    Animated.timing(enter, { toValue: 1, duration: 320, useNativeDriver: true }).start();
  }, [screenKey, enter]);

  return (
    <SRoot behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          padding: theme.spacingNumber[4],
          paddingTop: theme.spacingNumber[6],
          gap: theme.spacingNumber[5],
        }}
      >
        <Animated.View
          style={{
            gap: theme.spacingNumber[5],
            opacity: enter,
            transform: [
              { translateX: enter.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) },
            ],
          }}
        >
          <SHeader>
            {illustration ? (
              <SBubble>
                <FoodGroupPicture illustration={illustration} size={56} />
              </SBubble>
            ) : null}
            {eyebrow ? <SEyebrow>{eyebrow}</SEyebrow> : null}
            <STitle accessibilityRole="header">{title}</STitle>
            {hint ? <SHint>{hint}</SHint> : null}
          </SHeader>
          {error ? <Alert tone="danger" message={error} /> : null}
          {children}
        </Animated.View>
      </ScrollView>
      {secondary ? (
        <SFooter style={{ borderTopWidth: 0, paddingBottom: 0 }}>
          <SGrow>{secondary}</SGrow>
        </SFooter>
      ) : null}
      <SFooter style={{ paddingBottom: Math.max(insets.bottom, theme.spacingNumber[3]) }}>
        {onBack ? <Button label="Nazad" variant="ghost" size="lg" onPress={onBack} /> : null}
        <SGrow>
          <Button
            label={submitLabel}
            size="lg"
            fullWidth
            loading={submitting}
            disabled={submitDisabled}
            onPress={onSubmit}
          />
        </SGrow>
      </SFooter>
    </SRoot>
  );
};
