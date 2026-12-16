import type { Location } from '@ib/shared';
import { describe, expect, it } from 'vitest';

import { buildLocationTree, countLevels, usageText } from './locations-model';

const loc = (
  id: string,
  level: Location['level'],
  parentId: string | null,
  name: string,
): Location => ({
  id,
  level,
  parentId,
  name,
  code: null,
  createdAt: 0,
  updatedAt: 0,
  deletedAt: null,
  deviceId: 'tes',
});

const locations = [
  loc('dinas', 'agency', null, 'Dinas Contoh'),
  loc('k2', 'group', 'dinas', 'KTT Maju'),
  loc('k1', 'group', 'dinas', 'KTT Asri'),
  loc('d1', 'village', 'k1', 'Desa Sukamaju'),
  { ...loc('d9', 'village', 'k1', 'Desa Dihapus'), deletedAt: 5 },
];
const farmers = [{ locationId: 'd1', deletedAt: null }];
const users = [{ locationId: 'k1', deletedAt: null }];

describe('buildLocationTree', () => {
  it('admin dinas: pohon urut nama, boleh tambah kelompok/desa, hapus dijaga', () => {
    const tree = buildLocationTree({
      rootId: 'dinas',
      role: 'agency_admin',
      locations,
      farmers,
      users,
    });
    expect(tree?.canEdit).toBe(false);
    expect(tree?.addChild).toBe('group');
    expect(tree?.children.map((c) => c.location.name)).toEqual(['KTT Asri', 'KTT Maju']);
    const asri = tree?.children[0];
    expect(asri).toMatchObject({ canEdit: true, addChild: 'village' });
    expect(asri?.deleteBlocker).toContain('1 pengguna dan 1 desa di bawahnya');
    expect(asri?.children.map((c) => c.location.name)).toEqual(['Desa Sukamaju']);
    expect(asri?.children[0]?.deleteBlocker).toContain('1 peternak');
    expect(tree?.children[1]?.deleteBlocker).toBeNull();
    expect(countLevels(tree ?? null)).toEqual({ group: 2, village: 1 });
  });

  it('admin kelompok: akar kelompoknya, hanya desa yang bisa dikelola', () => {
    const tree = buildLocationTree({
      rootId: 'k1',
      role: 'group_admin',
      locations,
      farmers,
      users,
    });
    expect(tree).toMatchObject({ canEdit: false, addChild: 'village' });
    expect(tree?.children[0]).toMatchObject({ canEdit: true, addChild: null });
  });

  it('teks pemakaian per tingkat', () => {
    const tree = buildLocationTree({
      rootId: 'dinas',
      role: 'agency_admin',
      locations,
      farmers,
      users,
    });
    const asri = tree?.children[0];
    const desa = asri?.children[0];
    if (!asri || !desa) throw new Error('pohon tidak lengkap');
    expect(usageText(asri)).toBe('1 desa · 1 pengguna');
    expect(usageText(desa)).toBe('1 peternak · 0 pengguna');
  });

  it('akar tidak ditemukan → null', () => {
    expect(
      buildLocationTree({ rootId: null, role: 'agency_admin', locations, farmers, users }),
    ).toBeNull();
  });
});
