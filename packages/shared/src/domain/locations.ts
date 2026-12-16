// Aturan wilayah (dinas → kelompok → desa). Dipakai server (route /api/locations) dan HP (repo)
// agar pemeriksaannya sama, termasuk saat offline.
import type { LocationLevel, UserRole } from '../enums';

/** Tingkat induk yang wajib untuk setiap tingkat; dinas tidak punya induk. */
export const LOCATION_PARENT_LEVEL: Record<LocationLevel, LocationLevel | null> = {
  agency: null,
  group: 'agency',
  village: 'group',
};

export const LOCATION_LEVEL_LABEL: Record<LocationLevel, string> = {
  agency: 'dinas',
  group: 'kelompok',
  village: 'desa',
};

export interface LocationLike {
  id: string;
  parentId: string | null;
  level: LocationLevel;
  name: string;
  code: string | null;
  deletedAt: number | null;
}

export interface LocationDraft {
  /** Id lokasi yang diubah (kosong saat menambah). */
  id?: string;
  parentId: string | null;
  level: LocationLevel;
  name: string;
  code?: string | null;
}

const normalize = (text: string) => text.trim().replace(/\s+/g, ' ').toLocaleLowerCase('id');

/** Tingkat yang boleh dikelola setiap peran (cakupan wilayahnya diperiksa terpisah). */
export function manageableLevels(role: UserRole): LocationLevel[] {
  if (role === 'agency_admin') return ['group', 'village'];
  if (role === 'group_admin') return ['village'];
  return [];
}

/**
 * Periksa letak dan nama lokasi baru/yang diubah terhadap daftar lokasi yang ada.
 * Hasil: daftar alasan penolakan (kosong = boleh).
 */
export function validateLocationPlacement(
  draft: LocationDraft,
  locations: readonly LocationLike[],
): string[] {
  const errors: string[] = [];
  const active = locations.filter((l) => l.deletedAt === null && l.id !== draft.id);
  const expectedParent = LOCATION_PARENT_LEVEL[draft.level];
  const label = LOCATION_LEVEL_LABEL[draft.level];

  if (expectedParent === null) {
    errors.push('Dinas tidak bisa ditambah dari aplikasi.');
    return errors;
  }
  const parent = active.find((l) => l.id === draft.parentId);
  if (!parent) {
    errors.push(
      draft.level === 'village'
        ? 'Pilih kelompok untuk desa ini.'
        : 'Pilih dinas untuk kelompok ini.',
    );
  } else if (parent.level !== expectedParent) {
    errors.push(
      `${capitalize(label)} harus berada di bawah ${LOCATION_LEVEL_LABEL[expectedParent]}, bukan di bawah ${LOCATION_LEVEL_LABEL[parent.level]}.`,
    );
  }

  const name = normalize(draft.name);
  if (name === '') {
    errors.push(`Nama ${label} wajib diisi.`);
  } else if (
    active.some(
      (l) => l.parentId === draft.parentId && l.level === draft.level && normalize(l.name) === name,
    )
  ) {
    errors.push(`Nama ${label} "${draft.name.trim()}" sudah ada di tempat yang sama.`);
  }

  const code = draft.code ? normalize(draft.code) : '';
  if (code !== '' && active.some((l) => l.code !== null && normalize(l.code) === code)) {
    errors.push(`Kode "${(draft.code ?? '').trim()}" sudah dipakai wilayah lain.`);
  }
  return errors;
}

export interface LocationUsage {
  farmers: number;
  users: number;
  children: number;
}

/** Hitung data aktif yang masih memakai lokasi ini. */
export function locationUsage(
  locationId: string,
  data: {
    locations: readonly Pick<LocationLike, 'parentId' | 'deletedAt'>[];
    farmers: readonly { locationId: string; deletedAt: number | null }[];
    users: readonly { locationId: string | null; deletedAt: number | null }[];
  },
): LocationUsage {
  return {
    farmers: data.farmers.filter((f) => f.deletedAt === null && f.locationId === locationId).length,
    users: data.users.filter((u) => u.deletedAt === null && u.locationId === locationId).length,
    children: data.locations.filter((l) => l.deletedAt === null && l.parentId === locationId)
      .length,
  };
}

/** Alasan lokasi tidak bisa dihapus, atau null bila boleh. */
export function locationDeleteBlocker(usage: LocationUsage, level: LocationLevel): string | null {
  const parts: string[] = [];
  if (usage.farmers > 0) parts.push(`${String(usage.farmers)} peternak`);
  if (usage.users > 0) parts.push(`${String(usage.users)} pengguna`);
  if (usage.children > 0) {
    parts.push(`${String(usage.children)} ${level === 'agency' ? 'kelompok' : 'desa'} di bawahnya`);
  }
  if (parts.length === 0) return null;
  return `Masih dipakai ${parts.join(', ').replace(/, ([^,]*)$/, ' dan $1')}. Pindahkan atau hapus dulu.`;
}

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
