// /api/locations: hierarki dinas → kelompok → desa, otorisasi per peran, hapus yang dijaga,
// audit log, idempoten (kirim ulang dari outbox), dan ikut sinkron ke HP.
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { auditLogs, locations } from '../db/schema';
import { createHarness, type Harness } from './api-harness';

let h: Harness;
beforeAll(async () => {
  h = await createHarness();
});
afterAll(() => {
  h.close();
});

const byCode = (code: string) => {
  const l = h.seed.locations.find((x) => x.code === code);
  if (!l) throw new Error(code);
  return l;
};
const agency = () => byCode('DPK-01');

describe('tambah wilayah', () => {
  it('admin dinas menambah kelompok lalu desa di bawahnya; tercatat di audit', async () => {
    const admin = await h.as('agencyAdmin');
    const group = await admin.post('/api/locations', {
      parentId: agency().id,
      level: 'group',
      name: '  KTT   Harapan ',
      code: 'KTT-09',
    });
    expect(group.status).toBe(201);
    expect(group.body).toMatchObject({ level: 'group', name: 'KTT Harapan', code: 'KTT-09' });

    const village = await admin.post('/api/locations', {
      parentId: group.body.id,
      level: 'village',
      name: 'Desa Harapan',
      code: '',
    });
    expect(village.status).toBe(201);
    expect(village.body).toMatchObject({ parentId: group.body.id, code: null });

    const log = h.db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.tableName, 'locations'), eq(auditLogs.rowId, group.body.id)))
      .all();
    expect(log).toMatchObject([{ action: 'insert', after: { name: 'KTT Harapan' } }]);
  });

  it('hierarki salah, nama ganda, kode ganda, dan dinas baru ditolak dengan kalimat jelas', async () => {
    const admin = await h.as('agencyAdmin');
    const desaDiDinas = await admin.post('/api/locations', {
      parentId: agency().id,
      level: 'village',
      name: 'Desa Nyasar',
    });
    expect(desaDiDinas.status).toBe(400);
    expect(desaDiDinas.body.error.message).toBe(
      'Desa harus berada di bawah kelompok, bukan di bawah dinas.',
    );

    const ganda = await admin.post('/api/locations', {
      parentId: byCode('KTT-01').id,
      level: 'village',
      name: 'desa sukamaju',
    });
    expect(ganda.status).toBe(400);
    expect(ganda.body.error.message).toContain('sudah ada di tempat yang sama');

    const kode = await admin.post('/api/locations', {
      parentId: byCode('KTT-01').id,
      level: 'village',
      name: 'Desa Kode',
      code: 'DS-01',
    });
    expect(kode.body.error.message).toBe('Kode "DS-01" sudah dipakai wilayah lain.');

    const dinas = await admin.post('/api/locations', {
      parentId: agency().id,
      level: 'agency',
      name: 'Dinas Kedua',
    });
    expect(dinas.status).toBe(400);
    expect(dinas.body.error.message).not.toMatch(/Invalid|expected/);
  });

  it('validasi teknis dijawab dengan kalimat Bahasa Indonesia, bukan "parentId: Invalid UUID"', async () => {
    const admin = await h.as('agencyAdmin');
    const res = await admin.post('/api/locations', { parentId: '', level: 'village', name: '' });
    expect(res.status).toBe(400);
    expect(res.body.error.details.messages).toEqual([
      'Pilih kelompok atau wilayah induk.',
      'Nama wajib diisi.',
    ]);
    expect(res.body.error.message).toBe('Pilih kelompok atau wilayah induk. Nama wajib diisi.');
  });

  it('admin kelompok hanya menambah desa di kelompoknya sendiri', async () => {
    const ktt1 = await h.as('groupAdmin1');
    const ok = await ktt1.post('/api/locations', {
      parentId: byCode('KTT-01').id,
      level: 'village',
      name: 'Desa Baru KTT-01',
    });
    expect(ok.status).toBe(201);

    const kelompok = await ktt1.post('/api/locations', {
      parentId: agency().id,
      level: 'group',
      name: 'KTT Liar',
    });
    expect(kelompok.status).toBe(403);

    const lain = await ktt1.post('/api/locations', {
      parentId: byCode('KTT-02').id,
      level: 'village',
      name: 'Desa Tetangga',
    });
    expect(lain.status).toBe(403);
  });

  it('petugas dan peternak tidak bisa menambah wilayah', async () => {
    for (const account of ['andi', 'suparman'] as const) {
      const client = await h.as(account);
      const res = await client.post('/api/locations', {
        parentId: byCode('KTT-01').id,
        level: 'village',
        name: `Desa ${account}`,
      });
      expect(res.status).toBe(403);
    }
  });

  it('kirim ulang dengan id yang sama dianggap sudah tersimpan', async () => {
    const admin = await h.as('agencyAdmin');
    const body = {
      id: h.newId(),
      parentId: byCode('KTT-02').id,
      level: 'village',
      name: 'Desa Ulang',
    };
    expect((await admin.post('/api/locations', body)).status).toBe(201);
    const again = await admin.post('/api/locations', body);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('ALREADY_EXISTS');
  });
});

