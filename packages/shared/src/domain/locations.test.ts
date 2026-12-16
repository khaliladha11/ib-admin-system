import { describe, expect, it } from 'vitest';

import {
  locationDeleteBlocker,
  locationUsage,
  manageableLevels,
  validateLocationPlacement,
  type LocationLike,
} from './locations';

const loc = (
  id: string,
  level: LocationLike['level'],
  parentId: string | null,
  name: string,
  code: string | null = null,
  deletedAt: number | null = null,
): LocationLike => ({ id, level, parentId, name, code, deletedAt });

const tree = [
  loc('dinas', 'agency', null, 'Dinas Contoh'),
  loc('ktt1', 'group', 'dinas', 'KTT Sumber Rejeki', 'KTT-01'),
  loc('desa1', 'village', 'ktt1', 'Desa Sukamaju', 'DS-01'),
  loc('lama', 'village', 'ktt1', 'Desa Lama', 'DS-09', 1),
];

describe('validateLocationPlacement', () => {
  it('kelompok di bawah dinas dan desa di bawah kelompok boleh', () => {
    expect(
      validateLocationPlacement({ parentId: 'dinas', level: 'group', name: 'KTT Baru' }, tree),
    ).toEqual([]);
    expect(
      validateLocationPlacement({ parentId: 'ktt1', level: 'village', name: 'Desa Baru' }, tree),
    ).toEqual([]);
  });

  it('tingkat induk harus tepat satu di atas', () => {
    expect(
      validateLocationPlacement({ parentId: 'dinas', level: 'village', name: 'Desa X' }, tree),
    ).toEqual(['Desa harus berada di bawah kelompok, bukan di bawah dinas.']);
    expect(
      validateLocationPlacement({ parentId: 'desa1', level: 'group', name: 'KTT X' }, tree),
    ).toEqual(['Kelompok harus berada di bawah dinas, bukan di bawah desa.']);
  });

  it('dinas tidak bisa ditambah; induk wajib ada dan belum dihapus', () => {
    expect(
      validateLocationPlacement({ parentId: null, level: 'agency', name: 'Dinas 2' }, tree),
    ).toEqual(['Dinas tidak bisa ditambah dari aplikasi.']);
    expect(
      validateLocationPlacement({ parentId: 'lama', level: 'village', name: 'Desa Y' }, tree),
    ).toEqual(['Pilih kelompok untuk desa ini.']);
  });

  it('nama ganda se-induk ditolak (huruf besar/kecil dan spasi diabaikan), beda induk boleh', () => {
    expect(
      validateLocationPlacement(
        { parentId: 'ktt1', level: 'village', name: '  desa   SUKAMAJU ' },
        tree,
      ),
    ).toEqual(['Nama desa "desa   SUKAMAJU" sudah ada di tempat yang sama.']);
    const other = [...tree, loc('ktt2', 'group', 'dinas', 'KTT Maju')];
    expect(
      validateLocationPlacement(
        { parentId: 'ktt2', level: 'village', name: 'Desa Sukamaju' },
        other,
      ),
    ).toEqual([]);
  });

  it('nama/kode milik lokasi yang dihapus atau milik dirinya sendiri tidak dihitung ganda', () => {
    expect(
      validateLocationPlacement(
        { parentId: 'ktt1', level: 'village', name: 'Desa Lama', code: 'DS-09' },
        tree,
      ),
    ).toEqual([]);
    expect(
      validateLocationPlacement(
        { id: 'desa1', parentId: 'ktt1', level: 'village', name: 'Desa Sukamaju', code: 'DS-01' },
        tree,
      ),
    ).toEqual([]);
  });

  it('kode unik di seluruh wilayah; nama kosong ditolak', () => {
    expect(
      validateLocationPlacement(
        { parentId: 'ktt1', level: 'village', name: 'Desa Z', code: 'ds-01' },
        tree,
      ),
    ).toEqual(['Kode "ds-01" sudah dipakai wilayah lain.']);
    expect(
      validateLocationPlacement({ parentId: 'ktt1', level: 'village', name: '  ' }, tree),
    ).toEqual(['Nama desa wajib diisi.']);
  });
});

describe('locationUsage & locationDeleteBlocker', () => {
  const data = {
    locations: tree,
    farmers: [
      { locationId: 'desa1', deletedAt: null },
      { locationId: 'desa1', deletedAt: null },
      { locationId: 'desa1', deletedAt: 5 },
    ],
    users: [
      { locationId: 'ktt1', deletedAt: null },
      { locationId: 'desa1', deletedAt: null },
    ],
  };

  it('menghitung peternak, pengguna, dan turunan yang masih aktif', () => {
    expect(locationUsage('desa1', data)).toEqual({ farmers: 2, users: 1, children: 0 });
    expect(locationUsage('ktt1', data)).toEqual({ farmers: 0, users: 1, children: 1 });
  });

  it('menjelaskan alasan tidak bisa dihapus', () => {
    expect(locationDeleteBlocker(locationUsage('desa1', data), 'village')).toBe(
      'Masih dipakai 2 peternak dan 1 pengguna. Pindahkan atau hapus dulu.',
    );
    expect(locationDeleteBlocker(locationUsage('ktt1', data), 'group')).toBe(
      'Masih dipakai 1 pengguna dan 1 desa di bawahnya. Pindahkan atau hapus dulu.',
    );
    expect(locationDeleteBlocker({ farmers: 0, users: 0, children: 0 }, 'village')).toBeNull();
  });
});

describe('manageableLevels', () => {
  it('admin dinas: kelompok + desa; admin kelompok: desa; lainnya: tidak ada', () => {
    expect(manageableLevels('agency_admin')).toEqual(['group', 'village']);
    expect(manageableLevels('group_admin')).toEqual(['village']);
    expect(manageableLevels('inseminator')).toEqual([]);
    expect(manageableLevels('farmer')).toEqual([]);
  });
});
