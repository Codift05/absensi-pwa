# Buku Panduan Penggunaan `absen.kse`
**Portal Presensi & Monitoring Keaktifan Beswan**  
Paguyuban Sabua Karya Salemba Empat — Universitas Sam Ratulangi (PSKSE UNSRAT)  
Periode Kepengurusan 2026–2027 · Akses Web: `https://absen.kseunsrat.web.id`

---

## Daftar Isi

1. [Mengenal `absen.kse` & Cara Pasang di HP (PWA)](#1-mengenal-absenkse--cara-pasang-di-hp-pwa)
2. [Panduan untuk Beswan](#2-panduan-untuk-beswan)
   - [2.1 Masuk ke Akun](#21-masuk-ke-akun)
   - [2.2 Membaca Beranda Beswan](#22-membaca-beranda-beswan)
   - [2.3 Melakukan Presensi (QR Dinamis / PIN 6 Digit + Jam Masuk + GPS Opsional)](#23-melakukan-presensi-qr-dinamis--pin-6-digit--jam-masuk--gps-opsional)
   - [2.4 Mengajukan Izin Daring](#24-mengajukan-izin-daring)
   - [2.5 Melihat Riwayat & Profil](#25-melihat-riwayat--profil)
   - [2.6 Ringkasan Aturan Poin, Kuota Izin & Radar SP](#26-ringkasan-aturan-poin-kuota-izin--radar-sp)
3. [Panduan Pengurus Kelola Paguyuban](#3-panduan-pengurus-kelola-paguyuban)
   - [3.1 Siapa yang Dapat Mengakses Kelola Paguyuban?](#31-siapa-yang-dapat-mengakses-kelola-paguyuban)
   - [3.2 Dashboard BPH](#32-dashboard-bph)
   - [3.3 Manajemen Agenda & Pengaturan Batas Lokasi GPS (Opsional)](#33-manajemen-agenda--pengaturan-batas-lokasi-gps-opsional)
   - [3.4 Layar Proyektor QR & Menutup Presensi](#34-layar-proyektor-qr--menutup-presensi)
   - [3.5 Verifikasi Izin, Bonus Proker & Insiden](#35-verifikasi-izin-bonus-proker--insiden)
   - [3.6 Kelola Beswan & Koreksi Presensi](#36-kelola-beswan--koreksi-presensi)
   - [3.7 Radar SP & Ekspor Laporan Yayasan (XLSX / DOCX / CSV / Cetak)](#37-radar-sp--ekspor-laporan-yayasan-xlsx--docx--csv--cetak)
4. [Panduan Khusus Super Admin](#4-panduan-khusus-super-admin)
5. [Pemecahan Masalah (Troubleshooting)](#5-pemecahan-masalah-troubleshooting)

---

## 1. Mengenal `absen.kse` & Cara Pasang di HP (PWA)

`absen.kse` adalah **Progressive Web App (PWA)** resmi PSKSE UNSRAT untuk mencatat kehadiran, menghitung poin keaktifan sesuai Pedoman Dasar, mengelola perizinan daring, hingga menyusun laporan triwulan Yayasan KSE. Aplikasi ini dibuka lewat browser HP tanpa perlu mengunduh dari Play Store atau App Store.

### Cara Memasang ke Layar Utama (*Add to Home Screen*)

**Android (Google Chrome):**
1. Buka `https://absen.kseunsrat.web.id` di Chrome.
2. Ketuk ikon titik tiga (`⋮`) di pojok kanan atas.
3. Pilih **Tambahkan ke Layar Utama** (*Add to Home screen*) atau **Instal aplikasi**.
4. Ketuk **Instal / Tambahkan**. Ikon `absen.kse` akan muncul di layar utama HP.

**iPhone / iPad (Safari):**
1. Buka `https://absen.kseunsrat.web.id` di **Safari** (wajib Safari agar bisa dipasang).
2. Ketuk ikon **Share** (kotak dengan panah ke atas) di bagian bawah layar.
3. Geser ke bawah lalu pilih **Add to Home Screen** (*Tambah ke Layar Utama*).
4. Ketuk **Add** di pojok kanan atas.

---

## 2. Panduan untuk Beswan

### 2.1 Masuk ke Akun
1. Buka aplikasi, ketuk tombol panah **Lanjut** pada layar pembuka.
2. Pilih tab **Beswan** (atau **Pengurus BPH** bila kamu memiliki akses Kelola Paguyuban).
3. Masukkan **Nomor Registrasi KSE** (contoh: `10343169`) dan **Kata Sandi** yang diberikan oleh Sekretaris BPH.
4. Ketuk **Masuk**. Sesi login akan tersimpan otomatis hingga 30 hari.

> **Lupa atau belum menerima kata sandi?** Hubungi Sekretaris BPH PSKSE UNSRAT untuk bantuan reset akun.

### 2.2 Membaca Beranda Beswan
Pada halaman **Beranda**, kamu dapat langsung melihat:
- **Kartu Agenda Aktif**: kegiatan yang sedang dibuka presensinya saat ini (lengkap dengan tombol cepat **Scan QR** / **PIN**).
- **Total Poin**: akumulasi poin kehadiran dan poin bonus proker.
- **Tingkat Hadir (%)**: persentase `(HADIR + IZIN disetujui) / total kegiatan wajib yang sudah ditutup`.
- **Kuota Izin (`/ 8`)**: jumlah izin yang sudah disetujui dari kuota maksimal 8 kali per periode.
- **Catatan Alfa & Radar SP**: jumlah ketidakhadiran tanpa keterangan beserta status aman / rekomendasi SP.
- **Grafik Perolehan Poin**: ringkasan perkembangan poin per bulan.

### 2.3 Melakukan Presensi (QR Dinamis / PIN 6 Digit + Jam Masuk + GPS Opsional)

1. Buka menu **Scan** (ikon QR di tengah bilah navigasi bawah).
2. **Periksa kolom Jam Masuk (WITA)** di bagian atas layar:
   - Secara default, kolom ini sudah terisi **jam saat ini (WITA)**.
   - Jika kamu sudah datang lebih awal sebelum panitia membuka QR/PIN, kamu dapat mengubah jam masuk sesuai jam kedatanganmu.
   - **Batasan sistem**: jam masuk tidak boleh lebih maju dari jam sekarang (toleransi penyesuaian jam perangkat 2 menit).
3. Pilih salah satu metode verifikasi:
   - **Pindai QR Code**: arahkan kamera ke layar proyektor panitia. Kode QR berganti otomatis setiap **20 detik** (TOTP), jadi pastikan memindai kode yang sedang tampil.
   - **Gunakan PIN 6 Digit**: ketuk tombol **Gunakan PIN 6 Digit**, lalu masukkan 6 angka PIN sesi yang dibacakan/ditampilkan panitia.
4. **Verifikasi Lokasi GPS (hanya jika diaktifkan panitia)**:
   - Untuk kegiatan **Online** (Zoom/Meet) atau kegiatan **Offline** yang tidak menyalakan batas GPS, presensi langsung diproses tanpa meminta lokasi.
   - Untuk kegiatan **Offline** yang menyalakan batas jarak GPS (default **500 meter**, dapat diatur panitia), browser akan meminta izin lokasi. Pilih **Allow / Izinkan**.
   - Jika posisimu berada di dalam radius yang ditentukan, presensi langsung tercatat. Jika di luar radius, sistem akan menampilkan perkiraan jarakmu dari titik kegiatan.
5. Setelah berhasil, layar **Presensi Tercatat** menampilkan nama kegiatan, jam masuk, status waktu, dan poin yang kamu peroleh.

> **Catatan**: Satu akun hanya bisa tercatat hadir satu kali per kegiatan. Jika kamu sebelumnya sudah mengajukan izin lalu ternyata bisa hadir dan melakukan scan/PIN, statusmu otomatis diperbarui menjadi **HADIR**.

### 2.4 Mengajukan Izin Daring
1. Buka tab **Izin** di bilah navigasi bawah, lalu ketuk **+ Ajukan**.
2. Pilih agenda kegiatan dan jenis izin:
   - **Izin Reguler (H-1)**: wajib diajukan paling lambat **H-1** sebelum tanggal kegiatan dan **wajib melampirkan tautan surat izin** sesuai format pengurus inti.
   - **Izin Darurat (Hari-H)**: khusus diajukan pada **hari pelaksanaan** kegiatan untuk kondisi mendesak (kecelakaan, kedukaan keluarga inti, kambuhnya penyakit kronis, atau kebijaksanaan pengurus inti).
3. Tuliskan alasan yang jelas (minimal 10 karakter) lalu kirim.
4. Status pengajuan (`Menunggu`, `Disetujui`, `Ditolak`) dapat dipantau langsung di halaman **Izin**.

### 2.5 Melihat Riwayat & Profil
- **Riwayat**: menampilkan seluruh catatan presensimu beserta filter (`Semua`, `Hadir`, `Izin`, `Alfa`), jam masuk, dan poin per kegiatan.
- **Profil**: menampilkan identitas resmi beswan (No. Reg, kelompok studi, status anggota, jabatan), ringkasan ketentuan poin, serta tombol **Keluar**.

### 2.6 Ringkasan Aturan Poin, Kuota Izin & Radar SP

#### Bobot Poin Dasar Kegiatan (Pasal 13)
| Kategori Kegiatan | Hadir Penuh | Alfa | Izin Disetujui |
|---|---:|---:|---:|
| Kegiatan Yayasan KSE & Donatur (Khusus Camp) | +25 | -15 | 0 |
| Kegiatan / Rapat Yayasan KSE & Donatur | +20 | -15 | 0 |
| Kegiatan Opsional Yayasan / Umum (Sukarela) | +15 | 0 | 0 |
| Kegiatan Offline Paguyuban Sabua KSE UNSRAT | +15 | -10 | 0 |
| Kegiatan Online Paguyuban Sabua KSE UNSRAT | +10 | -10 | 0 |
| Rapat Offline Kepanitiaan Paguyuban | +10 | -10 | 0 |
| Rapat Online Kepanitiaan Paguyuban | +5 | -10 | 0 |

#### Ketentuan Keterlambatan & Ketuntasan
- **Terlambat 0 – 30 menit**: **100%** poin penuh.
- **Terlambat 31 – 60 menit**: **50%** poin penuh (mendukung desimal, mis. `7,5` atau `2,5`).
- **Terlambat > 60 menit**: **1 poin** mutlak.
- **Tidak mengikuti sampai tuntas**: poin dipotong **50%** dari nilai kedatangan (kembali **100%** jika ada bukti darurat terverifikasi ≤ 1×24 jam).

#### Kuota Izin, Klasifikasi Keaktifan & Radar SP
- **Kuota Izin**: maksimal **8 kali** izin disetujui per periode kepengurusan. Izin resmi tidak menggugurkan persentase keaktifan, tetapi bernilai **0 poin**.
- **Klasifikasi Keaktifan**:
  - **HIJAU**: kehadiran `≥ 70%`
  - **KUNING**: kehadiran `40% – 69,9%`
  - **MERAH**: kehadiran `< 40%`
- **Radar Surat Peringatan (SP)**:
  - **3× Alfa** → Rekomendasi **SP-1**
  - **6× Alfa** → Rekomendasi **SP-2**
  - **9× Alfa** → Rekomendasi **SP-3 (Pemberhentian)**

---

## 3. Panduan Pengurus Kelola Paguyuban

### 3.1 Siapa yang Dapat Mengakses Kelola Paguyuban?
Portal **Kelola Paguyuban (`/bph`)** dibatasi hanya untuk:
- **Super Admin**, dan
- **Pengurus yang diberi izin oleh Super Admin** (secara awal: **Ketua Paguyuban** dan **Wakil/Sekretaris**).

Pengurus yang memiliki izin akan melihat tombol pemindah mode **Kelola Paguyuban** di halaman **Beranda**. Jika izin dicabut oleh Super Admin, akses ke seluruh halaman dan API `/bph/*` otomatis tertutup seketika.

### 3.2 Dashboard BPH
Menampilkan ringkasan keaktifan seluruh beswan aktif yang dapat disaring per triwulan (`TW 1` – `TW 4`, atau `Semua`):
- Jumlah beswan berstatus **HIJAU**, **KUNING**, dan **MERAH**.
- Grafik persentase kehadiran per kegiatan.
- Pintasan cepat ke Manajemen Agenda, Verifikasi Izin, Kelola Beswan, Radar SP, dan Laporan.

### 3.3 Manajemen Agenda & Pengaturan Batas Lokasi GPS (Opsional)
Buka **Dashboard BPH → Manajemen Agenda** (`/bph/agenda`):
1. Ketuk tombol **`+`** di kanan atas untuk membuat agenda baru (atau ikon pensil pada agenda yang sudah ada untuk mengubahnya).
2. Isi **Nama Agenda**, pilih **Kategori Kegiatan** (bobot poin & penalti alfa terisi otomatis), **Tanggal**, **Jam Mulai**, **Jam Selesai**, dan **Lokasi**.
3. **Batas Jarak GPS (Opsional — khusus kegiatan Offline)**:
   - Untuk kategori **Online** (`Paguyuban Online` / `Rapat Online`), batas jarak GPS **otomatis nonaktif**.
   - Untuk kategori **Offline**, tersedia sakelar opsional **Aktifkan batas jarak GPS (opsional)**:
     - **Matikan** jika tidak ingin mewajibkan GPS (lebih toleran bila lokasi sulit sinyal).
     - **Nyalakan** jika ingin membatasi presensi dalam radius lokasi:
       - Ketuk **Ambil Lokasi Sekarang (GPS)** saat berada di lokasi kegiatan, **atau**
       - Tempel koordinat (contoh: `1.4561, 124.8266`) atau tautan **Google Maps** ke kolom koordinat lalu ketuk **Pakai**.
       - Atur **Radius Maksimal (meter)** — default **500 m** (tersedia pilihan cepat `250m`, `500m`, `1000m`, atau isi angka bebas antara `50`–`5000` meter).
4. Centang **Langsung buka presensi** jika agenda ingin langsung bisa di-scan beswan, lalu ketuk **Simpan Agenda**.

> **Saat mengubah agenda yang sudah memiliki presensi**: jika tanggal, jam mulai, atau kategori diubah, sistem otomatis menghitung ulang seluruh poin beswan pada agenda tersebut secara atomik agar data tetap akurat.

### 3.4 Layar Proyektor QR & Menutup Presensi
1. Pada daftar agenda berstatus **Presensi dibuka**, ketuk **Proyektor** (`/bph/proyektor/[id]`).
2. Tampilkan layar ini di proyektor atau bagikan di rapat:
   - **QR Code Dinamis** berganti otomatis setiap **20 detik** langsung di browser panitia.
   - **PIN Sesi 6 Digit** tampil di bawah QR sebagai alternatif jika beswan kesulitan memindai kamera.
   - Daftar **Presensi Masuk** di sisi kanan diperbarui otomatis setiap 5 detik.
3. Setelah kegiatan selesai, ketuk **Tutup** (di layar proyektor atau daftar agenda):
   - Beswan dengan izin berstatus **APPROVED** otomatis tercatat **IZIN** (`0` poin).
   - Beswan aktif yang belum memiliki catatan presensi otomatis tercatat **ALFA** dengan penalti sesuai kategori (dikecualikan untuk kegiatan **Yayasan Opsional** yang tidak memiliki penalti alfa).

### 3.5 Verifikasi Izin, Bonus Proker & Insiden
Buka **Verifikasi & Pembinaan** (`/bph/verifikasi`):
- **Tab Izin**: tinjau pengajuan izin, cek tautan surat izin, lalu ketuk **Setujui** atau **Tolak** (bisa sertakan catatan). Jika izin disetujui setelah agenda terlanjur ditutup, baris **ALFA** milik beswan tersebut otomatis terkoreksi menjadi **IZIN** (`0` poin). Sistem juga otomatis menolak persetujuan jika kuota izin beswan sudah mencapai `8/8`.
- **Tab Poin Proker**: berikan poin bonus (1–100) untuk pelaksanaan program kerja divisi non-kepanitiaan.
- **Tab Insiden**: catat kronologi pelanggaran/pembinaan untuk lampiran laporan observasi.

### 3.6 Kelola Beswan & Koreksi Presensi
Buka **Kelola Beswan** (`/bph/beswan`):
- Cari nama atau Nomor Registrasi beswan, lalu ketuk profilnya untuk melihat seluruh lini masa kehadirannya (termasuk kegiatan tanpa catatan).
- Ketuk baris kegiatan mana pun untuk melakukan **koreksi presensi** (`HADIR`, `IZIN`, `ALFA`, jam masuk, tanda tidak tuntas 50%, atau pengecualian bukti darurat 100%). Setiap koreksi wajib disertai alasan dan mencatat siapa yang mengubah serta waktunya.

### 3.7 Radar SP & Ekspor Laporan Yayasan (XLSX / DOCX / CSV / Cetak)
- **Radar SP** (`/bph/radar`): memantau beswan yang mencapai ambang SP-1 (≥3 alfa), SP-2 (≥6 alfa), atau SP-3 (≥9 alfa) beserta status pembinaannya.
- **Laporan & Peringkat Keaktifan** (`/bph/laporan`): pilih triwulan lalu unduh laporan resmi sekali klik dalam format **Excel (.xlsx)**, **Word (.docx)**, **CSV (.csv)**, atau buka tampilan **Cetak / Simpan PDF** (`/bph/cetak`).

---

## 4. Panduan Khusus Super Admin

Super Admin memiliki kendali penuh atas siapa saja pengurus yang boleh membuka portal **Kelola Paguyuban (`/bph/*`)**:

1. Masuk menggunakan akun **Super Admin**, lalu buka **Kelola Paguyuban → Kelola Beswan** (`/bph/beswan`).
2. Di daftar beswan, akun yang memiliki akses akan ditandai label **Super Admin** atau **Kelola**.
3. Ketuk nama beswan/pengurus yang ingin diatur izinnya.
4. Pada kartu **Akses Kelola Paguyuban** di bawah ringkasan poin:
   - Ketuk **Izinkan** untuk memberikan akses Kelola Paguyuban.
   - Ketuk **Cabut Izin** untuk mencabut aksesnya.
5. Perubahan berlaku **seketika** tanpa perlu menunggu beswan tersebut keluar (logout) dari aplikasi.

---

## 5. Pemecahan Masalah (Troubleshooting)

| Kendala | Penyebab & Solusi |
|---|---|
| **Kamera QR tidak muncul** | Pastikan izin kamera untuk browser sudah diizinkan di pengaturan HP. Alternatif tercepat: ketuk **Gunakan PIN 6 Digit** dan masukkan PIN sesi dari panitia. |
| **Muncul pesan "Kode QR sudah kedaluwarsa"** | Kode QR berganti setiap 20 detik. Arahkan ulang kamera ke layar proyektor panitia. |
| **Muncul pesan "Jam masuk tidak boleh melebihi waktu sekarang"** | Jam yang diisi pada kolom **Jam Masuk (WITA)** lebih maju dari waktu sekarang. Sesuaikan ke jam kedatangan aktual atau biarkan sesuai jam saat ini. |
| **Muncul pesan "Izin lokasi ditolak"** | Kegiatan offline tersebut mengaktifkan batas jarak GPS. Buka pengaturan izin situs di Chrome/Safari → ubah **Location / Lokasi** menjadi **Allow**, lalu ulangi presensi. |
| **Muncul pesan "Lokasi kamu di luar radius"** | Pastikan GPS HP dalam mode akurasi tinggi, dekati lokasi kegiatan dalam radius yang ditetapkan panitia (default 500 m), lalu coba kembali. Jika terjadi kendala sinyal GPS massal, pengurus dapat mematikan toggle batas jarak GPS di menu **Ubah Agenda**. |
| **Tidak bisa membuka menu Kelola Paguyuban** | Akses dibatasi oleh Super Admin. Hubungi Super Admin (Wakil Ketua Paguyuban) jika akunmu memerlukan izin akses. |
| **Sudah tercatat hadir padahal ingin scan ulang** | Sistem mencegah presensi ganda. Cek tab **Riwayat** untuk memastikan kehadiranmu sudah masuk. |
