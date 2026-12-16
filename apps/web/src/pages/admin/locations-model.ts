// Model halaman Wilayah: pohon dinas → kelompok → desa dalam cakupan admin, dengan jumlah
// pemakaian dan izin per baris. Fungsi murni agar mudah diuji.
import {
  LOCATION_LEVEL_LABEL,
  locationDeleteBlocker,
  locationUsage,
  manageableLevels,
  type Location,
  type LocationLevel,
  type LocationUsage,
  type UserRole,
} from '@ib/shared';

export interface LocationNode {
  location: Location;
  usage: LocationUsage;
  /** Boleh mengubah nama/kode. */
  canEdit: boolean;
  /** Alasan tidak bisa dihapus (null = boleh dihapus, bila canEdit). */
  deleteBlocker: string | null;
  /** Tingkat anak yang boleh ditambah di bawah baris ini. */
  addChild: LocationLevel | null;
  children: LocationNode[];
}

const CHILD_LEVEL: Record<LocationLevel, LocationLevel | null> = {
  agency: 'group',
  group: 'village',
  village: null,
};

const byName = (a: Location, b: Location) => a.name.localeCompare(b.name, 'id');

/**
 * Pohon mulai dari lokasi admin (`rootId`). `locations` = semua lokasi aktif yang diketahui HP.
 */
export function buildLocationTree(input: {
  rootId: string | null;
  role: UserRole;
  locations: readonly Location[];
  farmers: readonly { locationId: string; deletedAt: number | null }[];
  users: readonly { locationId: string | null; deletedAt: number | null }[];
}): LocationNode | null {
  const active = input.locations.filter((l) => l.deletedAt === null);
  const root = active.find((l) => l.id === input.rootId);
  if (!root) return null;
  const levels = manageableLevels(input.role);
  const data = { locations: active, farmers: input.farmers, users: input.users };

  const build = (location: Location): LocationNode => {
    const usage = locationUsage(location.id, data);
    const canEdit = levels.includes(location.level);
    const child = CHILD_LEVEL[location.level];
    return {
      location,
      usage,
      canEdit,
      deleteBlocker: canEdit ? locationDeleteBlocker(usage, location.level) : null,
      addChild: child && levels.includes(child) ? child : null,
      children: active
        .filter((l) => l.parentId === location.id)
        .sort(byName)
        .map(build),
    };
  };
  return build(root);
}

/** Ringkas jumlah pemakaian untuk satu baris, mis. "3 peternak · 1 pengguna". */
export function usageText(node: LocationNode): string {
  const parts: string[] = [];
  const { farmers, users, children } = node.usage;
  const childLevel = CHILD_LEVEL[node.location.level];
  if (childLevel) parts.push(`${String(children)} ${LOCATION_LEVEL_LABEL[childLevel]}`);
  if (node.location.level === 'village' || farmers > 0) parts.push(`${String(farmers)} peternak`);
  parts.push(`${String(users)} pengguna`);
  return parts.join(' · ');
}

/** Jumlah desa dan kelompok dalam pohon (untuk keadaan kosong). */
export function countLevels(node: LocationNode | null) {
  const counts = { group: 0, village: 0 };
  const walk = (n: LocationNode) => {
    if (n.location.level === 'group') counts.group += 1;
    if (n.location.level === 'village') counts.village += 1;
    n.children.forEach(walk);
  };
  if (node) walk(node);
  return counts;
}
