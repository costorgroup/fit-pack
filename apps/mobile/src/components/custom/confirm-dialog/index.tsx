import { useTheme } from '@emotion/react';
import styled from '@emotion/native';
import { Button } from '@fitpack/ui-native';
import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';

const STitle = styled.Text(({ theme }) => ({
  ...theme.typography.display.semibold,
  fontSize: theme.typography.sizesNumber.xl,
  color: theme.colors.text.primary,
}));
const SText = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  fontSize: theme.typography.sizesNumber.md,
  color: theme.colors.text.secondary,
}));

export type TConfirmDialogProps = {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  loading?: boolean;
  confirmDisabled?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  children?: ReactNode;
};

/** Centered confirmation over a dimmed screen (fades in; back button closes it). */
export const ConfirmDialog = ({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Otkaži',
  danger = false,
  loading = false,
  confirmDisabled = false,
  onConfirm,
  onClose,
  children,
}: TConfirmDialogProps) => {
  const theme = useTheme();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        accessibilityLabel="Zatvori"
        onPress={onClose}
        style={{
          flex: 1,
          justifyContent: 'center',
          padding: theme.spacingNumber[5],
          backgroundColor: 'rgba(0, 0, 0, 0.55)',
        }}
      >
        <Pressable
          accessibilityRole="alert"
          onPress={() => undefined}
          style={{
            gap: theme.spacingNumber[4],
            padding: theme.spacingNumber[6],
            borderRadius: theme.radii.lgNumber,
            backgroundColor: theme.colors.surface.elevated,
            ...theme.nativeShadows.lg,
          }}
        >
          <View style={{ gap: theme.spacingNumber[2] }}>
            <STitle accessibilityRole="header">{title}</STitle>
            {description ? <SText>{description}</SText> : null}
          </View>
          {children ? (
            <ScrollView
              style={{ maxHeight: 380 }}
              contentContainerStyle={{ gap: theme.spacingNumber[3] }}
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </ScrollView>
          ) : null}
          <View style={{ gap: theme.spacingNumber[2] }}>
            <Button
              label={confirmLabel}
              variant={danger ? 'danger' : 'primary'}
              fullWidth
              loading={loading}
              disabled={confirmDisabled}
              onPress={onConfirm}
            />
            <Button label={cancelLabel} variant="secondary" fullWidth onPress={onClose} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};
