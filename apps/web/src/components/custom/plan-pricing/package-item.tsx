import type { TIllustrationName } from '@fitpack/theme';
import { Badge, FoodIllustration, Icon } from '@fitpack/ui-web';
import { formatRsd } from '@fitpack/utils';
import { useText } from '../locale-provider';
import { TEXT, type TPlanText } from './data';
import { SAmount, SContent, SItem, SMuted, SPicture, SPrice } from './styles';
import type { TPackageItemProps } from './types';

/** One amount, or "od …" where delivery modes or the chosen meals change the price. */
const priceText = (amounts: string[], text: TPlanText) => {
  const [lowest, ...rest] = [...new Set(amounts)].sort((a, b) =>
    a.localeCompare(b, 'en', { numeric: true }),
  );
  if (!lowest) return '—';
  return rest.length ? text.from(formatRsd(lowest)) : formatRsd(lowest);
};

const PICTURES: Record<string, TIllustrationName> = {
  '1': 'gift',
  '5-5': 'salad',
  '7-7': 'bowl',
  '15-5': 'cloche',
  '21-7': 'boxes',
};

/** A package as one row that leads to sign-up. */
export const PackageItem = ({ item, savings, registerUrl }: TPackageItemProps) => {
  const text = useText(TEXT);
  return (
    <SItem {...(registerUrl ? { as: 'a' as const, href: registerUrl } : {})}>
      <SPicture>
        <FoodIllustration name={PICTURES[item.key] ?? 'calendar'} size={32} />
      </SPicture>
      <SContent>
        <div>
          <h3>{item.title}</h3>
          <SMuted>{item.description}</SMuted>
        </div>
        <SPrice>
          <SAmount>
            {savings && <s aria-label={text.separately}>{formatRsd(savings.separately)}</s>}
            <strong>
              {priceText(
                item.prices.map((p) => p.grossAmount),
                text,
              )}
            </strong>
          </SAmount>
          {savings && (
            <>
              <Badge tone="highlight">−{savings.percent}%</Badge>
              <b>{text.save(formatRsd(savings.saved))}</b>
            </>
          )}
          {item.key !== '1' && (
            <small>
              {text.perDay(
                priceText(
                  item.prices.map((p) => p.perDay),
                  text,
                ),
              )}
            </small>
          )}
        </SPrice>
      </SContent>
      {registerUrl && <Icon name="chevronRight" size={22} />}
    </SItem>
  );
};
