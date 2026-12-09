export type TPackageFit = {
  packageTemplateId: string;
  packageName: string;
  portionTier: 'STANDARD' | 'LARGE';
  estimatedKcal: number;
  coveragePercent: number;
};

/** Average kcal per portion for (meal slot, tier) from the published menu. */
export type TSlotAverages = Map<string, number>;
export const slotKey = (slotCode: string, tier: string) => `${slotCode}:${tier}`;

/**
 * Estimated kcal of each offered package × tier, and a pick: the fullest option that stays
 * between 70% and 105% of the target, otherwise the one closest to 85%. Packages with a slot
 * that has no nutrition data are left out rather than guessed.
 */
export const fitPackages = (
  packages: {
    id: string;
    name: string;
    slots: { code: string; quantity: number }[];
    tiers: ('STANDARD' | 'LARGE')[];
  }[],
  averages: TSlotAverages,
  targetKcal: number,
): { options: TPackageFit[]; recommended: TPackageFit | null } => {
  const options: TPackageFit[] = [];
  for (const pkg of packages) {
    for (const tier of pkg.tiers) {
      let total = 0;
      let known = true;
      for (const slot of pkg.slots) {
        const kcal = averages.get(slotKey(slot.code, tier));
        if (kcal === undefined) {
          known = false;
          break;
        }
        total += kcal * slot.quantity;
      }
      if (!known || total <= 0) continue;
      options.push({
        packageTemplateId: pkg.id,
        packageName: pkg.name,
        portionTier: tier,
        estimatedKcal: Math.round(total / 10) * 10,
        coveragePercent: Math.round((total / targetKcal) * 100),
      });
    }
  }
  const within = options
    .filter((o) => o.coveragePercent >= 70 && o.coveragePercent <= 105)
    .sort((a, b) => b.coveragePercent - a.coveragePercent);
  const recommended =
    within[0] ??
    [...options].sort(
      (a, b) => Math.abs(a.coveragePercent - 85) - Math.abs(b.coveragePercent - 85),
    )[0] ??
    null;
  return { options, recommended };
};
