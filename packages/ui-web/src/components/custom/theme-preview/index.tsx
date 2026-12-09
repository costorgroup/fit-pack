import { SBar, SBody, SCard, SChrome, SContent, SFrame, SRail, SSubNav, SWindow } from './styles';
import type { TThemePreviewColors, TThemePreviewProps } from './types';

const Window = ({ colors, split }: { colors: TThemePreviewColors; split?: boolean }) => (
  <SWindow $colors={colors} $split={split}>
    <SChrome>
      <span />
      <span />
      <span />
    </SChrome>
    <SBody>
      <SRail>
        <i />
        <i />
        <i />
      </SRail>
      <SSubNav>
        <SBar $width={90} />
        <SBar $width={70} $accent />
        <SBar $width={80} />
      </SSubNav>
      <SContent>
        <SBar $width={55} />
        <SBar $width={80} />
        <SCard />
      </SContent>
    </SBody>
  </SWindow>
);

/** Miniature of the dashboard in a given color scheme (decorative). */
export const ThemePreview = ({ colors, split, className }: TThemePreviewProps) => (
  <SFrame className={className} aria-hidden="true">
    <Window colors={colors} />
    {split && <Window colors={split} split />}
  </SFrame>
);

ThemePreview.displayName = 'ThemePreview';
