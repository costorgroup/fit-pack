'use client';

import { unwrap } from '@fitpack/api-client';
import { Button, Card, FoodIllustration, Input } from '@fitpack/ui-web';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { NUTRITION_KEY, RECOMMENDATION_KEY, useNutrition } from '@/lib/nutrition';
import { SBody, SRow } from './styles';

/** "Has anything changed?" on the home page, at the interval the customer chose. */
export const NutritionReminder = () => {
  const queryClient = useQueryClient();
  const nutrition = useNutrition();
  const [weight, setWeight] = useState('');
  const done = (data: unknown) => {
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
    <Card padding="lg" as="section" aria-labelledby="reminder-title">
      <SBody>
        <FoodIllustration name="scale" size={56} />
        <div>
          <h2 id="reminder-title">Da li se nešto promenilo?</h2>
          <p>
            Poslednja težina: {last ? `${Number(last).toLocaleString('sr-RS')} kg` : '—'}.
            Ažurirajte je da bi procena kalorija ostala tačna.
          </p>
          <SRow
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate();
            }}
          >
            <Input
              label="Nova težina"
              endAdornment="kg"
              inputMode="decimal"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
            />
            <Button
              type="submit"
              loading={save.isPending}
              disabled={!(Number(weight.replace(',', '.')) >= 35)}
            >
              Sačuvaj
            </Button>
            <Button variant="ghost" onClick={() => same.mutate()} loading={same.isPending}>
              Ništa se nije promenilo
            </Button>
          </SRow>
        </div>
      </SBody>
    </Card>
  );
};
