// Uji end-to-end di viewport HP 360×740 terhadap server sungguhan berisi data contoh fiktif.
// Jalankan: pnpm e2e (dari root). Screenshot disimpan ke test-results/docs/; UPDATE_DOCS=1 menulis
// ke docs/screenshots/ dan docs/panduan/ (e2e/docs-output.ts).
import path from 'node:path';

import { defineConfig, type PlaywrightTestConfig } from '@playwright/test';

type WebServer = Extract<PlaywrightTestConfig['webServer'], unknown[]>[number];

import { FAKE_CAMERA_CODE, writeQrVideo } from './e2e/fake-camera.ts';
import { FRESH_ADMIN } from './e2e/fresh-admin.ts';

const SERVER_PORT = 3100;
const WEB_PORT = 5174;
/** Build produksi + service worker (project `pwa`). */
const PREVIEW_PORT = 5175;
/** Instalasi baru tanpa data contoh (project `fresh`): server + Vite sendiri. */
const FRESH_SERVER_PORT = 3101;
const FRESH_WEB_PORT = 5176;
/** E2E_ONLY_FRESH=1 (job CI) hanya menyalakan server project `fresh`. */
const ONLY_FRESH = process.env.E2E_ONLY_FRESH === '1';

// Kamera palsu (halaman Scan): QR berisi URL label agar parseQrCode ikut teruji.
const FAKE_VIDEO = path.resolve(import.meta.dirname, 'node_modules/.cache/ib-e2e/fake-camera.y4m');
writeQrVideo(FAKE_VIDEO, `https://ib.contoh.test/t/${FAKE_CAMERA_CODE}`);

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${String(WEB_PORT)}`,
    viewport: { width: 360, height: 740 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
    trace: 'off',
    launchOptions: {
      args: [
        '--use-fake-ui-for-media-stream',
        '--use-fake-device-for-media-stream',
        `--use-file-for-fake-video-capture=${FAKE_VIDEO}`,
      ],
    },
  },
  webServer: [
    {
      // Instalasi sungguhan: database kosong, hanya ADMIN_EMAIL/ADMIN_PASSWORD (tanpa seed/demo).
      command:
        "node -e \"for (const f of ['data/e2e-fresh.sqlite','data/e2e-fresh.sqlite-wal','data/e2e-fresh.sqlite-shm']) require('fs').rmSync(f,{force:true})\" && pnpm exec tsx src/index.ts",
      cwd: '../server',
      env: {
        DATABASE_URL: 'data/e2e-fresh.sqlite',
        PORT: String(FRESH_SERVER_PORT),
        COOKIE_SECURE: 'false',
        ADMIN_EMAIL: FRESH_ADMIN.email,
        ADMIN_PASSWORD: FRESH_ADMIN.password,
        REGION_NAME: 'Dinas Peternakan Kabupaten Baru',
        PUBLIC_URL: 'https://192.168.1.20',
        CERT_URL: 'http://192.168.1.20/sertifikat',
        DEMO_MODE: '',
        DEMO_DATA: '',
        FIRST_GROUP_NAME: '',
        FIRST_VILLAGE_NAME: '',
        BACKUP_DISABLED: '1',
      },
      url: `http://localhost:${String(FRESH_SERVER_PORT)}/api/health`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `pnpm exec vite --port ${String(FRESH_WEB_PORT)} --strictPort`,
      env: { VITE_API_PROXY_TARGET: `http://localhost:${String(FRESH_SERVER_PORT)}` },
      url: `http://localhost:${String(FRESH_WEB_PORT)}`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    ...(ONLY_FRESH ? [] : seededServers()),
  ],
  projects: [
    { name: 'hp', testIgnore: /(pwa|two-devices|fresh-install)\.spec\.ts/ },
    {
      name: 'pwa',
      testMatch: /(pwa|two-devices)\.spec\.ts/,
      use: { baseURL: `http://localhost:${String(PREVIEW_PORT)}`, serviceWorkers: 'allow' },
    },
    {
      name: 'fresh',
      testMatch: /fresh-install\.spec\.ts/,
      use: { baseURL: `http://localhost:${String(FRESH_WEB_PORT)}` },
    },
  ],
});

/** Server berisi data contoh (project `hp` dan `pwa`). */
function seededServers(): WebServer[] {
  return [
    {
      // Database khusus e2e, diisi ulang setiap kali agar hasilnya sama. Folder cadangan juga
      // dikosongkan: bila sudah berisi BACKUP_KEEP file, cadangan baru tidak menambah jumlahnya.
      command:
        "node -e \"require('fs').rmSync('data/e2e-backups',{recursive:true,force:true})\" && pnpm exec tsx src/db/migrate.ts && pnpm exec tsx src/db/seed.ts --reset && pnpm exec tsx src/index.ts",
      cwd: '../server',
      env: {
        DATABASE_URL: 'data/e2e.sqlite',
        PORT: String(SERVER_PORT),
        COOKIE_SECURE: 'false',
        // Halaman Pos IB (langkah 4.3): alamat contoh dan folder cadangan khusus e2e.
        PUBLIC_URL: 'https://192.168.1.10',
        BACKUP_DIR: 'data/e2e-backups',
      },
      url: `http://localhost:${String(SERVER_PORT)}/api/health`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `pnpm exec vite --port ${String(WEB_PORT)} --strictPort`,
      env: { VITE_API_PROXY_TARGET: `http://localhost:${String(SERVER_PORT)}` },
      url: `http://localhost:${String(WEB_PORT)}`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      // Service worker hanya ada di build produksi, bukan dev server.
      command: `pnpm exec vite build --outDir node_modules/.cache/ib-e2e/dist && pnpm exec vite preview --outDir node_modules/.cache/ib-e2e/dist --port ${String(PREVIEW_PORT)} --strictPort`,
      env: { VITE_API_PROXY_TARGET: `http://localhost:${String(SERVER_PORT)}` },
      url: `http://localhost:${String(PREVIEW_PORT)}`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ];
}
