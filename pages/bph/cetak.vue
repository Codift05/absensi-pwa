<script setup lang="ts">
import { Printer, ArrowLeft } from 'lucide-vue-next'

/**
 * Pratinjau cetak A4 Laporan Observasi & Rekomendasi Paguyuban.
 * Gunakan dialog cetak browser untuk menyimpan sebagai PDF.
 */
definePageMeta({ layout: false })
useHead({ title: 'Pratinjau Cetak Laporan · PSKSE UNSRAT' })

const quarter = useState<string>('bph:quarter', () => 'ALL')
const { data: r } = await useFetch('/api/bph/report', { lazy: true, query: { quarter } })

function cetak() {
  if (import.meta.client) window.print()
}

const STATUS_COLOR: Record<string, string> = { HIJAU: '#111111', KUNING: '#B45309', MERAH: '#C2410C' }
</script>

<template>
  <div class="print-shell fixed inset-0 flex flex-col bg-canvas">
    <!-- Bilah aksi tetap di atas (tidak ikut tercetak) -->
    <header class="no-print shrink-0 border-b border-hairline bg-canvas px-4 pb-3 pt-safe">
      <div class="mx-auto flex max-w-[820px] items-center justify-between gap-3 pt-2.5">
        <NuxtLink
          to="/bph/laporan"
          class="ds-tap inline-flex h-10 items-center gap-1.5 rounded-full bg-surface px-4 text-caption font-semibold text-ink"
        >
          <ArrowLeft :size="16" :stroke-width="2.2" /> Kembali
        </NuxtLink>
        <button
          type="button"
          class="ds-tap inline-flex h-10 items-center gap-1.5 rounded-full bg-ink px-4 text-caption font-semibold text-white"
          @click="cetak"
        >
          <Printer :size="16" :stroke-width="2.2" /> Cetak / Simpan PDF
        </button>
      </div>
    </header>

    <!-- Area gulir penuh agar seluruh laporan bisa dilihat dari atas sampai tanda tangan -->
    <div class="print-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-none px-3 py-4 pb-safe sm:px-5 sm:py-6">
      <article v-if="r" class="sheet mx-auto max-w-[820px] overflow-x-auto rounded-[20px] bg-white px-4 py-6 text-[#111827] sm:px-10 sm:py-10">
      <header class="mb-6 border-b-2 border-[#A3F752] pb-4 text-center">
        <h1 class="text-[20px] font-extrabold uppercase tracking-wide">{{ r.identity.judul }}</h1>
        <p class="mt-1 text-[13px] font-semibold">{{ r.identity.paguyuban }}</p>
        <p class="text-[12px] text-[#6B7280]">{{ r.identity.universitas }} · Periode {{ r.identity.periode }}</p>
      </header>

      <!-- 1. Identitas -->
      <h2 class="rep-h">1. Identitas Laporan</h2>
      <table class="rep-table">
        <tbody>
          <tr><th class="w-[34%]">Periode Laporan</th><td>{{ r.identity.triwulan }}</td></tr>
          <tr><th>Rentang Tanggal</th><td>{{ r.identity.rentang }}</td></tr>
          <tr><th>Jumlah Beswan Aktif</th><td>{{ r.identity.totalBeswan }} orang</td></tr>
          <tr><th>Jumlah Kegiatan Terlaksana</th><td>{{ r.identity.totalKegiatan }} kegiatan</td></tr>
          <tr><th>Tanggal Cetak</th><td>{{ r.identity.dicetak }}</td></tr>
          <tr><th>Dokumen Acuan</th><td>Pedoman Dasar PSKSE UNSRAT (15 Agustus 2025)</td></tr>
        </tbody>
      </table>

      <!-- 2. Rekap kegiatan -->
      <h2 class="rep-h">2. Rekap Kegiatan dan Kehadiran</h2>
      <table class="rep-table">
        <thead>
          <tr>
            <th>No</th><th>Tanggal</th><th>Nama Kegiatan</th><th>Kategori</th>
            <th>Hadir</th><th>Izin</th><th>Alfa</th><th>% Hadir</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="e in r.events" :key="e.no">
            <td class="text-center">{{ e.no }}</td>
            <td>{{ e.tanggal }}</td>
            <td>{{ e.kegiatan }}</td>
            <td>{{ e.kategori }}</td>
            <td class="text-center">{{ e.hadir }}</td>
            <td class="text-center">{{ e.izin }}</td>
            <td class="text-center">{{ e.alfa }}</td>
            <td class="text-center">{{ e.persen }}%</td>
          </tr>
          <tr v-if="!r.events.length">
            <td colspan="8" class="text-center text-[#6B7280]">Belum ada kegiatan terlaksana pada periode ini.</td>
          </tr>
        </tbody>
      </table>

      <!-- 3. Status keaktifan -->
      <h2 class="rep-h">3. Rekap Status Keaktifan</h2>
      <table class="rep-table">
        <thead>
          <tr><th>Klasifikasi</th><th>Keterangan</th><th>Jumlah Beswan</th><th>% dari Total</th></tr>
        </thead>
        <tbody>
          <tr v-for="c in r.classification" :key="c.status">
            <td class="font-bold" :style="{ color: STATUS_COLOR[c.status] }">{{ c.status }}</td>
            <td>{{ c.keterangan }}</td>
            <td class="text-center">{{ c.jumlah }}</td>
            <td class="text-center">{{ c.persenDariTotal }}%</td>
          </tr>
        </tbody>
      </table>

      <!-- 4. Rekomendasi SP -->
      <h2 class="rep-h">4. Rekomendasi Surat Peringatan</h2>
      <p class="mb-2 text-[11px] text-[#6B7280]">
        Berdasarkan Pasal 12 Ayat 2: 3 kali alfa → SP-1, 6 kali → SP-2, 9 kali → SP-3
        (rekomendasi pemberhentian kepada Yayasan Karya Salemba Empat).
      </p>
      <table class="rep-table">
        <thead>
          <tr><th>No</th><th>No. Registrasi</th><th>Nama Beswan</th><th>Alfa</th><th>Rekomendasi</th><th>%</th><th>Pembinaan</th></tr>
        </thead>
        <tbody>
          <tr v-for="s in r.spRecommendations" :key="s.no">
            <td class="text-center">{{ s.no }}</td>
            <td>{{ s.noReg }}</td>
            <td>{{ s.nama }}</td>
            <td class="text-center">{{ s.alfa }}</td>
            <td>{{ s.tingkat }}</td>
            <td class="text-center">{{ s.persen }}%</td>
            <td>{{ s.dibina }}</td>
          </tr>
          <tr v-if="!r.spRecommendations.length">
            <td colspan="7" class="text-center text-[#6B7280]">Tidak ada beswan yang menyentuh ambang batas SP.</td>
          </tr>
        </tbody>
      </table>

      <!-- 5. Insiden -->
      <h2 class="rep-h">5. Catatan Dugaan Pelanggaran / Insiden</h2>
      <table class="rep-table">
        <thead>
          <tr><th>No</th><th>Tanggal</th><th>Nama Beswan</th><th>Lokasi</th><th>Kronologi</th><th>Pembinaan</th></tr>
        </thead>
        <tbody>
          <tr v-for="i in r.incidents" :key="i.no">
            <td class="text-center">{{ i.no }}</td>
            <td>{{ i.tanggal }}</td>
            <td>{{ i.nama }}</td>
            <td>{{ i.lokasi }}</td>
            <td>{{ i.kronologi }}</td>
            <td>{{ i.pembinaan }}</td>
          </tr>
          <tr v-if="!r.incidents.length">
            <td colspan="6" class="text-center text-[#6B7280]">Tidak ada catatan insiden pada periode ini.</td>
          </tr>
        </tbody>
      </table>

      <!-- 6. Lampiran -->
      <h2 class="rep-h break-before">6. Lampiran Persentase Keaktifan Seluruh Beswan</h2>
      <table class="rep-table">
        <thead>
          <tr>
            <th>No</th><th>No. Reg</th><th>Nama Beswan</th><th>Kelompok</th>
            <th>H</th><th>I</th><th>A</th><th>Poin</th><th>%</th><th>Klasifikasi</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="a in r.appendix" :key="a.no">
            <td class="text-center">{{ a.no }}</td>
            <td>{{ a.noReg }}</td>
            <td>{{ a.nama }}</td>
            <td>{{ a.kelompok }}</td>
            <td class="text-center">{{ a.hadir }}</td>
            <td class="text-center">{{ a.izin }}</td>
            <td class="text-center">{{ a.alfa }}</td>
            <td class="text-center">{{ a.poin }}</td>
            <td class="text-center">{{ a.persen }}%</td>
            <td class="text-center font-semibold" :style="{ color: STATUS_COLOR[a.klasifikasi] }">
              {{ a.klasifikasi }}
            </td>
          </tr>
        </tbody>
      </table>

      <!-- Tanda tangan -->
      <section class="mt-10 flex justify-between gap-8 text-[12px]">
        <div class="w-[45%] text-center">
          <p>Mengetahui,</p>
          <p class="font-semibold">Ketua Paguyuban</p>
          <div class="h-16" />
          <p class="border-t border-[#111827] pt-1">(……………………………………)</p>
        </div>
        <div class="w-[45%] text-center">
          <p>Manado, {{ r.identity.dicetak }}</p>
          <p class="font-semibold">Divisi Pelaporan / Sekretaris</p>
          <div class="h-16" />
          <p class="border-t border-[#111827] pt-1">(……………………………………)</p>
        </div>
      </section>
    </article>
    </div>
  </div>
</template>

<style scoped>
.sheet {
  box-shadow: 0 0 0 1px #E5E7EB;
}

.rep-h {
  margin: 20px 0 8px;
  font-size: 13px;
  font-weight: 700;
  color: #111111;
}

.rep-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
}

.rep-table th,
.rep-table td {
  border: 1px solid #E5E7EB;
  padding: 5px 7px;
  vertical-align: top;
  text-align: left;
}

.rep-table thead th {
  background: #A3F752;
  color: #111111;
  font-weight: 700;
  text-align: center;
}

.rep-table tbody th {
  background: #F6F8F7;
  font-weight: 600;
}

@media print {
  .no-print { display: none !important; }
  :global(html), :global(body) { height: auto !important; overflow: visible !important; background: #fff !important; }
  .print-shell, .print-scroll { position: static !important; overflow: visible !important; height: auto !important; padding: 0 !important; background: #fff !important; }
  .sheet { box-shadow: none; max-width: none; padding: 0; border-radius: 0; overflow: visible !important; }
  .break-before { break-before: page; }
  .rep-table thead { display: table-header-group; }
  .rep-table tr { break-inside: avoid; }
}

@page {
  size: A4;
  margin: 14mm;
}
</style>
