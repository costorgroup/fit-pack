import { useTheme } from '@emotion/react';
import { ICON_PATHS, type TIconName } from '@fitpack/theme';
import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { Pressable, Switch } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import {
  SCard,
  SDetail,
  SDivider,
  SLabel,
  SLabels,
  SNote,
  SRow,
  SSearch,
  SSearchInput,
  SSection,
  SSectionTitle,
  STile,
  SValue,
} from './styles';
import type { TSettingsRowProps } from './types';

export const SettingsIcon = ({
  name,
  color,
  size = 18,
}: {
  name: TIconName;
  color: string;
  size?: number;
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessibilityElementsHidden>
    <Path
      d={ICON_PATHS[name]}
      stroke={color}
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

/** A titled group of settings (title in small caps above the card). */
export const SettingsSection = ({ title, children }: { title?: string; children: ReactNode }) => (
  <SSection>
    {title ? <SSectionTitle accessibilityRole="header">{title.toUpperCase()}</SSectionTitle> : null}
    {children}
  </SSection>
);

/** Rounded card; rows inside it get hairline dividers between them. */
export const SettingsCard = ({ children }: { children: ReactNode }) => {
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <SCard>
      {rows.map((row, i) => (
        <Fragment key={row.key ?? i}>
          {i > 0 ? <SDivider /> : null}
          {row}
        </Fragment>
      ))}
    </SCard>
  );
};

export const SettingsNote = ({ children }: { children: ReactNode }) => <SNote>{children}</SNote>;

/** Icon tile, label (and detail), optional value, then a chevron when it opens something. */
export const SettingsRow = ({
  icon,
  label,
  detail,
  value,
  onPress,
  danger = false,
  trailing,
}: TSettingsRowProps) => {
  const theme = useTheme();
  const content = (
    <SRow>
      <STile danger={danger}>
        <SettingsIcon
          name={icon}
          color={danger ? theme.colors.danger.text : theme.colors.text.secondary}
        />
      </STile>
      <SLabels>
        <SLabel danger={danger} numberOfLines={1}>
          {label}
        </SLabel>
        {detail ? <SDetail numberOfLines={3}>{detail}</SDetail> : null}
      </SLabels>
      {value ? <SValue numberOfLines={1}>{value}</SValue> : null}
      {trailing ??
        (onPress && !danger ? (
          <SettingsIcon name="chevronRight" color={theme.colors.text.muted} />
        ) : null)}
    </SRow>
  );
  if (!onPress) return content;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}: ${value}` : label}
      accessibilityHint={detail}
      style={({ pressed }) =>
        pressed ? { backgroundColor: theme.colors.surface.secondary } : null
      }
    >
      {content}
    </Pressable>
  );
};

export const SettingsToggleRow = ({
  icon,
  label,
  detail,
  value,
  onChange,
  disabled,
}: {
  icon: TIconName;
  label: string;
  detail?: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) => {
  const theme = useTheme();
  return (
    <SettingsRow
      icon={icon}
      label={label}
      detail={detail}
      trailing={
        <Switch
          value={value}
          onValueChange={onChange}
          disabled={disabled}
          trackColor={{ true: theme.colors.accent.strong, false: theme.colors.border.strong }}
          thumbColor={theme.colors.surface.primary}
          accessibilityLabel={label}
        />
      }
    />
  );
};

export const SettingsSearch = ({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) => {
  const theme = useTheme();
  return (
    <SSearch>
      <SettingsIcon name="search" color={theme.colors.text.muted} size={20} />
      <SSearchInput
        value={value}
        onChangeText={onChange}
        placeholder="Pretraži podešavanja"
        placeholderTextColor={theme.colors.text.muted}
        returnKeyType="search"
        autoCorrect={false}
        clearButtonMode="while-editing"
        accessibilityLabel="Pretraži podešavanja"
      />
    </SSearch>
  );
};
