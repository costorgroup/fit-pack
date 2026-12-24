/** `tel:` address of a phone number written for people ("034 123 456"). */
export const telHref = (phone: string) => `tel:${phone.replace(/[^+\d]/g, '')}`;

/** Digits with the country code, as the chat apps want them; a local 0 means Serbia. */
const internationalDigits = (phone: string) =>
  phone.replace(/\D/g, '').replace(/^00/, '').replace(/^0/, '381');
export const viberHref = (phone: string) => `viber://chat?number=%2B${internationalDigits(phone)}`;
export const whatsappHref = (phone: string) => `https://wa.me/${internationalDigits(phone)}`;
