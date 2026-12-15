# Portofolio Behance

Bahan studi kasus IB Ternak untuk Behance (bahasa Inggris): dari skripsi V1–V3.1 sampai v1.0.

| Path | Isi |
| --- | --- |
| `src/index.html`, `src/style.css` | Modul Behance (satu `<section class="module">` = satu gambar, lebar 1400px) |
| `BEHANCE.md` | Judul, deskripsi, tag, tools, credits, urutan unggah |
| `scripts/legacy-shots.mjs` | Screenshot versi skripsi dari commit aslinya |
| `scripts/render.mjs` | Render semua modul menjadi PNG 2× di `out/` |
| `out/` | Hasil (tidak di-commit) |

## Membuat ulang

1. Screenshot versi skripsi (sekali): jalankan PostgreSQL + backend V3.1 dengan data contoh fiktif
   (`legacy/docker-compose.yml`, atau database dari `docs/legacy/schema.sql` + `legacy/seed/seed.sql`
   dengan backend `legacy/backend` di port 5000). Untuk tiap versi, ambil frontendnya:

   ```bash
   git archive 5aac1f1 ib-frontend | tar -x -C /tmp/v1
   ```

   (V2 `37a2779`, V3 `330054a`, V3.1 `2f00c25`). Tambahkan symlink `src/components/Navbar.jsx` →
   `navbar.jsx` dan `src/pages/DetailRequestPetugas.jsx` → `detailRequestPetugas.jsx` (beda huruf
   besar/kecil, DOMAIN.md B11), `npm ci`, lalu `npx vite --port 5173`. Port harus 5173 karena CORS
   backend lama hanya mengizinkan port itu (DOMAIN.md I6). Satu versi sekali jalan:

   ```bash
   node portfolio/behance/scripts/legacy-shots.mjs v1=5173
   ```

2. Render modul:

   ```bash
   node portfolio/behance/scripts/render.mjs
   ```

Screenshot rebuild diambil dari `docs/screenshots/` (dibuat `pnpm e2e`).
