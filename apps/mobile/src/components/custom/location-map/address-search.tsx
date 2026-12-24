import styled from '@emotion/native';
import { type TFoundAddress, unwrap } from '@fitpack/api-client';
import { addressSuggestion } from '@fitpack/contracts';
import { Input } from '@fitpack/ui-native';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Keyboard, Pressable, View } from 'react-native';
import { api } from '@/lib/api';
import { SHint } from './styles';

const MIN_LENGTH = 2;
const DELAY_MS = 200;

const SGap = styled.View(({ theme }) => ({ gap: theme.spacingNumber[2] }));
const SList = styled.View(({ theme }) => ({
  borderWidth: 1,
  borderColor: theme.colors.border.subtle,
  borderRadius: theme.radii.mdNumber,
  backgroundColor: theme.colors.surface.primary,
  overflow: 'hidden',
}));
const SLabel = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.semibold,
  fontSize: theme.typography.sizesNumber.md,
  color: theme.colors.text.primary,
}));

/** Street and number with suggestions while typing; the map goes to the chosen one. */
export const AddressSearch = ({
  citySlug,
  onPick,
}: {
  citySlug: string;
  onPick: (address: TFoundAddress) => void;
}) => {
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<TFoundAddress | null>(null);
  const typed = chosen ? '' : text.trim();
  useEffect(() => {
    const id = setTimeout(() => setQuery(typed), DELAY_MS);
    return () => clearTimeout(id);
  }, [typed]);
  const search = useQuery({
    queryKey: ['public', 'address-search', citySlug, query],
    queryFn: ({ signal }) =>
      unwrap(
        api.GET('/v1/public/address-search', {
          params: { query: { city: citySlug, query } },
          signal,
        }),
      ),
    enabled: query.length >= MIN_LENGTH,
    placeholderData: (previous) => previous,
    retry: false,
  });
  const isTyping = typed.length >= MIN_LENGTH;
  const isSearching = isTyping && (typed !== query || search.isFetching);
  const found = isTyping ? (search.data ?? []).map(addressSuggestion) : [];
  const message = isSearching
    ? 'Tražimo adrese…'
    : isTyping && search.isError
      ? 'Pretraga trenutno nije dostupna. Pomerite mapu ručno.'
      : isTyping && found.length === 0
        ? 'Nismo našli tu adresu. Proverite naziv ulice ili pomerite mapu.'
        : chosen && !chosen.houseNumber
          ? 'Dopišite kućni broj ili pomerite pin do ulaza.'
          : null;

  return (
    <SGap>
      <Input
        label="Ulica i broj"
        placeholder="Počnite da kucate, npr. Kralja Petra 10"
        autoComplete="off"
        autoCorrect={false}
        value={text}
        onChangeText={(value) => {
          setText(value);
          setChosen(null);
        }}
      />
      <View accessibilityLiveRegion="polite">{message ? <SHint>{message}</SHint> : null}</View>
      {found.length > 0 ? (
        <SList style={{ opacity: isSearching ? 0.55 : 1 }}>
          {found.map((s) => (
            <Pressable
              key={s.key}
              accessibilityRole="button"
              onPress={() => {
                // A street without a number is ready for the number to be typed after it.
                setText(s.address.houseNumber ? s.label : `${s.label} `);
                setChosen(s.address);
                if (s.address.houseNumber) Keyboard.dismiss();
                onPick(s.address);
              }}
              style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 16 }}
            >
              <SLabel>{s.label}</SLabel>
              {s.description ? <SHint>{s.description}</SHint> : null}
            </Pressable>
          ))}
        </SList>
      ) : null}
    </SGap>
  );
};