describe('ubah dan hapus wilayah', () => {
  it('ubah nama/kode; tingkat dan induk tetap; tercatat di audit', async () => {
    const admin = await h.as('agencyAdmin');
    const created = await admin.post('/api/locations', {
      parentId: byCode('KTT-01').id,
      level: 'village',
      name: 'Desa Salah Ketik',
    });
    const res = await admin.patch(`/api/locations/${created.body.id as string}`, {
      name: 'Desa Benar',
      code: 'DS-77',
      level: 'group',
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ name: 'Desa Benar', code: 'DS-77', level: 'village' });
    const log = h.db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.rowId, created.body.id), eq(auditLogs.action, 'update')))
      .all();
    expect(log).toMatchObject([
      {
        before: { name: 'Desa Salah Ketik', code: null },
        after: { name: 'Desa Benar', code: 'DS-77' },
      },
    ]);
  });

  it('admin kelompok tidak bisa mengubah kelompoknya sendiri atau desa kelompok lain', async () => {
    const ktt1 = await h.as('groupAdmin1');
    expect((await ktt1.patch(`/api/locations/${byCode('KTT-01').id}`, { name: 'X' })).status).toBe(
      403,
    );
    expect((await ktt1.patch(`/api/locations/${byCode('DS-03').id}`, { name: 'X' })).status).toBe(
      404,
    );
    expect(
      (await ktt1.patch(`/api/locations/${byCode('DS-02').id}`, { code: 'DS-02B' })).status,
    ).toBe(200);
  });

  it('lokasi yang masih dipakai peternak/pengguna/desa tidak bisa dihapus', async () => {
    const admin = await h.as('agencyAdmin');
    const desa = await admin.post(`/api/locations/${byCode('DS-01').id}/delete`);
    expect(desa.status).toBe(409);
    expect(desa.body.error.message).toMatch(/^Masih dipakai \d+ peternak/);
    const kelompok = await admin.post(`/api/locations/${byCode('KTT-01').id}/delete`);
    expect(kelompok.status).toBe(409);
    expect(kelompok.body.error.message).toContain('desa di bawahnya');
  });

  it('lokasi kosong bisa dihapus (soft delete), kirim ulang tetap 200, lalu hilang dari daftar', async () => {
    const admin = await h.as('agencyAdmin');
    const created = await admin.post('/api/locations', {
      parentId: byCode('KTT-02').id,
      level: 'village',
      name: 'Desa Dihapus',
    });
    const id = created.body.id as string;
    const first = await admin.post(`/api/locations/${id}/delete`);
    expect(first.status).toBe(200);
    expect(first.body.deletedAt).not.toBeNull();
    expect((await admin.post(`/api/locations/${id}/delete`)).status).toBe(200);
    const list = await admin.get('/api/locations');
    expect(list.body.items.some((l: { id: string }) => l.id === id)).toBe(false);
    const row = h.db.select().from(locations).where(eq(locations.id, id)).get();
    expect(row?.deletedAt).not.toBeNull();
    // Nama desa yang sudah dihapus boleh dipakai lagi.
    const reuse = await admin.post('/api/locations', {
      parentId: byCode('KTT-02').id,
      level: 'village',
      name: 'Desa Dihapus',
    });
    expect(reuse.status).toBe(201);
  });
});

describe('sinkron', () => {
  it('push location.create/update/delete lewat daftar putih, lalu terlihat di pull HP lain', async () => {
    const admin = await h.as('agencyAdmin');
    const before = await h.pullAll('groupAdmin2');
    const id = h.newId();
    const push = await admin.post('/api/sync/push', {
      changes: [
        {
          id: h.newId(),
          at: h.now(),
          kind: 'location.create',
          method: 'POST',
          path: '/api/locations',
          body: { id, parentId: byCode('KTT-02').id, level: 'village', name: 'Desa Offline' },
          rowId: id,
        },
        {
          id: h.newId(),
          at: h.now(),
          kind: 'location.update',
          method: 'PATCH',
          path: `/api/locations/${id}`,
          body: { code: 'DS-88' },
          rowId: id,
        },
      ],
    });
    expect(push.body.results).toMatchObject([{ result: 'applied' }, { result: 'applied' }]);

    const after = await h.pullAll('groupAdmin2', { cursor: before.cursor, scope: before.scope });
    // Desa baru di wilayah admin KTT-02 mengubah cakupannya, jadi pull bisa dimulai ulang (reset).
    expect(after.rows.locations?.find((l) => l.id === id)).toMatchObject({
      name: 'Desa Offline',
      code: 'DS-88',
    });

    const del = await admin.post('/api/sync/push', {
      changes: [
        {
          id: h.newId(),
          at: h.now(),
          kind: 'location.delete',
          method: 'POST',
          path: `/api/locations/${id}/delete`,
          body: {},
          rowId: id,
        },
      ],
    });
    expect(del.body.results).toMatchObject([{ result: 'applied' }]);
    const gone = await h.pullAll('groupAdmin2', { cursor: after.cursor, scope: after.scope });
    expect(gone.rows.locations?.find((l) => l.id === id)?.deletedAt).not.toBeNull();
  });

  it('hapus yang ditolak lewat sinkron menjadi "rejected" dengan alasannya', async () => {
    const admin = await h.as('agencyAdmin');
    const res = await admin.post('/api/sync/push', {
      changes: [
        {
          id: h.newId(),
          at: h.now(),
          kind: 'location.delete',
          method: 'POST',
          path: `/api/locations/${byCode('DS-01').id}/delete`,
          body: {},
          rowId: byCode('DS-01').id,
        },
      ],
    });
    expect(res.body.results).toMatchObject([{ result: 'rejected', code: 'CONFLICT' }]);
    expect(res.body.results[0].message).toMatch(/^Masih dipakai/);
  });
});
