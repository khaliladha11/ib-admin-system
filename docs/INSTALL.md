# Memasang IB Ternak di pos IB

Panduan ini untuk petugas atau admin yang **bukan programmer**. Hasil akhirnya:

- satu komputer di pos IB (laptop, mini PC, atau Raspberry Pi) menjadi **server**;
- HP petugas dan peternak membuka aplikasi lewat **Wi-Fi pos**, tanpa internet;
- data dicadangkan otomatis setiap hari.

Internet hanya dibutuhkan **sekali** saat memasang (mengunduh aplikasi) dan saat memperbarui.

> Langkah-langkah ini belum dicoba di komputer pos dan HP sungguhan. Bila Anda mencobanya, ceritakan
> hasilnya (berhasil atau macet di langkah mana) di issue: Linux/Raspberry Pi [#27](https://github.com/khaliladha11/ib-admin-system/issues/27),
> Windows [#28](https://github.com/khaliladha11/ib-admin-system/issues/28), sertifikat di HP Android [#29](https://github.com/khaliladha11/ib-admin-system/issues/29).

## Isi

1. [Yang dibutuhkan](#1-yang-dibutuhkan)
2. [Pasang di Linux atau Raspberry Pi](#2-pasang-di-linux-atau-raspberry-pi)
3. [Pasang di Windows](#3-pasang-di-windows)
4. [Memasang sertifikat di HP Android](#4-memasang-sertifikat-di-hp-android)
5. [Membuka aplikasi dari HP](#5-membuka-aplikasi-dari-hp)
6. [Hari pertama setelah memasang](#6-hari-pertama-setelah-memasang)
7. [Cadangan dan pemulihan](#7-cadangan-dan-pemulihan)
8. [Ekspor dan impor data](#8-ekspor-dan-impor-data)
9. [Perawatan sehari-hari](#9-perawatan-sehari-hari)
10. [Masalah umum](#10-masalah-umum)
11. [Server latihan (mode demo)](#11-server-latihan-mode-demo)

---

## 1. Yang dibutuhkan

| Barang | Keterangan |
| --- | --- |
| Komputer server | Laptop/mini PC 64-bit (RAM ≥ 2 GB, ruang kosong ≥ 5 GB), **atau** Raspberry Pi 4/5 (RAM ≥ 2 GB, Raspberry Pi OS **64-bit**, kartu SD ≥ 32 GB) |
| Router Wi-Fi | Router biasa atau hotspot. Tidak perlu tersambung internet |
| HP | Android 8 ke atas dengan Chrome |
| Internet | Hanya saat memasang/memperbarui (± 1–2 GB unduhan pertama kali) |

Tips:

- Sambungkan server ke router dengan **kabel LAN** bila bisa, agar lebih stabil.
- Minta router memberi **alamat IP tetap** untuk server (menu *DHCP reservation* / *Static lease* di router). Dengan begitu alamat aplikasi tidak berubah-ubah.

## 2. Pasang di Linux atau Raspberry Pi

1. Sambungkan komputer ke internet dan ke Wi-Fi/LAN pos.
2. Buka **Terminal**, lalu tempel perintah ini dan tekan Enter:

   ```bash
   curl -fsSL https://raw.githubusercontent.com/khaliladha11/ib-admin-system/main/scripts/install.sh | bash
   ```

3. Jawab beberapa pertanyaan (tekan Enter untuk memakai jawaban bawaan):
   - **Alamat IP komputer ini untuk HP**: biasanya sudah benar, misalnya `192.168.1.10`.
   - **Nama wilayah/pos**: misalnya `Pos IB Kecamatan Sukamaju`.
   - **Email akun admin**: misalnya `admin@pos-ib.lokal` (tidak perlu email sungguhan).
   - **Nama kelompok (KTT) pertama** dan **nama desa pertama**: boleh dikosongkan. Kelompok dan
     desa lain dibuat nanti di menu **Wilayah** (lihat [Hari pertama](#6-hari-pertama-setelah-memasang)).
4. Tunggu. Pertama kali bisa **5–20 menit**, dan lebih lama di Raspberry Pi. Jangan matikan komputer.
5. Setelah selesai, layar menampilkan:
   - alamat aplikasi, misalnya `https://192.168.1.10`;
   - alamat sertifikat, misalnya `http://192.168.1.10/sertifikat`;
   - letak **password admin awal**, yaitu file `~/ib-ternak/.env` di baris `ADMIN_PASSWORD`. Catat password itu, lalu setelah masuk ganti di **Lainnya → Ganti password** (lihat [Hari pertama](#6-hari-pertama-setelah-memasang)).

Ingin mencoba dengan data contoh fiktif dulu? Jalankan dengan `IB_DEMO=1`:

```bash
curl -fsSL https://raw.githubusercontent.com/khaliladha11/ib-admin-system/main/scripts/install.sh | IB_DEMO=1 bash
```

Akun contohnya: `admin.dinas@contoh.test`, password `contoh123`.

## 3. Pasang di Windows

1. **Pasang Docker Desktop** dari <https://www.docker.com/products/docker-desktop/>. Saat ditanya, pilih *Use WSL 2*. Restart komputer bila diminta, lalu buka Docker Desktop sampai tulisannya "Engine running".
2. **Unduh aplikasi**: buka <https://github.com/khaliladha11/ib-admin-system>, klik **Code** lalu **Download ZIP**. Ekstrak ke `C:\ib-ternak`.
3. **Cari alamat IP komputer**: buka *Command Prompt*, ketik `ipconfig`, lalu catat **IPv4 Address** dari Wi-Fi/Ethernet yang dipakai, misalnya `192.168.1.10`.
4. **Buat file pengaturan**: buka *Notepad*, isi seperti ini (ganti IP dan password), lalu simpan sebagai `C:\ib-ternak\.env`. Pada pilihan *Save as type*, pilih *All files* agar namanya tidak menjadi `.env.txt`.

   ```ini
   POS_HOST=192.168.1.10
   REGION_NAME=Pos IB Kecamatan Sukamaju
   ADMIN_NAME=Admin Pos IB
   ADMIN_EMAIL=admin@pos-ib.lokal
   ADMIN_PASSWORD=GantiDenganPasswordPanjang
   TZ=Asia/Jakarta
   ```

5. **Nyalakan**: buka *PowerShell*, lalu jalankan dua perintah ini:

   ```powershell
   cd C:\ib-ternak
   ```

   ```powershell
   docker compose up -d --build
   ```

   Tunggu sampai selesai (pertama kali 5–15 menit).

6. **Izinkan HP mengakses**: buka *PowerShell sebagai Administrator*, lalu jalankan:

   ```powershell
   New-NetFirewallRule -DisplayName "IB Ternak" -Direction Inbound -Protocol TCP -LocalPort 80,443 -Action Allow
   ```

7. Docker Desktop menyalakan aplikasi otomatis setiap Windows dinyalakan, selama pilihan *Start Docker Desktop when you sign in* aktif.
8. Masuk dengan `ADMIN_EMAIL` dan `ADMIN_PASSWORD` dari file `.env`, lalu ganti password itu di
   **Lainnya → Ganti password**.

Perintah harian di Windows dijalankan dari `C:\ib-ternak` di PowerShell:

| Keperluan | Perintah |
| --- | --- |
| Melihat status | `docker compose ps` |
| Mencadangkan sekarang | `docker compose exec app node_modules/.bin/tsx src/ops/backup-cli.ts cadangkan` |
| Melihat cadangan | buka folder `C:\ib-ternak\backups` |
| Mengambil sertifikat | `docker compose cp caddy:/data/caddy/pki/authorities/local/root.crt .\ib-ternak-ca.crt` |
| Memulihkan cadangan | `docker compose stop app`, lalu `docker compose run --rm --no-deps app node_modules/.bin/tsx src/ops/backup-cli.ts pulihkan <nama-file>`, lalu `docker compose start app` |

## 4. Memasang sertifikat di HP Android

Kamera (Scan) dan "pasang ke layar utama" hanya bisa dipakai lewat alamat aman `https://`. Server pos membuat **sertifikatnya sendiri**. Agar HP mempercayainya, setiap HP memasang **sertifikat root** pos **sekali saja**.

> Sertifikat ini hanya berlaku untuk server pos Anda. Jangan pasang sertifikat dari sumber yang tidak Anda kenal.

### Langkah (Android 11 ke atas)

1. Sambungkan HP ke **Wi-Fi pos**.
2. Buka **Chrome**, lalu ketik alamat sertifikat (lihat layar pemasangan atau halaman **Pos IB**), misalnya:
   `http://192.168.1.10/sertifikat`
   Perhatikan: awalannya `http://`, **bukan** `https://`.
3. File **ib-ternak-ca.crt** terunduh. Bila Chrome bertanya, pilih **Unduh**.
4. Buka **Setelan** (Settings) HP.
5. Cari menu sertifikat. Nama dan letaknya berbeda per merek HP; cara termudah adalah mengetik **"sertifikat"** atau **"certificate"** di kotak pencarian Setelan. Contoh letaknya:
   - **Android umum/Pixel**: Keamanan & privasi → Setelan keamanan lainnya → **Enkripsi & kredensial** → **Instal sertifikat** → **Sertifikat CA**.
   - **Samsung**: Biometrik dan keamanan → Pengaturan keamanan lainnya → **Instal dari penyimpanan perangkat** → **Sertifikat CA**.
   - **Xiaomi/Redmi/POCO**: Kata sandi & keamanan → Privasi → Enkripsi & kredensial → **Instal sertifikat** → **Sertifikat CA**.
   - **Oppo/Realme/Vivo**: Kata sandi & keamanan → Keamanan sistem → Enkripsi & kredensial → **Instal sertifikat** → **Sertifikat CA**.
6. HP menampilkan peringatan bahwa sertifikat CA bisa melihat lalu lintas data. Pilih **Tetap instal**. Peringatan ini wajar untuk server lokal.
7. Bila diminta, masukkan PIN/pola layar HP.
8. Pilih file **ib-ternak-ca.crt** dari folder **Download**.
9. Muncul tulisan "Sertifikat CA terinstal". Selesai.

### Memeriksa

Buka `https://192.168.1.10` (sesuaikan alamatnya) di Chrome. Bila **tidak ada** peringatan "Koneksi tidak pribadi" dan aplikasi **IB Ternak** muncul, sertifikat sudah benar.

### Bila tidak bisa mengunduh dari HP

Salin sertifikat dari komputer pos ke HP (kabel USB, Bluetooth, atau kirim lewat WhatsApp ke diri sendiri), lalu mulai dari langkah 4.

- Di Linux: `./scripts/pos.sh sertifikat`, lalu berkasnya ada di `~/ib-ternak/ib-ternak-ca.crt`.
- Di Windows: lihat tabel perintah di bagian 3.

## 5. Membuka aplikasi dari HP

1. Di komputer pos atau HP admin, buka **Pos IB** dari menu admin. Halaman ini menampilkan **alamat** dan **kode QR**.
2. Di HP, pindai QR itu dengan kamera, atau ketik alamatnya di Chrome, misalnya `https://192.168.1.10`.
3. Masuk. Untuk admin dinas yang baru memasang, ikuti urutan di
   [Hari pertama setelah memasang](#6-hari-pertama-setelah-memasang).
4. Pasang ke layar utama: di Chrome, ketuk menu **⋮**, lalu **Instal aplikasi** atau **Tambahkan ke layar utama**. Ikon sapi hijau **IB Ternak** akan muncul.
5. Sejak itu aplikasi tetap bisa dibuka dan dipakai **tanpa sinyal**. Catatan terkirim ke server pos begitu HP kembali tersambung ke Wi-Fi pos.

## 6. Hari pertama setelah memasang

Urutan ini membawa pos baru dari kosong sampai IB pertama tercatat. Gambar di bawah diambil dari tes
otomatis "instalasi baru tanpa data contoh" (`apps/web/e2e/fresh-install.spec.ts`), yang menjalankan
urutan yang sama setiap kali kode berubah. Nama dan nomor di gambar fiktif.

**1. Masuk sebagai admin dan ganti password.** Buka alamat pos di komputer atau HP admin, masuk dengan
`ADMIN_EMAIL` dan `ADMIN_PASSWORD` dari file `.env`. Lalu **Lainnya → Ganti password**: isi password
lama, password baru (minimal 8 karakter), dan ulangi. Butuh sambungan ke server pos. Perangkat lain
yang masuk dengan akun itu dikeluarkan dan PIN-nya tidak berlaku lagi.

![Ganti password](screenshots/hari-pertama-01-ganti-password.png)

**2. Wilayah: kelompok, lalu desa.** Menu **Wilayah** (di HP: **Lainnya → Wilayah**). Tekan
**Tambah kelompok** (KTT), lalu **Tambah desa** di kelompok itu. Tanpa desa, peternak belum bisa
ditambahkan; tanpa kelompok, akun petugas dan admin kelompok belum bisa dibuat. Bila saat memasang
Anda mengisi nama kelompok dan desa pertama, keduanya sudah ada.

![Wilayah berisi satu kelompok dan satu desa](screenshots/hari-pertama-02-wilayah.png)

**3. Akun petugas dan admin kelompok.** Menu **Pengguna → Tambah pengguna**. Pilih peran
(**Petugas IB** atau **Admin kelompok**), wilayah kerja (kelompoknya), nomor HP, dan password awal.
Beri tahu password awal itu langsung ke orangnya, bukan lewat grup.

![Tambah akun petugas](screenshots/hari-pertama-03-akun-petugas.png)

**4. Peternak dan akunnya.** Menu **Peternak → Tambah peternak**: nama, desa, nomor HP. Peternak
yang memakai aplikasi sendiri dibuatkan akun: buka peternaknya → **Buat akun aplikasi** → password
awal. Peternak tanpa HP cukup dicatat datanya; petugas yang mencatat untuknya.

![Tambah peternak](screenshots/hari-pertama-04-peternak.png)

![Buat akun aplikasi peternak](screenshots/hari-pertama-05-akun-peternak.png)

**5. Daftarkan sapi dan cetak label QR.** Peternak atau petugas: menu **Ternak → Tambah sapi**
(atau **Scan** label kosong). Lalu **Lainnya → Cetak label QR**: pilih sapi, kertas stiker A4 24 atau
40 label, dan cetak. Tempel label di kalung atau kandang; sejak itu sapi dibuka cukup dengan Scan.
Label kosong bisa dicetak lebih dulu untuk sapi yang belum didaftarkan.

<img src="screenshots/hari-pertama-06-tambah-sapi.png" alt="Daftarkan sapi di HP peternak" width="320">

![Cetak label QR](screenshots/hari-pertama-07-label-qr.png)

**6. Pasang aplikasi di HP petugas dan peternak.** Admin dinas membuka **Pos IB**: ada alamat dan
kode QR. Di setiap HP: pasang sertifikat sekali ([bagian 4](#4-memasang-sertifikat-di-hp-android)),
pindai QR atau ketik alamatnya di Chrome, masuk, lalu **⋮ → Instal aplikasi**
([bagian 5](#5-membuka-aplikasi-dari-hp)). Minta setiap orang mengganti password awalnya di
**Lainnya → Ganti password** selagi masih di Wi-Fi pos.

![Pos IB: alamat dan QR untuk HP](screenshots/hari-pertama-08-pasang-di-hp.png)

**7. Permintaan IB pertama sampai tercatat.**

1. Peternak: **Tugas → Minta petugas IB atau PKB**, pilih sapi, **Ajukan IB**.
2. Admin: **Permintaan** → buka permintaan → pilih petugas → **Verifikasi dan tugaskan**.
3. Petugas: **Tugas → Terima tugas** → **Catat hasil IB**, isi kode straw, ID pejantan, batch →
   **Simpan IB**. Bisa tanpa sinyal; catatan terkirim saat HP kembali di Wi-Fi pos.
4. Admin melihat permintaan **Selesai**, dan status sapi menjadi menunggu PKB.

<img src="screenshots/hari-pertama-09-minta-ib.png" alt="Peternak meminta IB" width="320">

![Admin memverifikasi dan menugaskan](screenshots/hari-pertama-10-tugaskan.png)

<img src="screenshots/hari-pertama-11-catat-ib.png" alt="Petugas mencatat IB" width="320">

![Permintaan selesai](screenshots/hari-pertama-12-selesai.png)

Setelah ini, cetak panduan satu halaman untuk peternak dan inseminator, serta panduan admin, dari
[`docs/panduan/`](panduan/README.md).

## 7. Cadangan dan pemulihan

- Server membuat **cadangan otomatis setiap hari** di folder `backups/`, misalnya `~/ib-ternak/backups` atau `C:\ib-ternak\backups`. **14 cadangan terakhir** disimpan, yang lebih lama dihapus.
- Admin dinas bisa menekan **Cadangkan sekarang** di halaman **Pos IB**.
- Salin isi folder `backups/` ke flashdisk **seminggu sekali**, agar data aman bila komputer rusak.

Perintah di Linux/Raspberry Pi (dari folder `~/ib-ternak`):

| Keperluan | Perintah |
| --- | --- |
| Cadangkan sekarang | `./scripts/pos.sh cadangkan` |
| Lihat daftar cadangan | `./scripts/pos.sh daftar-cadangan` |
| Pulihkan dari cadangan | `./scripts/pos.sh pulihkan ib-ternak-2026-11-27-020000.sqlite` |

Saat memulihkan:

- Server berhenti sebentar, data dikembalikan seperti saat cadangan itu dibuat, lalu server menyala lagi.
- Data sebelum pemulihan tidak hilang; disimpan di samping database sebagai berkas `…sebelum-pulih-…`.
- HP yang masih menyimpan catatan belum terkirim akan mengirimnya lagi setelah pemulihan.

Waktu pada nama file cadangan memakai **UTC** (WIB dikurangi 7 jam). Waktu yang tampil di halaman Pos IB sudah dalam waktu setempat.

## 8. Ekspor dan impor data

Di halaman **Pos IB** (hanya admin dinas):

- **Unduh JSON lengkap**: seluruh data, termasuk akun. Dipakai untuk pindah ke server baru atau menggabungkan data dua pos. **Simpan baik-baik**, karena berisi data akun.
- **Unduh CSV (ZIP)**: satu tabel per file, untuk dibuka di Excel/LibreOffice. Tanpa password. Tidak bisa diimpor kembali.
- **Impor file JSON**: data **digabung**. Yang belum ada ditambahkan; yang sudah ada **tidak diubah**. Cadangan dibuat otomatis sebelum impor, lalu muncul tabel berisi jumlah yang ditambahkan dan yang sudah ada.

Pindah ke komputer baru:

1. Pasang IB Ternak di komputer baru (bagian 2 atau 3).
2. Unduh JSON lengkap dari server lama.
3. Impor file itu di server baru.

## 9. Perawatan sehari-hari

Perintah di Linux/Raspberry Pi (dari folder `~/ib-ternak`):

| Keperluan | Perintah |
| --- | --- |
| Status | `./scripts/pos.sh status` |
| Melihat catatan kerja server | `./scripts/pos.sh log` (keluar: Ctrl+C) |
| Mematikan | `./scripts/pos.sh berhenti` |
| Menyalakan | `./scripts/pos.sh mulai` |
| **IP komputer berganti** (mis. pindah router) | `./scripts/pos.sh alamat`, lalu cetak/bagikan alamat baru dari halaman Pos IB. Sertifikat di HP **tidak** perlu dipasang ulang |
| Memperbarui aplikasi (butuh internet) | `./scripts/pos.sh perbarui` |

Server menyala otomatis setiap komputer dinyalakan.

## 10. Masalah umum

| Masalah | Penyebab dan solusi |
| --- | --- |
| HP tidak bisa membuka alamat | HP belum tersambung ke Wi-Fi pos, alamat IP berubah (jalankan `./scripts/pos.sh alamat`), atau firewall Windows belum diizinkan (bagian 3, langkah 6). Coba buka dari komputer pos sendiri: `https://localhost` |
| "Koneksi tidak pribadi" di HP | Sertifikat belum terpasang di HP itu (bagian 4), atau Anda membuka alamat lain dari yang tertulis di halaman Pos IB |
| `/sertifikat` tidak terunduh | Pastikan memakai `http://` (bukan `https://`). Atau salin sertifikat lewat kabel/WhatsApp (bagian 4) |
| Kamera tidak menyala di Scan | Aplikasi harus dibuka lewat `https://`. Izinkan kamera: ikon gembok di samping alamat → Izin → Kamera |
| Pemasangan lama di Raspberry Pi | Wajar untuk pertama kali (10–20 menit). Pastikan memakai Raspberry Pi OS **64-bit** |
| Lupa password admin | Admin dinas lain bisa mengatur ulang di menu **Pengguna**. Bila tidak ada admin lain, hubungi pengelola teknis |
| Ingin mengganti password sendiri | **Lainnya → Ganti password** (semua peran, butuh sambungan ke server pos) |
| Komputer pos rusak | Pasang di komputer baru, lalu pulihkan cadangan terakhir dari flashdisk (salin ke folder `backups/`, lalu `./scripts/pos.sh pulihkan <nama-file>`) atau impor JSON terakhir |

---

**Catatan teknis untuk pengelola:**

- Server dan aplikasi web berjalan dalam satu image Docker yang dibangun di perangkat itu sendiri.
- Caddy melayani HTTPS dengan CA lokal (`tls internal`) untuk alamat IP di `POS_HOST`.
- Database SQLite berada di volume Docker `ib-data`; cadangan di `./backups`.
- Lihat juga `docker-compose.yml`, `deploy/Caddyfile`, `scripts/install.sh`, dan `scripts/pos.sh`.

## 11. Server latihan (mode demo)

Untuk pelatihan dan uji coba lapangan (skenario di [`docs/UAT.md`](UAT.md)), pakai server
**terpisah** dari server sungguhan, berisi data contoh fiktif yang bisa dikembalikan seperti semula.

1. Pasang seperti biasa (bagian 2 atau 3), di komputer lain atau folder lain.
2. Di file `.env`, tambahkan baris:

   ```
   DEMO_MODE=1
   ```

   Bila database masih kosong, data contoh langsung terisi. Semua akun contoh memakai password
   `contoh123` (daftar akun di `docs/UAT.md`).
3. Nyalakan ulang: `./scripts/pos.sh mulai` (Windows: `docker compose up -d`).
4. Di aplikasi tampil pita kuning **"Mode latihan"**.

Mengembalikan data contoh setelah sesi pelatihan:

- Dari aplikasi: masuk sebagai admin dinas → **Pos IB** → **Reset data demo** → **Ya**.
- Dari komputer pos: `./scripts/pos.sh reset-demo`.

Semua catatan peserta hilang (cadangan dibuat dulu di folder `backups/`). Semua HP kembali ke
layar Masuk; setelah masuk lagi, data lama di HP dibuang otomatis, termasuk yang belum terkirim.
Catatan pemakaian di HP tetap ada, jadi unduh dulu dari setiap HP bila perlu
(Lainnya → Catatan pemakaian).

> Jangan pakai `DEMO_MODE=1` untuk data sungguhan. Tanpa `DEMO_MODE=1`, tombol dan perintah reset
> tidak berfungsi.
