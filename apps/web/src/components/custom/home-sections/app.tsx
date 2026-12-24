'use client';

import { useEffect, useState } from 'react';
import { StoreButtons } from '../store-buttons';
import { useText } from '../locale-provider';
import { TEXT } from './data';
import { Phone } from './phone';
import { pickDishes } from './pick';
import { SApp, SAppCopy, SAppStage, SFeature, SHead, SInner } from './styles';
import type { TAppProps } from './types';

const TURN_MS = 4500;

/** The mobile app: three things it does, each with its screen on the phone. */
export const HomeApp = ({ menu, programs, companyName, appStoreUrl, playStoreUrl }: TAppProps) => {
  const text = useText(TEXT).app;
  const [index, setIndex] = useState(0);
  // The screens change by themselves until somebody picks one, and never with reduced motion.
  const [isPlaying, setIsPlaying] = useState(true);
  useEffect(() => {
    if (!isPlaying || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % text.features.length), TURN_MS);
    return () => clearInterval(timer);
  }, [isPlaying, text.features.length]);
  const feature = text.features[index]!;
  return (
    <SApp aria-labelledby="home-app">
      <SInner>
        <SAppCopy onMouseEnter={() => setIsPlaying(false)} onFocus={() => setIsPlaying(false)}>
          <SHead>
            <div>
              <h2 id="home-app">{text.title(companyName)}</h2>
              <p>{text.body}</p>
            </div>
          </SHead>
          <ul>
            {text.features.map((f, i) => (
              <li key={f.title}>
                <SFeature
                  type="button"
                  aria-pressed={i === index}
                  onClick={() => {
                    setIndex(i);
                    setIsPlaying(false);
                  }}
                >
                  <strong>{f.title}</strong>
                  <span>{f.body}</span>
                </SFeature>
              </li>
            ))}
          </ul>
          <StoreButtons appStoreUrl={appStoreUrl} playStoreUrl={playStoreUrl} />
        </SAppCopy>
        <SAppStage>
          <Phone
            screen={feature.screen}
            dishes={pickDishes(menu, programs[0]?.id)}
            label={text.picture(feature.title)}
          />
        </SAppStage>
      </SInner>
    </SApp>
  );
};
