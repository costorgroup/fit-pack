import { ICON_PATHS } from '@fitpack/theme';
import type { TAuthHighlight } from '@fitpack/ui-web';

export const ADMIN_AUTH_COPY = {
  headline: 'Kuhinja, pakovanje i dostava na jednom mestu.',
  description: 'Operativni centar za tim: od recepta i nabavke do rute vozača i obračuna.',
};

export const ADMIN_HIGHLIGHTS: readonly TAuthHighlight[] = [
  {
    icon: ICON_PATHS.shield,
    title: 'Bezbedan pristup',
    text: 'Uloge, potvrda u dva koraka i revizioni trag.',
  },
  {
    icon: ICON_PATHS.deliveries,
    title: 'Dostava uživo',
    text: 'Rute, procene dolaska i gotovina vozača.',
  },
];
