# Portal Presensi & Keaktifan PSKSE UNSRAT

Progressive Web App presensi dan monitoring keaktifan beswan
**Paguyuban Sabua Karya Salemba Empat — Universitas Sam Ratulangi Manado**
(periode 2025–2026), dibangun sesuai PRD dan Design System resmi.

Domain target: `absen.kseunsrat.web.id` · Biaya operasional: **Rp0 (100% free tier)**

---

## Ringkasan Teknis

| Lapisan | Teknologi |
|---|---|
| Frontend & PWA | Nuxt 3 + Vue 3 + TypeScript + Tailwind CSS v4 + `@vite-pwa/nuxt` |
| Backend | Nitro Server Engine (serverless) di Vercel Hobby |
| Database | Neon Serverless PostgreSQL (`ap-southeast-1`) + Drizzle ORM |
| Autentikasi | Nomor Registrasi KSE + scrypt, JWT dalam HttpOnly cookie |
| Keamanan presensi | Dynamic QR (TOTP HMAC-SHA1, 20 detik) + PIN Sesi 6 digit |
| Ekspor laporan | XLSX, DOCX, CSV dibangun langsung dari OOXML + `fflate` |

Tanpa foto selfie, tanpa validasi GPS, tanpa layanan berbayar pihak ketiga.

---

## Menjalankan di Lokal

```bash
# 1. Dependensi
npm install

# 2. Konfigurasi
cp .env.example .env     # isi DATABASE_URL dan JWT_SECRET

# 3. Skema database
npm run db:push

# 4. Data master (63 beswan + kegiatan contoh)
npm run db:seed

# 5. Jalankan
npm run dev
```

Akun hasil seeding:

| Peran | Nomor Registrasi | Kata sandi |
|---|---|---|
| BPH (Ketua Paguyuban) | `KSE-2025-001` | `SabuaKSE2025` |
| Beswan | `KSE-2025-010` | `SabuaKSE2025` |

Ganti kata sandi lewat `SEED_PASSWORD` sebelum menjalankan seeding di produksi.

### Database lokal cepat (opsional)

```bash
podman run -d --name psk-pg -p 55432:5432 \
  -e POSTGRES_USER=psk -e POSTGRES_PASSWORD=psk -e POSTGRES_DB=pskabsen \
  docker.io/library/postgres:16-alpine

# DATABASE_URL="postgresql://psk:psk@127.0.0.1:55432/pskabsen"
```

---

## Deploy ke Produksi

1. **Neon** — buat project di region Singapore (`ap-southeast-1`), salin
   connection string **jalur pooled** (mengandung `-pooler`). Sistem memberi
   peringatan di log bila jalur non-pooled dipakai, karena koneksi dapat habis
   saat 63 beswan memindai QR bersamaan.
2. **Vercel** — import repositori, lalu isi Environment Variables:
   - `DATABASE_URL` → connection string pooled Neon
   - `JWT_SECRET` → string acak ≥ 32 karakter
3. Jalankan `npm run db:push` dan `npm run db:seed` sekali dari lokal dengan
   `DATABASE_URL` produksi.
4. Arahkan domain `absen.kseunsrat.web.id` ke proyek Vercel.

Beswan memasang aplikasi lewat **Add to Home Screen** (Chrome Android / Safari iOS).
Tidak perlu Play Store maupun App Store.

---

## Aturan Bisnis yang Ditanamkan

### Matriks bobot poin (Pasal 13 Ayat 1 & 2)

| Kode | Kegiatan | Hadir | Alfa | Izin |
|---|---|---|---|---|
| `YAYASAN_CAMP` | Kegiatan Yayasan KSE & Donatur (Camp) | +25 | −15 | 0 |
| `YAYASAN_REG` | Kegiatan/Rapat Yayasan KSE & Donatur | +20 | −15 | 0 |
| `PAGUYUBAN_OFF` | Kegiatan Offline Paguyuban | +15 | −10 | 0 |
| `PAGUYUBAN_ON` | Kegiatan Online Paguyuban | +10 | −10 | 0 |
| `RAPAT_OFF` | Rapat Offline Kepanitiaan | +10 | −10 | 0 |
| `RAPAT_ON` | Rapat Online Kepanitiaan | +5 | −10 | 0 |
| `PROKER_BONUS` | Program kerja divisi non-kepanitiaan | custom | — | — |

### Keterlambatan & ketuntasan (Pasal 13 Ayat 3 & 4)

- 0–30 menit → **100%** poin
- 31–60 menit → **50%** poin (mendukung desimal: 7,5 · 2,5)
- \> 60 menit → **1 poin** mutlak
- Pulang sebelum tuntas → poin dipotong **50%**
- Bukti darurat terverifikasi ≤ 1×24 jam → poin kembali **100%**

### Perizinan & sanksi

- Kuota izin maksimal **8 kali** per periode (Pasal 9 Ayat 6); izin reguler
  wajib H-1 dengan surat pengurus inti, izin hari-H hanya untuk kondisi darurat.
- Radar SP (Pasal 12 Ayat 2): **3× alfa → SP-1**, **6× → SP-2**, **9× → SP-3**.
- Klasifikasi Yayasan: **HIJAU** ≥ 70% · **KUNING** 40–69,9% · **MERAH** < 40%.

Seluruh aturan terpusat di [`server/utils/points.ts`](server/utils/points.ts).

---

## Struktur Proyek

```
assets/css/main.css            Design token (warna, tipografi, radius, komponen)
components/ui/                 UI Kit: AppShell, FloatingBottomNav, MetricTile,
                               RoundedBarChart, ActivityFeedItem, BottomSheet, …
composables/                   useAuth, useToast, useTotp (TOTP Web Crypto), useApi
pages/                         Portal Beswan (/, /scan, /riwayat, /izin, /profil)
pages/bph/                     Dashboard BPH, agenda, verifikasi, radar SP,
                               laporan, pratinjau cetak, layar proyektor
server/api/                    Endpoint auth, beswan, dan BPH
server/database/schema.ts      6 tabel utama + indeks komposit
server/utils/points.ts         Mesin kalkulator poin Pedoman Dasar
server/utils/totp.ts           Dynamic QR TOTP 20 detik
server/utils/ooxml.ts          Generator XLSX & DOCX ringan
server/utils/report.ts         Penyusun Laporan Observasi Yayasan KSE
scripts/seed.ts                Seeding 63 beswan + data contoh
```

---

## Optimasi Performa

1. **Edge load balancing** — aset dan API tersebar otomatis lewat CDN Vercel.
2. **Connection pooling** — Neon dipakai lewat jalur `-pooler`.
3. **Server-side pagination** 15–20 baris + **debounce pencarian 300 ms**.
4. **Zero-query QR** — token TOTP dihitung di browser panitia; live feed memakai
   **delta fetch** tiap 5 detik lewat parameter `since`.
5. **Double-submit lock** — `UNIQUE INDEX (user_id, event_id)` dengan
   `ON CONFLICT`, ditambah indeks komposit untuk verifikasi presensi cepat.

---

## Perintah

| Perintah | Keterangan |
|---|---|
| `npm run dev` | Server pengembangan |
| `npm run build` | Build produksi |
| `npm run db:push` | Sinkronkan skema ke database |
| `npm run db:seed` | Isi data master |
| `npm run db:studio` | Drizzle Studio |
| `npx nuxi typecheck` | Pemeriksaan tipe |
