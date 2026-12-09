import { useTheme } from '@emotion/react';
import { Button, Glyph } from '@fitpack/ui-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Modal } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { initials, personName, useHousehold } from '@/lib/household';
import {
  SBackdrop,
  SInitials,
  SName,
  SPerson,
  SPersonText,
  SSheet,
  SSheetTitle,
  STrigger,
} from './styles';

/**
 * "Prikaz za" (ADR 019) in the tab header: whose plan, menu, calendar and deliveries the
 * tabs show. Hidden until the customer adds someone to the household.
 */
export const PersonSwitcher = () => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const household = useHousehold();
  const [open, setOpen] = useState(false);
  const people = household.data?.people ?? [];
  if (people.length < 2 || !household.active) return null;
  const activeName = personName(household.active);
  return (
    <>
      <STrigger
        accessibilityRole="button"
        accessibilityLabel={`Prikaz za: ${activeName}. Promeni osobu`}
        onPress={() => setOpen(true)}
      >
        <SInitials>{initials(activeName)}</SInitials>
        <SName numberOfLines={1}>{activeName}</SName>
        <Glyph name="chevronDown" size={14} color={theme.colors.accent.onSoft} />
      </STrigger>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <SBackdrop accessibilityLabel="Zatvori" onPress={() => setOpen(false)}>
          <SSheet
            style={{ paddingBottom: insets.bottom + theme.spacingNumber[4] }}
            onStartShouldSetResponder={() => true}
          >
            <SSheetTitle accessibilityRole="header">Prikaz za</SSheetTitle>
            {people.map((p) => {
              const selected = p.isOwner ? !household.personId : household.personId === p.id;
              return (
                <SPerson
                  key={p.id}
                  selected={selected}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    household.setPerson(p.isOwner ? null : p.id);
                    setOpen(false);
                  }}
                >
                  <SInitials>{initials(personName(p))}</SInitials>
                  <SPersonText>{p.isOwner ? `${personName(p)} (ja)` : personName(p)}</SPersonText>
                  {selected ? (
                    <Glyph name="check" size={18} color={theme.colors.accent.text} />
                  ) : null}
                </SPerson>
              );
            })}
            <Button
              label="Upravljaj domaćinstvom"
              variant="secondary"
              fullWidth
              onPress={() => {
                setOpen(false);
                router.push('/household');
              }}
            />
          </SSheet>
        </SBackdrop>
      </Modal>
    </>
  );
};
