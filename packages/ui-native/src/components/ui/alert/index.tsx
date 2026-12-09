import { SAlert, SMessage, STitle } from './styles';
import type { TAlertProps } from './types';

/** Status banner; errors/warnings are announced assertively by screen readers. */
export const Alert = ({ tone = 'info', title, message, action }: TAlertProps) => (
  <SAlert
    $tone={tone}
    accessibilityRole={tone === 'danger' || tone === 'warning' ? 'alert' : 'summary'}
    accessibilityLiveRegion={tone === 'danger' ? 'assertive' : 'polite'}
  >
    {title ? <STitle $tone={tone}>{title}</STitle> : null}
    {message ? <SMessage>{message}</SMessage> : null}
    {action}
  </SAlert>
);
