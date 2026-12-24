import { type TOnboarding, unwrap } from '@fitpack/api-client';
import { PORTION_TIER_LABELS } from '@fitpack/contracts';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { usePlanOptions } from '@/lib/plan';

/** Short answers under the finished sections (same cached queries as the steps themselves). */
export const useAnswers = (data: TOnboarding | undefined): Record<string, string | null> => {
  const addresses = useQuery({
    queryKey: ['me', 'addresses'],
    queryFn: () => unwrap(api.GET('/v1/me/addresses')),
    enabled: !!data?.addressId,
  });
  const programs = useQuery({
    queryKey: ['public', 'programs'],
    queryFn: () => unwrap(api.GET('/v1/public/programs')),
    enabled: !!data,
  });
  const options = usePlanOptions(!!data?.addressId);
  const plan = data?.plan;
  const address = addresses.data?.find((a) => a.id === data?.addressId);
  const windows = Object.values(plan?.windows ?? {});
  return {
    about: data?.displayName ?? null,
    address: address ? `${address.street} ${address.houseNumber}` : null,
    diet: programs.data?.find((p) => p.id === plan?.programId)?.name ?? null,
    meals: plan?.portionTier ? PORTION_TIER_LABELS[plan.portionTier] : null,
    delivery:
      (options.data?.periods ?? [])
        .flatMap((p) => p.windows)
        .filter((w) => windows.includes(w.id))
        .map((w) => w.label)
        .join(', ') || null,
    plan: options.data?.durations.find((d) => d.id === plan?.durationId)?.label ?? null,
  };
};
