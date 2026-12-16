// Lainnya → Ganti password: validasi di HP, offline, password lama salah, berhasil.
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DataProvider, setPin, unlockApp } from '@/data';
import { createAppRouter } from '@/router';
import { createTestLayer, errorReply } from '@/test/data-fixtures';

type Layer = Awaited<ReturnType<typeof createTestLayer>>;

async function open(t: Layer) {
  unlockApp();
  const router = createAppRouter(createMemoryHistory({ initialEntries: ['/ganti-password'] }));
  render(
    <DataProvider layer={t} autoSync={false}>
      <RouterProvider router={router} />
    </DataProvider>,
  );
  await screen.findByLabelText('Password lama');
}

function fill(current: string, next: string, repeat = next) {
  fireEvent.change(screen.getByLabelText('Password lama'), { target: { value: current } });
  fireEvent.change(screen.getByLabelText(/^Password baru/), { target: { value: next } });
  fireEvent.change(screen.getByLabelText('Ulangi password baru'), { target: { value: repeat } });
  fireEvent.click(screen.getByRole('button', { name: 'Ganti password' }));
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Ganti password', () => {
  it('isian diperiksa dulu di HP: tidak ada kiriman ke server', async () => {
    const t = await createTestLayer('farmer');
    await open(t);
    fill('', 'pendek', 'lain');
    expect(await screen.findByText('Isi password lama.')).toBeInTheDocument();
    expect(screen.getByText('Password minimal 8 karakter.')).toBeInTheDocument();
    expect(screen.getByText('Ulangan belum sama dengan password baru.')).toBeInTheDocument();
    expect(screen.getByLabelText('Password lama')).toHaveAttribute('aria-invalid', 'true');
    expect(t.server.calls.filter((c) => c.path === '/api/auth/password')).toHaveLength(0);
  });

  it('offline: pesan jelas dan tombol nonaktif', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const t = await createTestLayer('inseminator');
    await open(t);
    expect(screen.getByText('Tidak ada sambungan ke server')).toBeInTheDocument();
    expect(screen.getByText(/butuh sambungan ke server pos IB/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ganti password' })).toBeDisabled();
  });

  it('server tidak terjangkau saat mengirim: pesan offline yang sama', async () => {
    const t = await createTestLayer('inseminator', () => 'network');
    await open(t);
    fill('password-lama', 'password-baru-1');
    expect(await screen.findByText('Tidak ada sambungan ke server')).toBeInTheDocument();
  });

  it('password lama salah: pesan di isian password lama', async () => {
    const t = await createTestLayer('group_admin', () => ({
      status: 400,
      body: {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Password lama salah.',
          details: { fieldErrors: { currentPassword: ['Password lama salah.'] } },
        },
      },
    }));
    await open(t);
    fill('bukan-ini', 'password-baru-1');
    expect(await screen.findByText('Password lama salah.')).toBeInTheDocument();
    expect(screen.getByLabelText('Password lama')).toHaveAttribute('aria-invalid', 'true');
  });

  it('terlalu banyak percobaan: pesan dari server', async () => {
    const t = await createTestLayer('group_admin', () =>
      errorReply(
        429,
        'TOO_MANY_REQUESTS',
        'Terlalu banyak percobaan ganti password. Coba lagi dalam 15 menit.',
      ),
    );
    await open(t);
    fill('salah-lagi', 'password-baru-1');
    expect(await screen.findByText('Terlalu banyak percobaan')).toBeInTheDocument();
    expect(screen.getByText(/Coba lagi dalam 15 menit/)).toBeInTheDocument();
  });

  it('berhasil: mengirim password lama + baru, memberi tahu sesi lain dan PIN HP ini', async () => {
    const t = await createTestLayer('agency_admin', () => ({
      status: 200,
      body: { endedSessions: 2 },
    }));
    await setPin(t.db, '2468');
    await open(t);
    fill('password-lama', 'password-baru-1');
    expect(await screen.findByText('Password sudah diganti.')).toBeInTheDocument();
    expect(
      screen.getByText(/2 sesi di HP atau komputer lain sudah dikeluarkan/),
    ).toBeInTheDocument();
    expect(await screen.findByText('PIN di HP ini tetap berlaku.')).toBeInTheDocument();
    const call = t.server.calls.find((c) => c.path === '/api/auth/password');
    expect(call).toMatchObject({
      method: 'POST',
      body: { currentPassword: 'password-lama', newPassword: 'password-baru-1' },
    });
    // Sesi HP ini tetap.
    expect(await t.db.getMeta('session')).toBeDefined();
  });
});
