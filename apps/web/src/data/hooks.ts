// Hook baca untuk komponen. Semuanya membaca Dexie (useLiveQuery), BUKAN API, sehingga
// tampilan langsung berubah setelah penulisan lokal dan tetap jalan saat offline.
// Nilai `undefined` berarti data lokal masih dimuat.
import { useLiveQuery } from 'dexie-react-hooks';
import { use, useCallback, useEffect, useMemo, useRef } from 'react';

import { DataContext, type DataLayer } from './context';
import {
  loadAnimal,
  loadAnimals,
  loadFarmers,
  loadReminders,
  loadAdminSummary,
  loadAnimalPhoto,
  loadFarmerViews,
  loadFollowUps,
  loadInseminatorsFor,
  loadRequestActivity,
  loadUsers,
  loadEventDefaults,
  loadServiceRequestViews,
  loadServiceRequests,
  loadServerReviews,
  loadFeedback,
  loadReportData,
  loadIsikhnasQueue,
  loadSyncQueue,
  loadSyncStatus,
  loadTimeline,
  type AnimalFilter,
  type ServiceRequestFilter,
} from './queries';
import { lookupScan } from './scan-lookup';
import { loadUsage, MIN_CANCEL_MS, recordUsage } from './usage';
import { loadAnimalTags, loadQrLabels } from './tag-queries';

export function useDataLayer(): DataLayer {
  const layer = use(DataContext);
  if (!layer) throw new Error('useDataLayer harus dipakai di dalam <DataProvider>.');
  return layer;
}

/** Fungsi tulis (simpan lokal + outbox). */
export const useRepo = () => useDataLayer().repo;

export function useSession() {
  const { db } = useDataLayer();
  return useLiveQuery(async () => (await db.getMeta('session')) ?? null, [db]);
}

export function useAnimals(filter: AnimalFilter = {}) {
  const { db, now } = useDataLayer();
  const { farmerId, includeExited } = filter;
  return useLiveQuery(
    () => loadAnimals(db, { farmerId, includeExited }, now()),
    [db, now, farmerId, includeExited],
  );
}

export function useAnimal(id: string) {
  const { db, now } = useDataLayer();
  return useLiveQuery(() => loadAnimal(db, id, now()), [db, now, id]);
}

export function useAnimalTimeline(id: string) {
  const { db, now } = useDataLayer();
  return useLiveQuery(() => loadTimeline(db, id, now()), [db, now, id]);
}

export function useAnimalTags(animalId: string) {
  const { db } = useDataLayer();
  return useLiveQuery(() => loadAnimalTags(db, animalId), [db, animalId]);
}

/** Label QR yang dibuat pengguna yang sedang masuk. */
export function useQrLabels() {
  const { db } = useDataLayer();
  return useLiveQuery(async () => {
    const session = await db.getMeta('session');
    return session ? loadQrLabels(db, session.user.id) : [];
  }, [db]);
}

/** Hasil scan/ketikan yang selalu terbaru (mis. setelah sapi didaftarkan). */
export function useScanResult(text: string) {
  const { db } = useDataLayer();
  return useLiveQuery(() => lookupScan(db, text), [db, text]);
}

/** Cari sekali (untuk pemindai: hasil langsung dipakai untuk pindah halaman). */
export function useScanLookup() {
  const { db } = useDataLayer();
  return useMemo(() => (text: string) => lookupScan(db, text), [db]);
}

/** Isi halaman "Data belum terkirim". */
export function useSyncQueue() {
  const { db } = useDataLayer();
  return useLiveQuery(() => loadSyncQueue(db), [db]);
}

/** Event perlu dicek di server yang belum diselesaikan (admin). */
export function useServerReviews() {
  const { db } = useDataLayer();
  return useLiveQuery(() => loadServerReviews(db), [db]);
}

/** Masukan peserta: milik sendiri, atau (admin) dari pengguna di wilayahnya. Terbaru dulu. */
export function useFeedback() {
  const { db } = useDataLayer();
  return useLiveQuery(() => loadFeedback(db), [db]);
}

/** Event untuk dilaporkan ke iSIKHNAS beserta pesannya (langkah 6.3). */
export function useIsikhnasQueue() {
  const { db } = useDataLayer();
  return useLiveQuery(() => loadIsikhnasQueue(db), [db]);
}

/** Data mentah untuk halaman Laporan (admin). */
export function useReportData() {
  const { db } = useDataLayer();
  return useLiveQuery(() => loadReportData(db), [db]);
}

/** Catatan pemakaian anonim di perangkat ini (langkah 5.1). */
export function useUsageRows() {
  const { db } = useDataLayer();
  return useLiveQuery(() => loadUsage(db), [db]);
}

/** Catat satu kali buka layar (anonim, hanya di perangkat ini). */
export function useScreenVisit(name: string) {
  const { db, now } = useDataLayer();
  useEffect(() => {
    void recordUsage(db, { kind: 'screen', name }, now());
  }, [db, now, name]);
}

