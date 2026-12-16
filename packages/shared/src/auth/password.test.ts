import { describe, expect, it } from 'vitest';

import {
  changePasswordSchema,
  checkPasswordChange,
  isSessionRevoked,
  MIN_PASSWORD_LENGTH,
  SESSION_REVOKED_REASON,
} from './password';

const ok = { currentPassword: 'lama-123', newPassword: 'baru-12345', repeatPassword: 'baru-12345' };

describe('checkPasswordChange', () => {
  it('lolos bila semua isian benar', () => {
    expect(checkPasswordChange(ok)).toEqual({});
  });

  it('password lama wajib diisi', () => {
    expect(checkPasswordChange({ ...ok, currentPassword: '' })).toEqual({
      currentPassword: 'Isi password lama.',
    });
  });

  it(`password baru minimal ${String(MIN_PASSWORD_LENGTH)} karakter`, () => {
    expect(
      checkPasswordChange({ ...ok, newPassword: 'pendek7', repeatPassword: 'pendek7' }),
    ).toEqual({ newPassword: 'Password minimal 8 karakter.' });
    expect(
      checkPasswordChange({ ...ok, newPassword: '12345678', repeatPassword: '12345678' }),
    ).toEqual({});
  });

  it('password baru harus berbeda dari yang lama', () => {
    expect(
      checkPasswordChange({
        currentPassword: 'sama-1234',
        newPassword: 'sama-1234',
        repeatPassword: 'sama-1234',
      }),
    ).toEqual({ newPassword: 'Password baru harus berbeda dari password lama.' });
  });

  it('ulangan harus sama', () => {
    expect(checkPasswordChange({ ...ok, repeatPassword: 'baru-1234' })).toEqual({
      repeatPassword: 'Ulangan belum sama dengan password baru.',
    });
    expect(checkPasswordChange({ ...ok, repeatPassword: '' })).toEqual({
      repeatPassword: 'Ulangi password baru.',
    });
  });

  it('beberapa kesalahan sekaligus, satu pesan per isian', () => {
    expect(
      checkPasswordChange({ currentPassword: '', newPassword: 'abc', repeatPassword: 'abd' }),
    ).toEqual({
      currentPassword: 'Isi password lama.',
      newPassword: 'Password minimal 8 karakter.',
      repeatPassword: 'Ulangan belum sama dengan password baru.',
    });
  });
});

describe('changePasswordSchema', () => {
  it('menolak isian lain yang tidak dikenal tetap aman (hanya dua kolom dipakai)', () => {
    const parsed = changePasswordSchema.parse({
      currentPassword: 'lama-123',
      newPassword: 'baru-12345',
      role: 'agency_admin',
    });
    expect(parsed).toEqual({ currentPassword: 'lama-123', newPassword: 'baru-12345' });
  });
});

describe('isSessionRevoked', () => {
  it('mengenali alasan sesi diakhiri karena password diganti', () => {
    expect(isSessionRevoked({ reason: SESSION_REVOKED_REASON })).toBe(true);
    expect(isSessionRevoked({ reason: 'lain' })).toBe(false);
    expect(isSessionRevoked(undefined)).toBe(false);
    expect(isSessionRevoked('password_changed')).toBe(false);
  });
});
