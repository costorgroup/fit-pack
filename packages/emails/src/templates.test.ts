import { describe, expect, it } from 'vitest';
import { passwordResetEmail, verificationEmail, orderConfirmedEmail } from './templates.js';

const brand = { companyName: 'FitPack', accentHex: '#278A58' };

describe('templates', () => {
  it('includes the link and the code in both HTML and text', () => {
    const email = verificationEmail(brand, {
      displayName: 'Ana',
      link: 'https://app.fitpack.rs/verify-email?token=abc',
      code: '123456',
      validHours: 24,
    });
    expect(email.subject).toBe('Potvrdite adresu e-pošte');
    expect(email.html).toContain('https://app.fitpack.rs/verify-email?token=abc');
    expect(email.text).toContain('123456');
  });

  it('states the reset link lifetime', () => {
    const email = passwordResetEmail(brand, { link: 'https://app.fitpack.rs/r', validMinutes: 60 });
    expect(email.text).toContain('60 minuta');
  });
});

describe('order emails', () => {
  it('confirms an order with the first day and payment method', () => {
    const mail = orderConfirmedEmail(
      { companyName: 'FitPack', accentHex: '#8CDF25' },
      {
        orderNumber: 'FP-000007',
        packageName: 'Trio',
        total: '22170.00',
        firstDate: '2026-11-30',
        cashOnDelivery: true,
        link: 'https://app.fitpack.rs/calendar',
      },
    );
    expect(mail.subject).toContain('FP-000007');
    expect(mail.text).toContain('30. 11. 2026.');
    expect(mail.text).toContain('gotovinom');
  });
});

describe('phase 7 notifications', () => {
  it('renders the meal reminder and failed delivery e-mails with escaped text', async () => {
    const { mealChoiceReminderEmail, deliveryFailedEmail } = await import('./templates.js');
    const reminder = mealChoiceReminderEmail(brand, {
      date: 'uto 1.12.',
      cutoff: 'ned 29.11. 14:00',
      link: 'https://app.example/calendar',
    });
    expect(reminder.subject).toContain('Izaberite obrok');
    expect(reminder.text).toContain('ned 29.11. 14:00');
    const failed = deliveryFailedEmail(brand, {
      date: 'pon 30.11.',
      window: '18:00–20:00',
      reason: '<b>x</b>',
      link: 'https://app.example/deliveries',
    });
    expect(failed.html).not.toContain('<b>x</b>');
  });

  it('renders the renewal reminder with prices, the deadline and a price change', async () => {
    const { renewalReminderEmail } = await import('./templates.js');
    const e = renewalReminderEmail(brand, {
      packageName: 'Trio',
      lastDate: 'pet 4.12.',
      orderBy: 'sre 2.12. 12:00',
      prices: ['7 dana: 4.200,00 RSD', '21 dan: 11.880,00 RSD'],
      priceChange: 'Cena vašeg paketa je promenjena: bila je 4.000,00 RSD, sada je 4.200,00 RSD.',
      lastCall: true,
      trial: false,
      link: 'https://app.example/renew?subscription=1',
    });
    expect(e.subject).toContain('Poslednji dan za obnovu');
    expect(e.text).toContain('sre 2.12. 12:00');
    expect(e.text).toContain('bila je 4.000,00 RSD');
    expect(e.text).toContain('po ceni važećoj u trenutku obnove');
  });

  it('renders a support answer paragraph by paragraph, escaped', async () => {
    const { supportReplyEmail } = await import('./templates.js');
    const e = supportReplyEmail(brand, {
      number: 1042,
      text: 'Poštovani,\n\nsutra stiže nova kutija. <b>Hvala</b>',
      link: 'https://app.example/support',
    });
    expect(e.subject).toContain('S-1042');
    expect(e.text).toContain('sutra stiže nova kutija');
    expect(e.html).not.toContain('<b>Hvala</b>');
  });

  it('renders the security notices with their actions', async () => {
    const { newDeviceSignInEmail, accountLockedEmail } = await import('./templates.js');
    const device = newDeviceSignInEmail(brand, {
      device: 'Chrome na Windows-u',
      when: 'uto 16.12. 10:05',
      notMeLink: 'https://app.example/not-me?token=x',
    });
    expect(device.subject).toContain('Nova prijava');
    expect(device.text).toContain('Chrome na Windows-u');
    expect(device.text).toContain('https://app.example/not-me?token=x');
    const locked = accountLockedEmail(brand, {
      minutes: 15,
      resetLink: 'https://app.example/forgot-password',
    });
    expect(locked.text).toContain('15 minuta');
  });

  it('renders an announcement paragraph by paragraph', async () => {
    const { announcementEmail } = await import('./templates.js');
    const e = announcementEmail(brand, {
      title: 'Održavanje u nedelju',
      body: 'Od 02 do 04 h aplikacija neće raditi.\n\nPorudžbine i dostave idu po planu.',
      link: 'https://app.example/notifications',
    });
    expect(e.subject).toContain('Održavanje u nedelju');
    expect(e.text).toContain('Porudžbine i dostave idu po planu.');
  });

  it('renders the on-the-way notice with the estimated range', async () => {
    const { deliveryOnTheWayEmail } = await import('./templates.js');
    const e = deliveryOnTheWayEmail(brand, {
      date: 'pon 30.11.',
      range: '18:35–19:05',
      window: '18:00–20:00',
      link: 'https://app.example/deliveries',
    });
    expect(e.subject).toContain('na putu');
    expect(e.text).toContain('18:35–19:05');
    expect(e.text).toContain('18:00–20:00');
  });
});
