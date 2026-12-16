// Ganti password sendiri (Lainnya → Ganti password). Akun petugas baru dibuat lewat API agar akun
// contoh yang dipakai spec lain tidak berubah. Dua HP masuk dengan akun yang sama: HP A mengganti
// password, HP B dikeluarkan dan PIN-nya tidak berlaku lagi.
import path from 'node:path';

import { expect, test, type Browser, type Page } from '@playwright/test';

import { checkTargets } from './checks';

const SHOTS = path.resolve(import.meta.dirname, '../../../docs/screenshots');
const ADMIN = { identifier: 'admin.ktt01@contoh.test', password: 'contoh123' };
const OLD = 'password-awal-1';
const NEW = 'password-sendiri-2';

test.describe.configure({ mode: 'serial' });

async function phone(browser: Browser) {
  const context = await browser.newContext({
    viewport: { width: 360, height: 740 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  return { context, page: await context.newPage() };
}

async function login(page: Page, identifier: string, password: string) {
  await page.goto('/');
  await page.getByLabel('Email atau nomor HP').fill(identifier);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Masuk' }).click();
  await page.getByRole('button', { name: 'Lewati, pakai password saja' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Hari ini' })).toBeVisible();
}

test('ganti password: offline, password lama salah, berhasil, HP lain dikeluarkan', async ({
  browser,
  playwright,
  baseURL,
}) => {
  test.setTimeout(120_000);
  // Petugas baru di kelompok admin KTT-01, dengan password awal dari admin.
  const api = await playwright.request.newContext({ baseURL });
  expect((await api.post('/api/auth/login', { data: ADMIN })).ok()).toBe(true);
  const me = (await (await api.get('/api/auth/me')).json()) as { user: { locationId: string } };
  const phoneNumber = `0813${String(Date.now()).slice(-8)}`;
  const created = await api.post('/api/users', {
    data: {
      name: 'Petugas Ganti Password',
      phone: phoneNumber,
      role: 'inseminator',
      locationId: me.user.locationId,
      password: OLD,
    },
  });
  expect(created.status()).toBe(201);

  // HP B: masuk dan pasang PIN.
  const b = await phone(browser);
  await login(b.page, phoneNumber, OLD);
  await b.page.goto('/lainnya');
  await b.page.getByRole('button', { name: 'Pasang PIN' }).click();
  for (const d of '2468') await b.page.getByRole('button', { name: d, exact: true }).click();
  await b.page.getByRole('button', { name: 'Lanjut' }).click();
  for (const d of '2468') await b.page.getByRole('button', { name: d, exact: true }).click();
  await b.page.getByRole('button', { name: 'Simpan' }).click();
  await expect(b.page.getByText('PIN terpasang.', { exact: false }).first()).toBeVisible();

  // HP A: Lainnya → Ganti password.
  const a = await phone(browser);
  await login(a.page, phoneNumber, OLD);
  await a.page.goto('/lainnya');
  await a.page.getByRole('link', { name: 'Ganti password' }).click();
  await expect(a.page.getByRole('heading', { level: 1, name: 'Ganti password' })).toBeVisible();
  await checkTargets(a.page, 'ganti-password');

  // Tanpa sinyal: pesan jelas, tombol tidak bisa ditekan.
  await a.context.setOffline(true);
  await expect(a.page.getByText('Tidak ada sambungan ke server')).toBeVisible();
  await expect(a.page.getByRole('button', { name: 'Ganti password' })).toBeDisabled();
  await a.page.screenshot({ path: path.join(SHOTS, '8-ganti-password-offline.png') });
  await a.context.setOffline(false);
  await expect(a.page.getByRole('button', { name: 'Ganti password' })).toBeEnabled();

  // Password lama salah.
  await a.page.getByLabel('Password lama').fill('bukan-password-ini');
  await a.page.getByLabel(/^Password baru/).fill(NEW);
  await a.page.getByLabel('Ulangi password baru').fill(NEW);
  await a.page.getByRole('button', { name: 'Ganti password' }).click();
  await expect(a.page.getByText('Password lama salah.')).toBeVisible();
  await a.page.screenshot({ path: path.join(SHOTS, '8-ganti-password.png') });

  // Benar.
  await a.page.getByLabel('Password lama').fill(OLD);
  await a.page.getByRole('button', { name: 'Ganti password' }).click();
  await expect(a.page.getByText('Password sudah diganti.')).toBeVisible();
  await expect(a.page.getByText(/1 sesi di HP atau komputer lain sudah dikeluarkan/)).toBeVisible();
  await a.page.screenshot({ path: path.join(SHOTS, '8-ganti-password-berhasil.png') });
  // HP A tetap masuk.
  await a.page.goto('/lainnya');
  await expect(a.page.getByText('Semua catatan sudah terkirim.')).toBeVisible({ timeout: 15_000 });

  // HP B dibuka lagi: sinkron mendapat "password diganti" → PIN tidak berlaku, masuk lagi.
  await b.page.reload();
  await expect(b.page.getByText('Password akun ini sudah diganti.', { exact: false })).toBeVisible({
    timeout: 20_000,
  });
  await expect(b.page.getByRole('heading', { name: 'Masuk' })).toBeVisible();
  await expect(b.page.getByText('Masukkan PIN untuk membuka aplikasi.')).toHaveCount(0);
  await b.page.screenshot({ path: path.join(SHOTS, '8-ganti-password-hp-lain.png') });

  // Password lama ditolak, password baru diterima.
  await b.page.getByLabel('Email atau nomor HP').fill(phoneNumber);
  await b.page.getByLabel('Password', { exact: true }).fill(OLD);
  await b.page.getByRole('button', { name: 'Masuk' }).click();
  await expect(b.page.getByText(/password salah/i).first()).toBeVisible();
  await b.page.getByLabel('Password', { exact: true }).fill(NEW);
  await b.page.getByRole('button', { name: 'Masuk' }).click();
  await expect(b.page.getByRole('heading', { name: 'Pasang PIN?' })).toBeVisible();

  await a.context.close();
  await b.context.close();
});
