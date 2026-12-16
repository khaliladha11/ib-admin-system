// Wilayah di HP (fitur Wilayah): tambah/ubah/hapus lewat outbox dengan aturan yang sama dengan server.
import { uuidv7, type Location, type UserRole } from '@ib/shared';
import { describe, expect, it } from 'vitest';

import { createTestLayer, DAY, sessionFor, TODAY } from '@/test/data-fixtures';

import { LocalValidationError } from './errors';
import { pendingEntries } from './outbox';

/** Dinas → kelompok fixture (KTT Contoh); sesi admin di `at`. */
async function setup(role: UserRole, at: 'agency' | 'group') {
  const t = await createTestLayer(role);
  const agency: Location = {
    ...t.location,
    id: uuidv7(TODAY - 900 * DAY),
    level: 'agency',
    name: 'Dinas Contoh',
    code: null,
  };
  await t.db.locations.add(agency);
  await t.db.locations.update(t.location.id, { parentId: agency.id });
  const session = sessionFor(role);
  session.user.locationId = at === 'agency' ? agency.id : t.location.id;
  await t.db.setMeta('session', session);
  return { ...t, agency, group: { ...t.location, parentId: agency.id } };
}

describe('repo wilayah', () => {
  it('admin dinas menambah kelompok dan desa; masuk outbox location.create', async () => {
    const t = await setup('agency_admin', 'agency');
    const group = await t.repo.createLocation({
      parentId: t.agency.id,
      level: 'group',
      name: ' KTT   Baru ',
      code: '',
    });
    expect(group).toMatchObject({ level: 'group', name: 'KTT Baru', code: null });
    const village = await t.repo.createLocation({
      parentId: group.id,
      level: 'village',
      name: 'Desa Baru',
    });
    expect(await t.db.locations.get(village.id)).toMatchObject({ parentId: group.id });
    const pending = await pendingEntries(t.db);
    expect(pending.map((e) => [e.kind, e.path])).toEqual([
      ['location.create', '/api/locations'],
      ['location.create', '/api/locations'],
    ]);
    expect(pending[0]?.body).toMatchObject({ id: group.id, level: 'group', name: 'KTT Baru' });
  });

  it('hierarki salah dan nama ganda ditolak di HP dengan kalimat jelas', async () => {
    const t = await setup('agency_admin', 'agency');
    await expect(
      t.repo.createLocation({ parentId: t.agency.id, level: 'village', name: 'Desa X' }),
    ).rejects.toThrow('Desa harus berada di bawah kelompok, bukan di bawah dinas.');
    await expect(
      t.repo.createLocation({ parentId: t.agency.id, level: 'group', name: 'ktt contoh' }),
    ).rejects.toThrow('sudah ada di tempat yang sama');
    await expect(
      t.repo.createLocation({ parentId: '', level: 'village', name: '' }),
    ).rejects.toMatchObject({
      issues: ['Pilih kelompok atau wilayah induk.', 'Nama wajib diisi.'],
    });
    expect(await pendingEntries(t.db)).toEqual([]);
  });

  it('admin kelompok hanya menambah desa di kelompoknya', async () => {
    const t = await setup('group_admin', 'group');
    await expect(
      t.repo.createLocation({ parentId: t.agency.id, level: 'group', name: 'KTT Liar' }),
    ).rejects.toBeInstanceOf(LocalValidationError);
    const desa = await t.repo.createLocation({
      parentId: t.group.id,
      level: 'village',
      name: 'Desa Kelompokku',
    });
    expect(desa.parentId).toBe(t.group.id);
    await expect(t.repo.updateLocation(t.group.id, { name: 'Ganti' })).rejects.toThrow(
      'Admin kelompok hanya bisa mengelola desa di kelompoknya.',
    );
  });

  it('ubah nama/kode mengirim kolom yang berubah saja', async () => {
    const t = await setup('agency_admin', 'agency');
    const updated = await t.repo.updateLocation(t.group.id, { name: 'KTT Contoh', code: 'KTT-01' });
    expect(updated.code).toBe('KTT-01');
    const [entry] = await pendingEntries(t.db);
    expect(entry).toMatchObject({
      kind: 'location.update',
      path: `/api/locations/${t.group.id}`,
      body: { code: 'KTT-01' },
    });
  });

  it('wilayah yang masih dipakai peternak tidak bisa dihapus; yang kosong bisa', async () => {
    const t = await setup('agency_admin', 'agency');
    const village = await t.repo.createLocation({
      parentId: t.group.id,
      level: 'village',
      name: 'Desa Terpakai',
    });
    await t.db.farmers.update(t.farmer.id, { locationId: village.id });
    await expect(t.repo.deleteLocation(village.id)).rejects.toThrow(
      'Masih dipakai 1 peternak. Pindahkan atau hapus dulu.',
    );
    await expect(t.repo.deleteLocation(t.group.id)).rejects.toThrow('1 desa di bawahnya');

    const empty = await t.repo.createLocation({
      parentId: t.group.id,
      level: 'village',
      name: 'Desa Kosong',
    });
    const deleted = await t.repo.deleteLocation(empty.id);
    expect(deleted.deletedAt).not.toBeNull();
    const last = (await pendingEntries(t.db)).at(-1);
    expect(last).toMatchObject({
      kind: 'location.delete',
      path: `/api/locations/${empty.id}/delete`,
    });
  });
});
