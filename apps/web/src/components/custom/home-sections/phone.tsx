import { mealPhotoUrl } from '@fitpack/contracts';
import type { TIconName } from '@fitpack/theme';
import { Icon } from '@fitpack/ui-web';
import type { ReactNode } from 'react';
import { publicEnv } from '@/lib/public-env';
import {
  SChips,
  SDevice,
  SDishRow,
  SGlass,
  SHomeBar,
  SMini,
  SMiniButton,
  SProgress,
  SScreen,
  SStatusBar,
  STabs,
} from './phone-styles';
import type { TAppScreen, TPhoneProps } from './types';

const TABS: { icon: TIconName; screen: TAppScreen | null }[] = [
  { icon: 'home', screen: 'home' },
  { icon: 'menu', screen: 'menu' },
  { icon: 'calendar', screen: null },
  { icon: 'deliveries', screen: 'deliveries' },
  { icon: 'profile', screen: null },
];

const DELIVERIES = [
  { day: 'čet', status: 'Na putu', meals: 'Obroci za četvrtak', steps: 5 },
  { day: 'pet', status: 'Zakazano', meals: 'Obroci za petak', steps: 1 },
  { day: 'sub', status: 'Zakazano', meals: 'Obroci za subotu', steps: 1 },
];

/**
 * An iPhone with the screens of our mobile app (apps/mobile), drawn instead of a screenshot so
 * that it follows the theme and today's menu. The app is in Serbian, so its texts are too.
 */
export const Phone = ({ screen, dishes, label }: TPhoneProps) => {
  const screens: Record<TAppScreen, ReactNode> = {
    menu: (
      <>
        <h4>Meni</h4>
        <SChips>
          <span data-on>pon</span>
          <span>uto</span>
          <span>sre</span>
          <span>čet</span>
        </SChips>
        <h5>Ručak · biraš 1 od 4</h5>
        {dishes.slice(0, 4).map((dish) => (
          <SDishRow key={dish.name}>
            {/* eslint-disable-next-line @next/next/no-img-element -- already sized, served by the API */}
            <img
              src={mealPhotoUrl(publicEnv.apiUrl, dish.photoPath) ?? undefined}
              alt=""
              loading="lazy"
            />
            <span>{dish.name}</span>
          </SDishRow>
        ))}
      </>
    ),
    deliveries: (
      <>
        <h4>Dostave</h4>
        <p>Kutija stiže u izabranom dvočasovnom terminu.</p>
        {DELIVERIES.map((d) => (
          <SMini key={d.day}>
            <h5>{d.day} · 08:00–10:00</h5>
            <em>{d.status}</em>
            <p>{d.meals}</p>
            <SProgress>
              {[1, 2, 3, 4, 5, 6].map((step) => (
                <i key={step} data-done={step <= d.steps} />
              ))}
            </SProgress>
          </SMini>
        ))}
      </>
    ),
    home: (
      <>
        <h4>Zdravo, Ana!</h4>
        <SMini data-tint>
          <h5>Paket se uskoro završava</h5>
          <p>Obnovite ga da obroci stižu bez pauze.</p>
          <SMiniButton>Obnovi</SMiniButton>
        </SMini>
        <SMini>
          <h5>Sledeći rok i dostava</h5>
          <p>Izmene do sre 12:00 za petak</p>
          <p>Dostava čet · 08:00–10:00</p>
          <SMiniButton data-solid>Izaberi obroke</SMiniButton>
        </SMini>
        <SMini>
          <h5>Adresa dostave</h5>
          <p>Kragujevac</p>
        </SMini>
      </>
    ),
  };
  return (
    <SDevice role="img" aria-label={label}>
      <SGlass aria-hidden="true">
        <SStatusBar>
          <span>9:41</span>
          <i />
          <svg viewBox="0 0 68 14">
            <path d="M0 9h3v4H0ZM5 7h3v6H5ZM10 4h3v9h-3ZM15 1h3v12h-3Z" />
            <path d="M32 13l-2.6-3.1a4 4 0 0 1 5.2 0ZM27.600 7.800a7 7 0 0 1 8.800 0l1.400-1.700a9.200 9.200 0 0 0-11.600 0ZM24.400 4a12 12 0 0 1 15.200 0L41 2.300a14.200 14.200 0 0 0-18 0Z" />
            <path
              fillRule="evenodd"
              d="M48 1h14a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H48a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3Zm0 1.200A1.800 1.800 0 0 0 46.200 4v6a1.800 1.800 0 0 0 1.800 1.800h14a1.800 1.800 0 0 0 1.800-1.800V4a1.800 1.800 0 0 0-1.800-1.800ZM48.500 3.500h11v7h-11ZM66.200 5v4q1.500-.6 1.500-2t-1.500-2Z"
            />
          </svg>
        </SStatusBar>
        <SScreen key={screen}>{screens[screen]}</SScreen>
        <STabs>
          {TABS.map((tab) => (
            <span key={tab.icon} data-on={tab.screen === screen}>
              <Icon name={tab.icon} size={25} />
            </span>
          ))}
        </STabs>
        <SHomeBar />
      </SGlass>
    </SDevice>
  );
};
