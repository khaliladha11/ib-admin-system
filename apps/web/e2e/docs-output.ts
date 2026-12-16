// Ke mana e2e menyimpan screenshot dan gambar/PDF panduan. Bawaan: apps/web/test-results/docs/
// (diabaikan git), agar `pnpm e2e` tidak mengubah berkas yang di-commit. UPDATE_DOCS=1 menulis
// langsung ke docs/screenshots dan docs/panduan (lihat CONTRIBUTING.md).
import path from 'node:path';

const REPO_DOCS = path.resolve(import.meta.dirname, '../../../docs');
const SCRATCH_DOCS = path.resolve(import.meta.dirname, '../test-results/docs');

export const UPDATE_DOCS = process.env.UPDATE_DOCS === '1';

const out = UPDATE_DOCS ? REPO_DOCS : SCRATCH_DOCS;

/** Folder screenshot (docs/screenshots bila UPDATE_DOCS=1). */
export const SHOTS = path.join(out, 'screenshots');
/** Folder keluaran panduan: img/*.jpg dan *.pdf (docs/panduan bila UPDATE_DOCS=1). */
export const GUIDE_OUT = path.join(out, 'panduan');
/** Sumber HTML panduan (selalu docs/panduan; gambarnya dari img/ yang di-commit). */
export const GUIDE_SRC = path.join(REPO_DOCS, 'panduan');
