import styled from '@emotion/native';
import { unwrap } from '@fitpack/api-client';
import { choiceHint, formatLocalDate } from '@fitpack/contracts';
import { Alert, Chip } from '@fitpack/ui-native';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ScrollView } from 'react-native';
import { SLead, STitle } from '@/components/custom/form-layout';
import { MealCard } from '@/components/custom/meal-card';
import { Screen } from '@/components/custom/screen';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

const SDays = styled.View(({ theme }) => ({ flexDirection: 'row', gap: theme.spacingNumber[2] }));
const SSlotTitle = styled.Text(({ theme }) => ({
  ...theme.typography.display.semibold,
  fontSize: theme.typography.sizesNumber.lg,
  color: theme.colors.text.primary,
  marginTop: theme.spacingNumber[2],
}));

/** Published menu for the customer's address with per-meal eligibility (same API as web). */
const MenuScreen = () => {
  const menu = useQuery({
    queryKey: ['me', 'menu'],
    queryFn: () => unwrap(api.GET('/v1/me/menu')),
  });
  const [selected, setSelected] = useState<string | null>(null);
  const data = menu.data;
  const day = data?.days.find((d) => d.date === selected) ?? data?.days[0];

  return (
    <Screen onRefresh={() => void menu.refetch()} refreshing={menu.isRefetching}>
      <STitle accessibilityRole="header">Meni</STitle>
      <SLead>Izbor obroka po danu otvara se uz aktivnu pretplatu (sledeća faza).</SLead>
      {menu.isError ? <Alert tone="danger" message={errorMessage(menu.error)} /> : null}
      {data && !data.available ? <Alert tone="info" message={data.message ?? ''} /> : null}
      {data?.profileSafety && data.profileSafety.status !== 'SAFE' ? (
        <Alert
          tone={data.profileSafety.status === 'NOT_ELIGIBLE' ? 'danger' : 'warning'}
          title="Vaš profil alergena"
          message={data.profileSafety.reasons.map((r) => r.message).join(' ')}
        />
      ) : null}
      {data && data.days.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <SDays>
            {data.days.map((d) => (
              <Chip
                key={d.date}
                label={formatLocalDate(d.date)}
                selected={d.date === day?.date}
                onSelectedChange={() => setSelected(d.date)}
              />
            ))}
          </SDays>
        </ScrollView>
      ) : null}
      {day?.slots.map((slot) => {
        const offered = slot.options.filter(
          (o) => !o.eligibility || o.eligibility.status === 'ELIGIBLE',
        );
        const hidden = slot.options.filter(
          (o) => o.eligibility && o.eligibility.status !== 'ELIGIBLE',
        );
        return [
          <SSlotTitle key={`${slot.code}-t`} accessibilityRole="header">
            {offered.length > 0
              ? `${slot.label} · ${choiceHint(slot.choose, offered.length)}`
              : slot.label}
          </SSlotTitle>,
          offered.length === 0 ? (
            <Alert
              key={`${slot.code}-a`}
              tone="warning"
              message="Nema izbora koji odgovara vašem profilu. Nikad ga ne zamenjujemo automatski."
            />
          ) : null,
          ...offered.map((o) => <MealCard key={o.optionId} option={o} />),
          ...hidden.map((o) => <MealCard key={o.optionId} option={o} />),
        ];
      })}
    </Screen>
  );
};

export default MenuScreen;
