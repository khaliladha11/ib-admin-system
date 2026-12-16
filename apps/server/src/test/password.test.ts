// Ganti password sendiri: POST /api/auth/password.
import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';

import { auditLogs } from '../db/schema';
import { SEED_PASSWORD } from '../db/seed';
import { ACCOUNTS, createHarness, type Account } from './api-harness';

const NEW_PASSWORD = 'password-baru-123';

/** Masuk sebagai akun yang sama dari "perangkat" lain: cookie sesi terpisah. */
async function loginFresh(
  h: Awaited<ReturnType<typeof createHarness>>,
  account: Account,
  password = SEED_PASSWORD,
) {
  const res = await h.request('POST', '/api/auth/login', {
    body: { identifier: ACCOUNTS[account], password },
  });
  return { status: res.status, cookie: res.headers.get('set-cookie')?.split(';')[0] ?? '' };
}

describe('POST /api/auth/password', () => {
  it('semua peran bisa mengganti password sendiri; sesi lain berakhir, sesi ini tetap', async () => {
    for (const account of ['agencyAdmin', 'groupAdmin1', 'andi', 'suparman'] as const) {
      const h = await createHarness();
      const here = await loginFresh(h, account);
      const other = await loginFresh(h, account);
      expect(here.status).toBe(200);

      const res = await h.request('POST', '/api/auth/password', {
        cookie: here.cookie,
        body: { currentPassword: SEED_PASSWORD, newPassword: NEW_PASSWORD },
      });
      expect(res.status, account).toBe(200);
      expect(res.body).toEqual({ endedSessions: 1 });

      // Sesi ini tetap berlaku.
      expect((await h.request('GET', '/api/auth/me', { cookie: here.cookie })).status).toBe(200);
      // Sesi lain: 401 dengan alasan agar HP itu meminta masuk lagi (dan PIN-nya tidak berlaku).
      const kicked = await h.request('GET', '/api/auth/me', { cookie: other.cookie });
      expect(kicked.status).toBe(401);
      expect(kicked.body.error.details).toEqual({ reason: 'password_changed' });
      expect(kicked.body.error.message).toMatch(/Password akun ini sudah diganti/);

      // Password lama tidak bisa dipakai lagi, password baru bisa.
      expect((await loginFresh(h, account)).status).toBe(401);
      expect((await loginFresh(h, account, NEW_PASSWORD)).status).toBe(200);
    }
  });

  it('password lama salah → 400 dengan pesan di isian password lama; password tidak berubah', async () => {
    const h = await createHarness();
    const andi = await h.as('andi');
    const res = await andi.post('/api/auth/password', {
      currentPassword: 'bukan-ini',
      newPassword: NEW_PASSWORD,
    });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Password lama salah.');
    expect(res.body.error.details.fieldErrors).toEqual({
      currentPassword: ['Password lama salah.'],
    });
    expect((await loginFresh(h, 'andi')).status).toBe(200);
  });

  it('validasi: password baru minimal 8 karakter dan berbeda dari yang lama', async () => {
    const h = await createHarness();
    const andi = await h.as('andi');
    const short = await andi.post('/api/auth/password', {
      currentPassword: SEED_PASSWORD,
      newPassword: 'pendek',
    });
    expect(short.status).toBe(400);
    expect(short.body.error.message).toBe('Password minimal 8 karakter.');

    const same = await andi.post('/api/auth/password', {
      currentPassword: SEED_PASSWORD,
      newPassword: SEED_PASSWORD,
    });
    expect(same.status).toBe(400);
    expect(same.body.error.message).toBe('Password baru harus berbeda dari password lama.');
  });

  it('belum masuk → 401', async () => {
    const h = await createHarness();
    const res = await h.request('POST', '/api/auth/password', {
      body: { currentPassword: SEED_PASSWORD, newPassword: NEW_PASSWORD },
    });
    expect(res.status).toBe(401);
    expect(res.body.error.details).toBeUndefined();
  });

  it('5× password lama salah → 429 dengan Retry-After, password benar pun ditolak sampai kunci lewat', async () => {
    const h = await createHarness({ loginMaxAttempts: 5, loginLockMinutes: 15 });
    const andi = await h.as('andi');
    for (let i = 0; i < 5; i++) {
      const res = await andi.post('/api/auth/password', {
        currentPassword: `salah-${String(i)}`,
        newPassword: NEW_PASSWORD,
      });
      expect(res.status).toBe(400);
    }
    const blocked = await andi.post('/api/auth/password', {
      currentPassword: SEED_PASSWORD,
      newPassword: NEW_PASSWORD,
    });
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('retry-after')).toBe('900');
    expect(blocked.body.error.message).toMatch(/Terlalu banyak percobaan ganti password/);

    // Hitungannya per akun: pengguna lain tidak ikut terkunci.
    const rina = await h.as('rina');
    const ok = await rina.post('/api/auth/password', {
      currentPassword: SEED_PASSWORD,
      newPassword: NEW_PASSWORD,
    });
    expect(ok.status).toBe(200);
  });

  it('tercatat di log audit tanpa isi password', async () => {
    const h = await createHarness();
    const andi = await h.as('andi');
    await andi.post('/api/auth/password', {
      currentPassword: SEED_PASSWORD,
      newPassword: NEW_PASSWORD,
    });
    const id = h.userId('andi');
    const rows = h.db.select().from(auditLogs).where(eq(auditLogs.rowId, id)).all();
    const row = rows.at(-1);
    expect(row?.action).toBe('update');
    expect(JSON.stringify(row)).not.toContain(NEW_PASSWORD);
    expect(JSON.stringify(row)).not.toContain(SEED_PASSWORD);
    expect(JSON.stringify(row)).toContain('passwordChanged');
  });

  it('atur ulang oleh admin juga mengakhiri sesi dengan alasan yang sama', async () => {
    const h = await createHarness();
    const andi = await loginFresh(h, 'andi');
    const admin = await h.as('agencyAdmin');
    const reset = await admin.post(`/api/users/${h.userId('andi')}/password`, {
      password: NEW_PASSWORD,
    });
    expect(reset.status).toBe(204);
    const kicked = await h.request('GET', '/api/auth/me', { cookie: andi.cookie });
    expect(kicked.status).toBe(401);
    expect(kicked.body.error.details).toEqual({ reason: 'password_changed' });
  });
});
