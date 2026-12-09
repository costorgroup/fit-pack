export type TFeature = { title: string; body: string };

export type TFeatureGridProps = {
  title: string;
  intro?: string;
  features: readonly TFeature[];
};
