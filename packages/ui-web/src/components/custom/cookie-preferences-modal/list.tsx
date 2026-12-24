'use client';

import {
  COOKIE_TECHNOLOGY_LABELS,
  formatCookieDuration,
  type TConsentCategory,
} from '@fitpack/contracts';
import { useState } from 'react';
import { useT } from '../../../providers/locale';
import { Icon } from '../../ui/icon';
import { Switch } from '../../ui/switch';
import { SCategory, SEmpty, SEntries, SEntry, SList, SToggle } from './styles';

const Entries = ({ category }: { category: TConsentCategory }) => {
  const t = useT();
  return category.definitions.length === 0 ? (
    <SEmpty>{t('cookies.noEntries')}</SEmpty>
  ) : (
    <SEntries>
      {category.definitions.map((d) => (
        <SEntry key={d.id}>
          <strong>
            {d.label} <code>{d.name}</code>
          </strong>
          <dl>
            <dt>{t('cookies.purpose')}</dt>
            <dd>{d.purpose}</dd>
            <dt>{t('cookies.provider')}</dt>
            <dd>{d.provider}</dd>
            <dt>{t('cookies.party')}</dt>
            <dd>{d.party === 'THIRD_PARTY' ? t('cookies.thirdParty') : t('cookies.firstParty')}</dd>
            <dt>{t('cookies.duration')}</dt>
            <dd>{formatCookieDuration(d.durationUnit, d.durationValue)}</dd>
            <dt>{t('cookies.type')}</dt>
            <dd>{COOKIE_TECHNOLOGY_LABELS[d.technology] ?? d.technology}</dd>
            {d.domain && (
              <>
                <dt>{t('cookies.domain')}</dt>
                <dd>{d.domain}</dd>
              </>
            )}
            {d.privacyPolicyUrl && (
              <>
                <dt>{t('cookies.providerPolicy')}</dt>
                <dd>
                  <a href={d.privacyPolicyUrl} target="_blank" rel="noopener noreferrer">
                    {new URL(d.privacyPolicyUrl).hostname}
                  </a>
                </dd>
              </>
            )}
          </dl>
        </SEntry>
      ))}
    </SEntries>
  );
};

export type TCookieCategoryListProps = {
  categories: readonly TConsentCategory[];
  /** Optional category key → switched on. */
  selection: Readonly<Record<string, boolean>>;
  onChange: (key: string, value: boolean) => void;
  disabled?: boolean;
};

/**
 * One switch per purpose (necessary always on, not changeable), each expandable to the
 * technologies behind it. Presentational: the preferences dialog and admin previews share it.
 */
export const CookieCategoryList = ({
  categories,
  selection,
  onChange,
  disabled = false,
}: TCookieCategoryListProps) => {
  const t = useT();
  const [expanded, setExpanded] = useState<string[]>([]);
  const toggle = (key: string) =>
    setExpanded((list) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]));
  return (
    <SList>
      {categories.map((category) => {
        const detailsId = `fp-consent-${category.key}`;
        const isOpen = expanded.includes(category.key);
        return (
          <SCategory key={category.key}>
            <Switch
              label={category.label}
              description={
                category.required
                  ? `${category.description} ${t('cookies.alwaysOnHint')}`
                  : category.description
              }
              checked={category.required || selection[category.key] === true}
              disabled={category.required || disabled}
              aria-readonly={category.required || undefined}
              onChange={(event) => onChange(category.key, event.target.checked)}
            />
            <SToggle
              type="button"
              aria-expanded={isOpen}
              aria-controls={detailsId}
              aria-label={t(isOpen ? 'cookies.hideDetails' : 'cookies.showDetails', {
                category: category.label,
              })}
              onClick={() => toggle(category.key)}
            >
              <Icon name="chevronRight" size={16} />
              {category.required ? `${t('cookies.alwaysOn')} · ` : ''}
              {t('cookies.entries', { count: category.definitions.length })}
            </SToggle>
            <div id={detailsId} hidden={!isOpen}>
              {isOpen && <Entries category={category} />}
            </div>
          </SCategory>
        );
      })}
    </SList>
  );
};
