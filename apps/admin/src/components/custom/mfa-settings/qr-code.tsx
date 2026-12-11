'use client';

import { useMemo } from 'react';
import { encode } from 'uqr';
import { SQr } from './styles';

/**
 * QR code drawn in the browser from an otpauth:// link, so the secret never leaves the page
 * (no outside QR service). Always dark on white with a 4-module quiet zone: authenticator
 * scanners read that reliably, also when the admin uses the dark theme.
 */
export const QrCode = ({ value, label }: { value: string; label: string }) => {
  const { size, path } = useMemo(() => {
    const qr = encode(value, { ecc: 'M', border: 4 });
    let d = '';
    qr.data.forEach((row, y) =>
      row.forEach((dark, x) => {
        if (dark) d += `M${x} ${y}h1v1h-1z`;
      }),
    );
    return { size: qr.size, path: d };
  }, [value]);
  return (
    <SQr role="img" aria-label={label} viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges">
      <rect width={size} height={size} fill="#ffffff" />
      <path d={path} fill="#000000" />
    </SQr>
  );
};
