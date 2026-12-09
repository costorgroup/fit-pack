import { ICON_PATHS } from '@fitpack/theme';
import type { TAuthHighlight } from '@fitpack/ui-web';

export const CUSTOMER_AUTH_COPY = {
  headline: 'Sveži obroci, skrojeni po vama, na vratima.',
  description: 'Izaberite paket, mi kuvamo, pakujemo i dostavljamo u terminu koji vam odgovara.',
};

export const CUSTOMER_HIGHLIGHTS: readonly TAuthHighlight[] = [
  {
    icon: ICON_PATHS.leaf,
    title: 'Po vašoj ishrani',
    text: 'Sklanjamo namirnice koje ne volite, alergene shvatamo ozbiljno.',
  },
  {
    icon: ICON_PATHS.calendar,
    title: 'Vi ste u kontroli',
    text: 'Menjajte obroke, pauzirajte ili preskočite dan pre roka.',
  },
];
