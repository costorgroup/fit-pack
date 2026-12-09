import { z } from 'zod';

/**
 * Client-side form schemas mirroring the API's validation rules. The API remains the source
 * of truth; these give immediate inline feedback in web and mobile forms.
 */
export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;

const email = z
  .string()
  .trim()
  .min(1, 'Unesite adresu e-pošte.')
  .email('Unesite ispravnu adresu e-pošte.')
  .max(254);
const newPassword = z
  .string()
  .min(PASSWORD_MIN, `Lozinka mora imati najmanje ${PASSWORD_MIN} karaktera.`)
  .max(PASSWORD_MAX, 'Lozinka je predugačka.');

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Unesite lozinku.').max(PASSWORD_MAX),
});

export const registerSchema = z.object({
  displayName: z.string().trim().max(120).optional(),
  email,
  password: newPassword,
  acceptTerms: z.literal(true, {
    error: 'Potrebna je saglasnost sa uslovima i politikom privatnosti.',
  }),
});

export const emailSchema = z.object({ email });

export const verifyCodeSchema = z.object({
  email,
  code: z.string().regex(/^\d{6}$/, 'Kod ima 6 cifara.'),
});

export const setPasswordSchema = z
  .object({ password: newPassword, confirm: z.string() })
  .refine((v) => v.password === v.confirm, {
    message: 'Lozinke se ne poklapaju.',
    path: ['confirm'],
  });

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Unesite trenutnu lozinku.'),
  newPassword,
});

export const profileStepSchema = z.object({
  displayName: z.string().trim().min(1, 'Unesite ime.').max(120),
  phone: z.string().trim().max(32).optional(),
});

export const addressSchema = z.object({
  label: z.string().trim().max(60).optional(),
  street: z.string().trim().min(2, 'Unesite ulicu.').max(160),
  houseNumber: z.string().trim().min(1, 'Unesite broj.').max(20),
  postalCode: z
    .string()
    .trim()
    .regex(/^(\d{5})?$/, 'Poštanski broj ima 5 cifara.')
    .optional(),
  entrance: z.string().trim().max(20).optional(),
  floor: z.string().trim().max(20).optional(),
  apartment: z.string().trim().max(20).optional(),
  intercom: z.string().trim().max(40).optional(),
  deliveryNotes: z.string().trim().max(500).optional(),
});

export const inviteStaffSchema = z.object({
  email,
  displayName: z.string().trim().max(120).optional(),
  roleCodes: z.array(z.string()).min(1, 'Izaberite bar jednu ulogu.'),
});

export type TLoginForm = z.infer<typeof loginSchema>;
export type TRegisterForm = z.infer<typeof registerSchema>;
export type TVerifyCodeForm = z.infer<typeof verifyCodeSchema>;
export type TSetPasswordForm = z.infer<typeof setPasswordSchema>;
export type TChangePasswordForm = z.infer<typeof changePasswordSchema>;
export type TProfileStepForm = z.infer<typeof profileStepSchema>;
export type TAddressForm = z.infer<typeof addressSchema>;
export type TInviteStaffForm = z.infer<typeof inviteStaffSchema>;
export type TEmailForm = z.infer<typeof emailSchema>;
