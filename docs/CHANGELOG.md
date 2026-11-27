# Changelog — Portal Presensi & Keaktifan PSKSE UNSRAT

Seluruh catatan perubahan UI/UX, audit anti-slop, penyelarasan skala mobile, dan penyempurnaan fitur pada aplikasi PWA Presensi PSKSE UNSRAT.

---

## [1.2.0] — 2026-11-28

### Ringkasan Utama
Audit menyeluruh dan redesign seluruh halaman Beswan maupun BPH agar konsisten satu bahasa visual mobile-first yang minimalis, matte, bebas AI slop, serta proporsional di layar `375px–430px`.

---

### 1. Sistem Desain, Aksesibilitas & Skala Mobile
- **Penghapusan Outline Fokus Hijau Saat Klik ([assets/css/main.css](file:///home/mip/Data/capek%20aku%20mas/kseunsrat-absen/assets/css/main.css)):**
  - Menghapus cincin fokus hijau ganda (`0 0 0 3px #fff, 0 0 0 5px #047857`) pada input, select, dan textarea (`.ds-input`).
  - Mengganti umpan balik fokus input menjadi transisi warna latar tipis yang halus (`#F4F7F5` di atas kanvas, `#DFE7E2` di dalam kartu/bottom-sheet).
  - Menetapkan `--focus-ring` netral tipis (`rgb(24 24 27 / 0.22)`) khusus `:focus-visible` pada tombol dan tautan untuk navigasi keyboard.
- **Tata Letak & Header Mobile ([Screen.vue](file:///home/mip/Data/capek%20aku%20mas/kseunsrat-absen/components/ui/Screen.vue), [ScreenHeader.vue](file:///home/mip/Data/capek%20aku%20mas/kseunsrat-absen/components/ui/ScreenHeader.vue)):**
  - Merampingkan padding horizontal layar dari `px-5` (`20px`) ke `px-4` (`16px`) serta clearance bawah ke `pb-[104px]`.
  - Memperkecil tinggi header halaman (`pt-4 pb-3`), judul `18px`, dan tombol kembali `40×40px`.
- **Empty & Error State ([EmptyState.vue](file:///home/mip/Data/capek%20aku%20mas/kseunsrat-absen/components/ui/EmptyState.vue), [ErrorState.vue](file:///home/mip/Data/capek%20aku%20mas/kseunsrat-absen/components/ui/ErrorState.vue)):**
  - Mengurangi padding vertikal (`py-9 → py-6`) dan ukuran ilustrasi (`96px → 80px`) agar tidak memenuhi layar ponsel.
- **Navigasi Bawah Apple Liquid Glass ([FloatingBottomNav.vue](file:///home/mip/Data/capek%20aku%20mas/kseunsrat-absen/components/ui/FloatingBottomNav.vue)):**
  - Merampingkan tinggi dock (`p-1`, `py-1`, ikon `19px`, label `10.5px`) dengan pil lensa putih aktif yang meluncur mulus (`translateX`, `360ms cubic-bezier(0.34, 1.28, 0.64, 1)`) di atas dock kaca refraktif.

---

### 2. Portal Beswan
- **Beranda ([pages/index.vue](file:///home/mip/Data/capek%20aku%20mas/kseunsrat-absen/pages/index.vue)):**
  - Menghapus seluruh `ring-1` outline pada kartu putih, tombol BPH, dan avatar agar pemisahan permukaan murni dari kontras terhadap kanvas `#EAF0EC`.
  - Merampingkan skala Hero Card mesh-gradient (`p-4`, `rounded-[24px]`, judul `18px`), metrik 2×2 (`p-3.5`, angka `22px`), dan avatar header (`38×38px`).
  - Mengubah kartu **Perolehan Poin** menjadi **matte `bg-ink` (`#18181B`)** tanpa efek glow, dipadukan dengan smooth SVG area chart interaktif.
- **Pengajuan Izin ([pages/izin.vue](file:///home/mip/Data/capek%20aku%20mas/kseunsrat-absen/pages/izin.vue)):**
  - Mengganti kotak kuota mint datar dan tombol terpisah menjadi **Kartu Kuota Mesh-Gradient** (`p-4`, `rounded-[24px]`, angka `26px`) lengkap dengan **8-slot indikator kuota** dan tombol putih `+ Ajukan` di dalam kartu.
  - Mengelompokkan riwayat pengajuan dalam satu kartu putih berpemisah `divide-y divide-hairline`, tanpa lingkaran ikon pastel dan tanpa tumpukan pil status.
- **Profil Beswan ([pages/profil.vue](file:///home/mip/Data/capek%20aku%20mas/kseunsrat-absen/pages/profil.vue)):**
  - Mengubah kartu identitas atas ke **matte `bg-ink` (`#18181B`)** dengan avatar anonim berkontras tinggi (`52×52px`).
  - Menghapus seluruh lingkaran abu-abu (`ds-icon-pill`) di baris detail, ajakan pasang PWA, dan ketentuan poin.
- **Login & Scan QR ([pages/login.vue](file:///home/mip/Data/capek%20aku%20mas/kseunsrat-absen/pages/login.vue), [pages/scan.vue](file:///home/mip/Data/capek%20aku%20mas/kseunsrat-absen/pages/scan.vue)):**
  - Merampingkan ukuran medali login (`196px → 148px`) dan judul (`22px`) agar muat nyaman tanpa scroll di ponsel kecil.
  - Merampingkan ilustrasi sukses presensi (`128px → 96px`), kartu poin (`p-4`), serta kartu input PIN (`p-4`, kotak PIN `h-12`).

---

### 3. Portal BPH (Pengurus)
- **Dashboard BPH ([pages/bph/index.vue](file:///home/mip/Data/capek%20aku%20mas/kseunsrat-absen/pages/bph/index.vue)):**
  - Menggabungkan 3 kartu klasifikasi (`HIJAU`, `KUNING`, `MERAH`) menjadi **1 kartu 3-kolom menyatu** (`divide-x divide-hairline`) tanpa 3 ikon lingkaran berulang.
  - Mengubah grafik **Kehadiran per Kegiatan** ke **kartu gelap matte (`bg-ink`)** dengan area chart modern (`variant="area" :dark="true"`).
  - Mengelompokkan *Kontrol Cepat* dan *Radar Surat Peringatan* ke daftar `divide-y divide-hairline` tanpa lingkaran ikon warna-warni.
- **Manajemen Agenda ([pages/bph/agenda.vue](file:///home/mip/Data/capek%20aku%20mas/kseunsrat-absen/pages/bph/agenda.vue)):**
  - Menghapus tombol full-width raksasa di setiap baris agenda dan menggantinya dengan aksi inline kompak (`h-8`) di kanan bawah (`Proyektor`, `Tutup`, `Buka`, `Buka lagi`).
  - Menambahkan kolom tanggal ringkas di kiri (`border-r border-hairline`) dan merampingkan input pencarian menjadi kapsul tipis (`py-2.5 rounded-full`).
- **Verifikasi & Pembinaan ([pages/bph/verifikasi.vue](file:///home/mip/Data/capek%20aku%20mas/kseunsrat-absen/pages/bph/verifikasi.vue)):**
  - Mengubah sub-filter izin (`Menunggu | Disetujui | Ditolak`) menjadi **tab teks bergaris bawah** agar tidak bertumpuk dua bar pil hitam.
  - Merampingkan tombol `Tolak` dan `Setujui` menjadi aksi kompak inline sejajar tautan `Surat izin ↗`.
  - Memperbarui tab *Poin Proker* ke kartu aksi matte `bg-ink` tanpa ikon lingkaran mint, serta mengelompokkan catatan *Insiden* dengan `divide-y divide-hairline`.
- **Radar SP ([pages/bph/radar.vue](file:///home/mip/Data/capek%20aku%20mas/kseunsrat-absen/pages/bph/radar.vue)):**
  - Mengelompokkan daftar per tingkat SP dalam satu kartu `divide-y divide-hairline` tanpa lingkaran ikon dan tanpa kotak catatan bersarang.
- **Laporan & Peringkat Keaktifan ([pages/bph/laporan.vue](file:///home/mip/Data/capek%20aku%20mas/kseunsrat-absen/pages/bph/laporan.vue)):**
  - Memperbarui kartu identitas laporan ke matte `bg-ink`, menyatukan tombol ekspor ke daftar `divide-y divide-hairline` tanpa lingkaran ikon, dan merapikan rekomendasi SP.
  - Mengubah **Lampiran Persentase Keaktifan** menjadi **Peringkat Keaktifan** yang diurutkan otomatis berdasarkan **persentase hadir tertinggi → poin tertinggi → alfa tersedikit**, lengkap dengan nomor urut peringkat dan persentase bersih tanpa pil pastel.
- **Layar Proyektor QR ([pages/bph/proyektor/[id].vue](file:///home/mip/Data/capek%20aku%20mas/kseunsrat-absen/pages/bph/proyektor/%5Bid%5D.vue)):**
  - Menghapus eyebrow pill di atas judul dan kotak mint di dalam kartu QR (PIN Sesi dipisah garis tipis `border-t border-hairline`).
  - Menghapus lingkaran pastel pada metrik `Sudah hadir` / `Tepat waktu` serta merapikan daftar *Presensi Masuk* dengan `divide-y divide-hairline`.
