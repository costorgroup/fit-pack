import { useTheme } from '@emotion/react';
import { useState } from 'react';
import { Modal, Pressable, ScrollView } from 'react-native';
import { Field } from '../field';
import { Glyph } from '../glyph';
import {
  SBackdrop,
  SHandle,
  SOption,
  SOptionText,
  SSheet,
  SSheetTitle,
  STrigger,
  SValue,
} from './styles';
import type { TSelectProps } from './types';

/** Field that opens a bottom sheet of options (the native platform pickers differ too much). */
export const Select = ({
  label,
  options,
  value,
  onChange,
  placeholder = 'Izaberite…',
  hint,
  error,
  disabled = false,
}: TSelectProps) => {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const current = options.find((option) => option.value === value);

  return (
    <Field label={label} hint={hint} error={error}>
      <Pressable
        disabled={disabled}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current?.label ?? placeholder}`}
        accessibilityHint={error ?? hint}
        accessibilityState={{ disabled, expanded: open }}
      >
        {({ pressed }) => (
          <STrigger $invalid={!!error} $pressed={pressed} $disabled={disabled}>
            <SValue $placeholder={!current} numberOfLines={1}>
              {current?.label ?? placeholder}
            </SValue>
            <Glyph name="chevronDown" color={theme.colors.text.secondary} />
          </STrigger>
        )}
      </Pressable>
      <Modal
        visible={open}
        transparent
        animationType="slide"
        onRequestClose={() => setOpen(false)}
        statusBarTranslucent
      >
        <SBackdrop accessibilityLabel="Zatvori" onPress={() => setOpen(false)}>
          <Pressable accessible={false} onPress={() => undefined}>
            <SSheet>
              <SHandle />
              <SSheetTitle accessibilityRole="header">{label}</SSheetTitle>
              <ScrollView accessibilityRole="radiogroup">
                {options.map((option) => {
                  const selected = option.value === value;
                  return (
                    <Pressable
                      key={option.value}
                      disabled={option.disabled}
                      accessibilityRole="radio"
                      accessibilityLabel={option.label}
                      accessibilityState={{ checked: selected, disabled: !!option.disabled }}
                      onPress={() => {
                        onChange(option.value);
                        setOpen(false);
                      }}
                    >
                      {({ pressed }) => (
                        <SOption
                          $selected={selected}
                          $pressed={pressed}
                          $disabled={!!option.disabled}
                        >
                          <SOptionText $selected={selected}>{option.label}</SOptionText>
                          {selected ? (
                            <Glyph name="check" color={theme.colors.accent.onSoft} />
                          ) : null}
                        </SOption>
                      )}
                    </Pressable>
                  );
                })}
              </ScrollView>
            </SSheet>
          </Pressable>
        </SBackdrop>
      </Modal>
    </Field>
  );
};
