// Aturan password akun, dipakai server (ganti password, buat akun, atur ulang) dan form di HP.
import { z } from 'zod';

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 200;

/** Alasan di `error.details.reason` saat sesi berakhir karena password diganti. */
export const SESSION_REVOKED_REASON = 'password_changed';

export const newPasswordSchema = z
  .string()
  .min(MIN_PASSWORD_LENGTH, `Password minimal ${String(MIN_PASSWORD_LENGTH)} karakter.`)
  .max(MAX_PASSWORD_LENGTH, `Password paling panjang ${String(MAX_PASSWORD_LENGTH)} karakter.`);

/** Isi `POST /api/auth/password`. */
export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, 'Isi password lama.')
      .max(MAX_PASSWORD_LENGTH, 'Password lama salah.'),
    newPassword: newPasswordSchema,
  })
  .refine((v) => v.newPassword !== v.currentPassword, {
    path: ['newPassword'],
    error: 'Password baru harus berbeda dari password lama.',
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export interface ChangePasswordForm {
  currentPassword: string;
  newPassword: string;
  repeatPassword: string;
}

export type ChangePasswordErrors = Partial<Record<keyof ChangePasswordForm, string>>;

/** Periksa form ganti password sebelum dikirim: satu pesan per isian, kosong bila lolos. */
export function checkPasswordChange(form: ChangePasswordForm): ChangePasswordErrors {
  const errors: ChangePasswordErrors = {};
  const parsed = changePasswordSchema.safeParse({
    currentPassword: form.currentPassword,
    newPassword: form.newPassword,
  });
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof ChangePasswordForm;
      errors[key] ??= issue.message;
    }
  }
  if (form.repeatPassword !== form.newPassword) {
    errors.repeatPassword = form.repeatPassword
      ? 'Ulangan belum sama dengan password baru.'
      : 'Ulangi password baru.';
  }
  return errors;
}

/** Error 401 karena sesi diakhiri setelah password diganti (bukan sekadar sesi kedaluwarsa). */
export function isSessionRevoked(details: unknown): boolean {
  return (
    typeof details === 'object' &&
    details !== null &&
    (details as { reason?: unknown }).reason === SESSION_REVOKED_REASON
  );
}
