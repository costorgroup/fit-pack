import { Icon } from '@fitpack/ui-web';
import { useState } from 'react';
import {
  SAnswer,
  SDot,
  SMarker,
  SScreenButton,
  SScreenItem,
  SScreens,
  SSection,
  SSectionButton,
  STree,
} from './tree-styles';
import type { TStepsTreeProps, TTreeScreen } from './types';

/** Sections of the setup; the open one lists its screens. Finished parts can be opened again. */
export const StepsTree = ({ sections, onNavigate }: TStepsTreeProps) => (
  <STree>
    {sections.map((section, i) => (
      <SSection key={section.key} $isDone={section.state === 'done'}>
        <SSectionButton
          type="button"
          disabled={!section.onOpen}
          aria-current={section.state === 'current' ? 'step' : undefined}
          onClick={() => {
            section.onOpen?.();
            onNavigate?.();
          }}
        >
          <SMarker $state={section.fill === 1 ? 'done' : section.state} aria-hidden="true">
            {section.fill === 1 ? <Icon name="check" size={16} strokeWidth={3} /> : i + 1}
          </SMarker>
          <span>
            <strong>{section.label}</strong>
            {section.answer && section.state !== 'current' && <SAnswer>{section.answer}</SAnswer>}
          </span>
        </SSectionButton>
        {section.state === 'current' && section.screens.length > 0 && (
          <ScreenList screens={section.screens} onNavigate={onNavigate} />
        )}
      </SSection>
    ))}
  </STree>
);

/** The open section's screens; one that an answer adds or removes moves in or out. */
const ScreenList = ({
  screens,
  onNavigate,
}: {
  screens: readonly TTreeScreen[];
  onNavigate?: () => void;
}) => {
  const [known, setKnown] = useState(screens);
  const [leaving, setLeaving] = useState<readonly { screen: TTreeScreen; after: number }[]>([]);
  if (known !== screens) {
    setKnown(screens);
    const has = (key: string) => screens.some((s) => s.key === key);
    const gone = known
      .map((screen, after) => ({ screen, after }))
      .filter(({ screen }) => !has(screen.key));
    setLeaving([...leaving.filter(({ screen }) => !has(screen.key)), ...gone]);
  }
  const shown = screens.map((screen) => ({ screen, isLeaving: false }));
  for (const { screen, after } of leaving) shown.splice(after, 0, { screen, isLeaving: true });

  return (
    <SScreens>
      {shown.map(({ screen, isLeaving }) => (
        <SScreenItem
          key={isLeaving ? `${screen.key}-leaving` : screen.key}
          data-leaving={isLeaving}
          aria-hidden={isLeaving || undefined}
          onAnimationEnd={
            isLeaving
              ? () => setLeaving((all) => all.filter((l) => l.screen.key !== screen.key))
              : undefined
          }
        >
          <div>
            <SScreenButton
              type="button"
              $state={screen.state}
              disabled={isLeaving || !screen.onOpen}
              aria-current={screen.state === 'current' ? 'true' : undefined}
              onClick={() => {
                screen.onOpen?.();
                onNavigate?.();
              }}
            >
              <SDot $state={screen.state} aria-hidden="true">
                {screen.state === 'done' && <Icon name="check" size={12} strokeWidth={3.5} />}
              </SDot>
              {screen.label}
            </SScreenButton>
          </div>
        </SScreenItem>
      ))}
    </SScreens>
  );
};
