import type {
  TDeliveryZone,
  TMenuOption,
  TProgram,
  TPublicMenu,
  TPublicPlans,
  TPublicTestimonial,
} from '@fitpack/api-client';

export type TDishesProps = { menu: TPublicMenu | null; programs: TProgram[] };
export type TCompareProps = { companyName: string };
export type TPackagesProps = { plans: TPublicPlans | null };
export type TDeliveryProps = {
  windows: TPublicPlans['windows'] | undefined;
  zones: TDeliveryZone[];
};
export type TAppScreen = 'menu' | 'deliveries' | 'home';
export type TAppProps = TDishesProps & {
  companyName: string;
  appStoreUrl: string | null;
  playStoreUrl: string | null;
};
export type TPhoneProps = { screen: TAppScreen; dishes: TMenuOption[]; label: string };
export type TTestimonialsProps = { testimonials: TPublicTestimonial[] };