/**
 * Lama mengisi form (anonim, hanya di perangkat ini). Panggil `done(eventType?)` setelah simpan
 * berhasil. Form ditutup tanpa simpan dicatat sebagai batal (kecuali ditutup < 2 detik).
 */
export function useFormTiming(name: string) {
  const { db, now } = useDataLayer();
  const started = useRef<number | null>(null);
  useEffect(() => {
    started.current = now();
    return () => {
      const start = started.current;
      started.current = null;
      if (start === null) return;
      const durationMs = now() - start;
      if (durationMs >= MIN_CANCEL_MS) {
        void recordUsage(db, { kind: 'form_cancel', name, durationMs }, now());
      }
    };
  }, [db, now, name]);
  return useCallback(
    (eventType?: string) => {
      const start = started.current;
      if (start === null) return;
      const time = now();
      void recordUsage(db, { kind: 'form_done', name, eventType, durationMs: time - start }, time);
      started.current = null; // sudah tersimpan: menutup form sesudahnya bukan "batal"
    },
    [db, now, name],
  );
}

export function useFarmers() {
  const { db } = useDataLayer();
  return useLiveQuery(() => loadFarmers(db), [db]);
}

export function useServiceRequests(filter: ServiceRequestFilter = {}) {
  const { db } = useDataLayer();
  const { status, animalId } = filter;
  return useLiveQuery(() => loadServiceRequests(db, { status, animalId }), [db, status, animalId]);
}

export function useReminders(withinDays = 7) {
  const { db, now } = useDataLayer();
  return useLiveQuery(() => loadReminders(db, withinDays, now()), [db, now, withinDays]);
}

/** Jumlah perubahan yang belum terkirim, yang ditolak server, dan waktu sinkron terakhir. */
export function useSyncStatus() {
  const { db } = useDataLayer();
  return useLiveQuery(() => loadSyncStatus(db), [db]);
}

/** Permintaan layanan + nama ternak/peternak/desa + penugasan aktif. */
export function useServiceRequestViews() {
  const { db, now } = useDataLayer();
  const session = useSession();
  const userId = session?.user.id ?? null;
  return useLiveQuery(() => loadServiceRequestViews(db, userId, now()), [db, now, userId]);
}

/** Isian bawaan form event: IB terakhir, stok straw, tugas aktif untuk ternak ini. */
export function useEventDefaults(animalId: string) {
  const { db } = useDataLayer();
  const session = useSession();
  const userId = session?.user.id ?? null;
  // Tunggu sesi terbaca: tanpa itu stok straw dan IB terakhir pengguna belum diketahui.
  return useLiveQuery(
    () => (session === undefined ? undefined : loadEventDefaults(db, userId, animalId)),
    [db, session, userId, animalId],
  );
}

/** URL foto ternak (lokal), atau null. URL dilepas otomatis saat foto berganti. */
export function useAnimalPhotoUrl(animalId: string): string | null | undefined {
  const { db } = useDataLayer();
  const photo = useLiveQuery(() => loadAnimalPhoto(db, animalId), [db, animalId]);
  const url = useMemo(
    () => (photo ? URL.createObjectURL(new Blob([photo.data], { type: photo.type })) : photo),
    [photo],
  );
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  return url;
}

/** Apakah PIN pembuka aplikasi terpasang di perangkat ini. */
/** Alasan harus masuk lagi (mis. password diganti di HP lain), atau null. */
export function useSignInReason() {
  const { db } = useDataLayer();
  return useLiveQuery(async () => {
    const sync = await db.getMeta('sync');
    return sync?.needsLogin ? sync.lastError : null;
  }, [db]);
}

export function useHasPin() {
  const { db } = useDataLayer();
  return useLiveQuery(async () => (await db.getMeta('pin')) !== undefined, [db]);
}

// --- Admin (langkah 2.3) --------------------------------------------------------

export function useAdminSummary() {
  const { db, now } = useDataLayer();
  return useLiveQuery(() => loadAdminSummary(db, now()), [db, now]);
}

export function useFollowUps() {
  const { db, now } = useDataLayer();
  return useLiveQuery(() => loadFollowUps(db, now()), [db, now]);
}

export function useUsers() {
  const { db } = useDataLayer();
  return useLiveQuery(() => loadUsers(db), [db]);
}

export function useInseminatorsFor(farmerLocationId: string | null) {
  const { db } = useDataLayer();
  return useLiveQuery(() => loadInseminatorsFor(db, farmerLocationId), [db, farmerLocationId]);
}

export function useRequestActivity(requestId: string) {
  const { db } = useDataLayer();
  return useLiveQuery(() => loadRequestActivity(db, requestId), [db, requestId]);
}

export function useFarmerViews() {
  const { db } = useDataLayer();
  return useLiveQuery(() => loadFarmerViews(db), [db]);
}

/** Lokasi (dinas, kelompok, desa) yang ada di perangkat. */
export function useLocations() {
  const { db } = useDataLayer();
  // Wilayah yang dihapus (soft delete, ikut pull) tidak ditampilkan.
  return useLiveQuery(
    async () => (await db.locations.toArray()).filter((l) => l.deletedAt === null),
    [db],
  );
}
