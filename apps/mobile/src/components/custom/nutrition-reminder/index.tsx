import styled from '@emotion/native';
import { type TNutrition, unwrap } from '@fitpack/api-client';
import { Button, Card, FoodGroupPicture, Input } from '@fitpack/ui-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { kg, NUTRITION_KEY, RECOMMENDATION_KEY, useNutrition } from '@/lib/nutrition';
import { SCardTitle, SHint } from '../form-layout';

const SRow = styled.View(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: theme.spacingNumber[3],
}));
const SText = styled.View({ flex: 1, gap: 4 });

/** "Has anything changed?" on the home tab, at the interval the customer chose (ADR 018). */
export const NutritionReminder = () => {
  const queryClient = useQueryClient();
  const nutrition = useNutrition();
  const [weight, setWeight] = useState('');
  const done = (data: TNutrition) => {
    queryClient.setQueryData(NUTRITION_KEY, data);
    void queryClient.invalidateQueries({ queryKey: RECOMMENDATION_KEY });
  };
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/me/nutrition/measurements', {
          body: { weightKg: Number(weight.replace(',', '.')), fromReminder: true },
        }),
      ),
    onSuccess: done,
  });
  const same = useMutation({
    mutationFn: () => unwrap(api.PATCH('/v1/me/nutrition/reminder', { body: { snooze: true } })),
    onSuccess: done,
  });
  if (!nutrition.data?.reminderDue) return null;
  const last = nutrition.data.latestWeightKg;
  return (
    <Card>
      <SRow>
        <FoodGroupPicture illustration="scale" size={52} />
        <SText>
          <SCardTitle accessibilityRole="header">Da li se nešto promenilo?</SCardTitle>
          <SHint>
            Poslednja težina: {last ? kg(last) : '—'}. Ažurirajte je da bi procena kalorija ostala
            tačna.
          </SHint>
        </SText>
      </SRow>
      <Input
        label="Nova težina"
        endAdornment="kg"
        keyboardType="decimal-pad"
        value={weight}
        onChangeText={setWeight}
      />
      <Button
        label="Sačuvaj"
        fullWidth
        loading={save.isPending}
        disabled={!(Number(weight.replace(',', '.')) >= 35)}
        onPress={() => save.mutate()}
      />
      <Button
        label="Ništa se nije promenilo"
        variant="ghost"
        fullWidth
        loading={same.isPending}
        onPress={() => same.mutate()}
      />
    </Card>
  );
};
