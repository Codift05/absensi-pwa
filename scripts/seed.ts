import 'dotenv/config'
import { randomBytes, scrypt as _scrypt } from 'node:crypto'
import { promisify } from 'node:util'
import postgres from 'postgres'

/* ===========================================================================
   DATA RESMI PSKSE UNSRAT PERIODE 2026–2027 (Triwulan I)
   Sumber terverifikasi:
   1. SK NO: 1/SK/KSEUNSRAT/X/2026 (Susunan Pengurus & Dewan Pembina)
   2. Laporan Observasi & Rekomendasi Paguyuban KSE UNSRAT — Triwulan I 2026
   3. Rekap Keaktifan Beswan KSE UNSRAT — Triwulan I 2026/2027

   Role BPH: khusus Ketua, Wakil Ketua, Sekretaris 1, Sekretaris 2, Bendahara.
   Jalankan: npm run db:seed
   =========================================================================== */

const scrypt = promisify(_scrypt) as (p: string, s: Buffer, k: number) => Promise<Buffer>
const DEFAULT_PASSWORD = process.env.SEED_PASSWORD || 'kse2027'

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const key = await scrypt(password, salt, 64)
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`
}

function totpSecret(): string {
  return randomBytes(20).toString('hex')
}

function sessionPin(): string {
  return String(randomBytes(4).readUInt32BE(0) % 1_000_000).padStart(6, '0')
}

interface RealBeswan {
  noReg: string
  fullName: string
  faculty: string | null
  studyGroup: 'REGULER' | 'KOAS_PROFESI'
  memberStatus: 'PENGURUS' | 'MAGANG'
  role: 'BESWAN' | 'BPH'
  position: string | null
  phone: string | null
  zoomOrig: string
  rapat: 'Hadir' | 'Hadir sebagian' | 'Izin' | 'Alpa' | 'Tanpa data'
  graduation: 'Hadir' | 'Izin' | 'Alpa'
  iluni: 'Hadir' | 'Tidak ikut'
}

const BESWAN: RealBeswan[] = [
  {"noReg": "10343112", "fullName": "Abdul Muhib A.H Ntau", "faculty": null, "studyGroup": "REGULER", "memberStatus": "PENGURUS", "role": "BESWAN", "position": "Anggota Dept. ION", "phone": null, "zoomOrig": "Hadir", "rapat": "Izin", "graduation": "Hadir", "iluni": "Hadir"},
  {"noReg": "10350728", "fullName": "Adya Dominiq Tiwow", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. MEDINFO", "phone": null, "zoomOrig": "Izin", "rapat": "Izin", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10349260", "fullName": "Afina Ratmalika", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. COMDEV", "phone": null, "zoomOrig": "Alpa", "rapat": "Hadir", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10353204", "fullName": "Anastasya Martina Tumbelaka", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. ION", "phone": null, "zoomOrig": "Hadir sebagian", "rapat": "Hadir sebagian", "graduation": "Izin", "iluni": "Tidak ikut"},
  {"noReg": "10349836", "fullName": "Angel Magdalena Frilly Humbas", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. BE", "phone": null, "zoomOrig": "Hadir sebagian", "rapat": "Tanpa data", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10329527", "fullName": "Angelika Karen Pasereng Paembonan", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. BE", "phone": null, "zoomOrig": "Hadir sebagian", "rapat": "Izin", "graduation": "Hadir", "iluni": "Tidak ikut"},
  {"noReg": "10301985", "fullName": "Angelita Cecilia Lahete", "faculty": null, "studyGroup": "REGULER", "memberStatus": "PENGURUS", "role": "BESWAN", "position": "Kepala Dept. HR", "phone": null, "zoomOrig": "Alpa", "rapat": "Izin", "graduation": "Alpa", "iluni": "Hadir"},
  {"noReg": "10350165", "fullName": "Anggreinda Aprivandriani Rosalina Ismail", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. MEDINFO", "phone": null, "zoomOrig": "Izin", "rapat": "Alpa", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10336880", "fullName": "Berlian Aurora Samuela", "faculty": null, "studyGroup": "REGULER", "memberStatus": "PENGURUS", "role": "BESWAN", "position": "Anggota Dept. LINTEL", "phone": null, "zoomOrig": "Hadir", "rapat": "Alpa", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10351364", "fullName": "Bimo Randy Pattihahuan", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. LINTEL", "phone": null, "zoomOrig": "Alpa", "rapat": "Izin", "graduation": "Hadir", "iluni": "Tidak ikut"},
  {"noReg": "10350077", "fullName": "Blessing Ibrani Pondaag", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. COMDEV", "phone": null, "zoomOrig": "Alpa", "rapat": "Tanpa data", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10328670", "fullName": "Celine Gracia Evania Jap", "faculty": null, "studyGroup": "REGULER", "memberStatus": "PENGURUS", "role": "BESWAN", "position": "Anggota Dept. LINTEL", "phone": null, "zoomOrig": "Alpa", "rapat": "Tanpa data", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10342867", "fullName": "Debora Priskila Kawulur", "faculty": null, "studyGroup": "REGULER", "memberStatus": "PENGURUS", "role": "BESWAN", "position": "Anggota Dept. BE", "phone": null, "zoomOrig": "Izin", "rapat": "Tanpa data", "graduation": "Izin", "iluni": "Tidak ikut"},
  {"noReg": "10345344", "fullName": "Dhita Elsavera Taju", "faculty": null, "studyGroup": "REGULER", "memberStatus": "PENGURUS", "role": "BESWAN", "position": "Anggota Dept. BE", "phone": null, "zoomOrig": "Izin", "rapat": "Izin", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10330054", "fullName": "Divty Piay", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. LINTEL", "phone": null, "zoomOrig": "Hadir", "rapat": "Tanpa data", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10329530", "fullName": "Doulosdheo Latiang", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. BE", "phone": null, "zoomOrig": "Alpa", "rapat": "Izin", "graduation": "Hadir", "iluni": "Tidak ikut"},
  {"noReg": "10349748", "fullName": "Efrata Anggi Roboth", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. MEDINFO", "phone": null, "zoomOrig": "Hadir", "rapat": "Hadir", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10347016", "fullName": "Elsa Monica Siwy", "faculty": null, "studyGroup": "REGULER", "memberStatus": "PENGURUS", "role": "BESWAN", "position": "Kepala Dept. MEDINFO", "phone": null, "zoomOrig": "Hadir", "rapat": "Hadir", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10327669", "fullName": "Enjelwinu Panjaitan", "faculty": null, "studyGroup": "REGULER", "memberStatus": "PENGURUS", "role": "BPH", "position": "Sekretaris 2", "phone": null, "zoomOrig": "Hadir", "rapat": "Hadir", "graduation": "Hadir", "iluni": "Hadir"},
  {"noReg": "10343169", "fullName": "Ezra Apriani Sinaga", "faculty": null, "studyGroup": "REGULER", "memberStatus": "PENGURUS", "role": "BPH", "position": "Ketua Paguyuban", "phone": "085277923802", "zoomOrig": "Izin", "rapat": "Hadir", "graduation": "Hadir", "iluni": "Hadir"},
  {"noReg": "10328458", "fullName": "Felicia Christi", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. BE", "phone": null, "zoomOrig": "Alpa", "rapat": "Izin", "graduation": "Hadir", "iluni": "Tidak ikut"},
  {"noReg": "10330082", "fullName": "Fibryanti Stella Sepat", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. MEDINFO", "phone": null, "zoomOrig": "Hadir", "rapat": "Hadir", "graduation": "Hadir", "iluni": "Tidak ikut"},
  {"noReg": "10300625", "fullName": "Fitra Rani Sari Saragih", "faculty": null, "studyGroup": "REGULER", "memberStatus": "PENGURUS", "role": "BPH", "position": "Sekretaris 1", "phone": "082132571496", "zoomOrig": "Hadir", "rapat": "Izin", "graduation": "Alpa", "iluni": "Hadir"},
  {"noReg": "10328726", "fullName": "Florence Chandra", "faculty": null, "studyGroup": "REGULER", "memberStatus": "PENGURUS", "role": "BESWAN", "position": "Anggota Dept. LINTEL", "phone": null, "zoomOrig": "Hadir", "rapat": "Izin", "graduation": "Hadir", "iluni": "Tidak ikut"},
  {"noReg": "10328739", "fullName": "Gabby Cheaneth Nay-Pasla", "faculty": null, "studyGroup": "REGULER", "memberStatus": "PENGURUS", "role": "BESWAN", "position": "Anggota Dept. MEDINFO", "phone": null, "zoomOrig": "Alpa", "rapat": "Alpa", "graduation": "Alpa", "iluni": "Hadir"},
  {"noReg": "10348054", "fullName": "Gerald Thimoty Lahe", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. HR", "phone": null, "zoomOrig": "Alpa", "rapat": "Alpa", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10349516", "fullName": "Gracia Katotje Dengah", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. LINTEL", "phone": null, "zoomOrig": "Hadir sebagian", "rapat": "Hadir", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10326714", "fullName": "Haikal Patungga", "faculty": null, "studyGroup": "REGULER", "memberStatus": "PENGURUS", "role": "BESWAN", "position": "Anggota Dept. MEDINFO", "phone": null, "zoomOrig": "Alpa", "rapat": "Alpa", "graduation": "Hadir", "iluni": "Tidak ikut"},
  {"noReg": "10329085", "fullName": "Isabela Argenia Wagey", "faculty": null, "studyGroup": "REGULER", "memberStatus": "PENGURUS", "role": "BESWAN", "position": "Anggota Dept. HR", "phone": null, "zoomOrig": "Hadir sebagian", "rapat": "Izin", "graduation": "Alpa", "iluni": "Hadir"},
  {"noReg": "10329829", "fullName": "Jordio Jonathan Peterson Kukus", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. MEDINFO", "phone": null, "zoomOrig": "Hadir", "rapat": "Hadir", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10326559", "fullName": "Kalyana Sahla", "faculty": null, "studyGroup": "REGULER", "memberStatus": "PENGURUS", "role": "BESWAN", "position": "Kepala Dept. LINTEL", "phone": null, "zoomOrig": "Alpa", "rapat": "Alpa", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10350932", "fullName": "Kamillah Firyaal Kanayah Hullah", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. HR", "phone": null, "zoomOrig": "Hadir", "rapat": "Hadir", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10300518", "fullName": "Keishia Pertiwi Adhiwana", "faculty": null, "studyGroup": "REGULER", "memberStatus": "PENGURUS", "role": "BESWAN", "position": "Anggota Dept. ION", "phone": null, "zoomOrig": "Hadir", "rapat": "Izin", "graduation": "Hadir", "iluni": "Tidak ikut"},
  {"noReg": "10347014", "fullName": "Kevin Adriano Paulus Pulu", "faculty": null, "studyGroup": "REGULER", "memberStatus": "PENGURUS", "role": "BESWAN", "position": "Anggota Dept. MEDINFO", "phone": null, "zoomOrig": "Izin", "rapat": "Tanpa data", "graduation": "Hadir", "iluni": "Tidak ikut"},
  {"noReg": "10349855", "fullName": "Kimberly Tumober", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. LINTEL", "phone": null, "zoomOrig": "Hadir", "rapat": "Hadir", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10352444", "fullName": "Kristania Suriani Ibistira Bukunusa", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. BE", "phone": null, "zoomOrig": "Hadir", "rapat": "Tanpa data", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10330053", "fullName": "Leonardo Wullur", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. ION", "phone": null, "zoomOrig": "Alpa", "rapat": "Tanpa data", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10328281", "fullName": "Miftahuddin S. Arsyad", "faculty": null, "studyGroup": "REGULER", "memberStatus": "PENGURUS", "role": "BPH", "position": "Wakil Ketua Paguyuban", "phone": null, "zoomOrig": "Alpa", "rapat": "Hadir", "graduation": "Hadir", "iluni": "Tidak ikut"},
  {"noReg": "10349547", "fullName": "Moch. Adji Wardoyo", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. BE", "phone": null, "zoomOrig": "Izin", "rapat": "Izin", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10350783", "fullName": "Muhammad Shaquel Bachdar", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. COMDEV", "phone": null, "zoomOrig": "Hadir", "rapat": "Hadir", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10349446", "fullName": "Mutiara Stephani Salamate", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. ION", "phone": null, "zoomOrig": "Alpa", "rapat": "Izin", "graduation": "Izin", "iluni": "Tidak ikut"},
  {"noReg": "10301402", "fullName": "Natasya Syaloom Palilingan", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. ION", "phone": null, "zoomOrig": "Alpa", "rapat": "Alpa", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10351141", "fullName": "Nathanael Awawangi", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. LINTEL", "phone": null, "zoomOrig": "Alpa", "rapat": "Tanpa data", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10326125", "fullName": "Nayla Revanisa Kaparang", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. HR", "phone": null, "zoomOrig": "Alpa", "rapat": "Tanpa data", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10349403", "fullName": "Nayla Safitri Paramani", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. MEDINFO", "phone": null, "zoomOrig": "Hadir", "rapat": "Izin", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10301331", "fullName": "Pitriyani Dakhi", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. LINTEL", "phone": null, "zoomOrig": "Hadir", "rapat": "Izin", "graduation": "Izin", "iluni": "Hadir"},
  {"noReg": "10352348", "fullName": "Pricilia Chelsea Lukas", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. HR", "phone": null, "zoomOrig": "Hadir sebagian", "rapat": "Tanpa data", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10328889", "fullName": "Priskilya Pratiwi Hamka", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. COMDEV", "phone": null, "zoomOrig": "Hadir sebagian", "rapat": "Hadir", "graduation": "Izin", "iluni": "Tidak ikut"},
  {"noReg": "10302251", "fullName": "Rajab Bukhari", "faculty": null, "studyGroup": "REGULER", "memberStatus": "PENGURUS", "role": "BESWAN", "position": "Anggota Dept. COMDEV", "phone": null, "zoomOrig": "Alpa", "rapat": "Tanpa data", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10346325", "fullName": "Regina Netanya Paza", "faculty": null, "studyGroup": "REGULER", "memberStatus": "PENGURUS", "role": "BESWAN", "position": "Kepala Dept. BE", "phone": null, "zoomOrig": "Hadir sebagian", "rapat": "Tanpa data", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10302714", "fullName": "Selfiena Gloria Korompis", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. COMDEV", "phone": null, "zoomOrig": "Alpa", "rapat": "Hadir", "graduation": "Izin", "iluni": "Tidak ikut"},
  {"noReg": "10338181", "fullName": "Sentike Br. Sagala", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. COMDEV", "phone": null, "zoomOrig": "Alpa", "rapat": "Hadir sebagian", "graduation": "Hadir", "iluni": "Hadir"},
  {"noReg": "10300897", "fullName": "Shabriena Qanitien", "faculty": null, "studyGroup": "REGULER", "memberStatus": "PENGURUS", "role": "BESWAN", "position": "Kepala Dept. ION", "phone": null, "zoomOrig": "Tanpa data", "rapat": "Hadir sebagian", "graduation": "Hadir", "iluni": "Tidak ikut"},
  {"noReg": "10333304", "fullName": "Stayni Jhefine Kimbal", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. MEDINFO", "phone": null, "zoomOrig": "Hadir", "rapat": "Hadir sebagian", "graduation": "Hadir", "iluni": "Tidak ikut"},
  {"noReg": "10350389", "fullName": "Stephanie Angela Br. Simanungkalit", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. ION", "phone": null, "zoomOrig": "Izin", "rapat": "Izin", "graduation": "Hadir", "iluni": "Tidak ikut"},
  {"noReg": "10347688", "fullName": "Syaloomitha Cintania Tuhumury", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. HR", "phone": null, "zoomOrig": "Hadir", "rapat": "Tanpa data", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10347962", "fullName": "Tarina Zahratun Nisa", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. COMDEV", "phone": null, "zoomOrig": "Hadir", "rapat": "Hadir sebagian", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10336900", "fullName": "Vikariessia Br. Tarigan", "faculty": null, "studyGroup": "REGULER", "memberStatus": "PENGURUS", "role": "BESWAN", "position": "Kepala Dept. COMDEV", "phone": null, "zoomOrig": "Alpa", "rapat": "Izin", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10325901", "fullName": "Vinny Lilly Langi", "faculty": null, "studyGroup": "REGULER", "memberStatus": "PENGURUS", "role": "BPH", "position": "Bendahara", "phone": null, "zoomOrig": "Hadir sebagian", "rapat": "Hadir", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10347701", "fullName": "Yody Yosua Tiolung", "faculty": null, "studyGroup": "REGULER", "memberStatus": "PENGURUS", "role": "BESWAN", "position": "Anggota Dept. HR", "phone": null, "zoomOrig": "Hadir", "rapat": "Tanpa data", "graduation": "Hadir", "iluni": "Tidak ikut"},
  {"noReg": "10300689", "fullName": "Yohannes Pandapotan Simaremare", "faculty": null, "studyGroup": "REGULER", "memberStatus": "PENGURUS", "role": "BESWAN", "position": "Anggota Dept. COMDEV", "phone": null, "zoomOrig": "Hadir sebagian", "rapat": "Izin", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10329702", "fullName": "Zeth Pither Rehan Rhivaldo Pasiowan", "faculty": null, "studyGroup": "REGULER", "memberStatus": "MAGANG", "role": "BESWAN", "position": "Anggota Magang Dept. HR", "phone": null, "zoomOrig": "Alpa", "rapat": "Izin", "graduation": "Alpa", "iluni": "Tidak ikut"},
  {"noReg": "10375686", "fullName": "Lukman Fajar Setyawan (KDU)", "faculty": "Fakultas Kedokteran", "studyGroup": "KOAS_PROFESI", "memberStatus": "PENGURUS", "role": "BESWAN", "position": "Koas & Profesi (KDU)", "phone": null, "zoomOrig": "Hadir", "rapat": "Tanpa data", "graduation": "Izin", "iluni": "Tidak ikut"},
]

const EVENTS = [
  {
    key: 'zoom',
    title: 'Zoom Pembukaan Beasiswa KSE 2026/2027 & HUT PSKSE 2026/2027',
    description: 'Kebijakan paguyuban: seluruh 63 beswan dihitung hadir penuh (catatan faktual disimpan pada log masing-masing).',
    category: 'PAGUYUBAN_ON',
    basePoints: 10,
    alfaPenalty: -10,
    eventDate: '2026-10-03',
    startTime: '10:00:00',
    endTime: '12:00:00',
    location: 'Zoom Meeting',
  },
  {
    key: 'rapat',
    title: 'Rapat Perdana Paguyuban',
    description: 'Rapat perdana awal kepengurusan PSKSE UNSRAT periode 2026–2027.',
    category: 'RAPAT_OFF',
    basePoints: 10,
    alfaPenalty: -10,
    eventDate: '2026-10-17',
    startTime: '15:00:00',
    endTime: '17:30:00',
    location: 'Sekretariat Paguyuban UNSRAT',
  },
  {
    key: 'graduation',
    title: 'KSE Graduation',
    description: 'Kegiatan seremonial Yayasan Karya Salemba Empat.',
    category: 'YAYASAN_REG',
    basePoints: 20,
    alfaPenalty: -15,
    eventDate: '2026-10-22',
    startTime: '09:00:00',
    endTime: '12:00:00',
    location: 'Yayasan KSE',
  },
  {
    key: 'iluni',
    title: 'HUT ILUNI UI 2026',
    description: 'Kegiatan opsional (bonus, di luar penyebut perhitungan persentase kehadiran).',
    category: 'YAYASAN_OPSIONAL',
    basePoints: 15,
    alfaPenalty: 0,
    eventDate: '2026-11-19',
    startTime: '14:00:00',
    endTime: '17:00:00',
    location: 'Kegiatan Yayasan / Umum',
  },
] as const

async function main() {
  const url = process.env.DATABASE_URL
  if (!url) {
    console.error('DATABASE_URL belum diset.')
    process.exit(1)
  }

  const sql = postgres(url, { max: 1, prepare: false })

  console.log('→ Mengosongkan data contoh lama…')
  await sql`TRUNCATE sp_counselings, incident_reports, bonus_points, leave_requests, attendances, events, users RESTART IDENTITY CASCADE`

  console.log(`→ Membuat ${BESWAN.length} akun beswan resmi…`)
  const passwordHash = await hashPassword(DEFAULT_PASSWORD)

  const insertedUsers = await sql`
    INSERT INTO users ${sql(
      BESWAN.map(b => ({
        no_reg: b.noReg,
        full_name: b.fullName,
        faculty: b.faculty,
        phone: b.phone,
        study_group: b.studyGroup,
        member_status: b.memberStatus,
        role: b.role,
        position: b.position,
        password_hash: passwordHash,
        is_active: true,
      })),
      'no_reg', 'full_name', 'faculty', 'phone', 'study_group',
      'member_status', 'role', 'position', 'password_hash', 'is_active',
    )}
    RETURNING id, no_reg, full_name, role, position
  `

  const userByReg = new Map(insertedUsers.map(u => [u.no_reg as string, u]))
  const ketua = userByReg.get('10343169')!

  console.log(`→ Menyimpan ${EVENTS.length} kegiatan resmi Triwulan I…`)
  const insertedEvents = await sql`
    INSERT INTO events ${sql(
      EVENTS.map(ev => ({
        title: ev.title,
        description: ev.description,
        category: ev.category,
        base_points: ev.basePoints,
        alfa_penalty: ev.alfaPenalty,
        event_date: ev.eventDate,
        start_time: ev.startTime,
        end_time: ev.endTime,
        location: ev.location,
        auth_mode: 'QR',
        secret_key: totpSecret(),
        session_pin: sessionPin(),
        status: 'CLOSED',
        closed_at: new Date(`${ev.eventDate}T${ev.endTime}+08:00`),
        created_by: ketua.id,
      })),
      'title', 'description', 'category', 'base_points', 'alfa_penalty',
      'event_date', 'start_time', 'end_time', 'location', 'auth_mode',
      'secret_key', 'session_pin', 'status', 'closed_at', 'created_by',
    )}
    RETURNING id, title, event_date, start_time
  `

  const eventByTitle = new Map(insertedEvents.map(e => [e.title as string, e]))
  const evZoom = eventByTitle.get(EVENTS[0].title)!
  const evRapat = eventByTitle.get(EVENTS[1].title)!
  const evGrad = eventByTitle.get(EVENTS[2].title)!
  const evIluni = eventByTitle.get(EVENTS[3].title)!

  const attendanceRows: Record<string, unknown>[] = []
  const leaveRows: Record<string, unknown>[] = []

  for (const b of BESWAN) {
    const u = userByReg.get(b.noReg)!

    // 1. Zoom Pembukaan (bonus hadir penuh semua 63 beswan)
    attendanceRows.push({
      user_id: u.id,
      event_id: evZoom.id,
      status: 'HADIR',
      checked_in_at: new Date('2026-10-03T10:05:00+08:00'),
      late_minutes: 5,
      is_incomplete: false,
      emergency_exempt: false,
      points_earned: '10',
      method: 'QR',
      note: b.zoomOrig === 'Hadir' ? null : `Bonus kebijakan paguyuban (catatan asli: ${b.zoomOrig})`,
    })

    // 2. Rapat Perdana (17 Okt)
    if (b.rapat === 'Hadir') {
      attendanceRows.push({
        user_id: u.id, event_id: evRapat.id, status: 'HADIR',
        checked_in_at: new Date('2026-10-17T15:05:00+08:00'), late_minutes: 5,
        is_incomplete: false, emergency_exempt: false, points_earned: '10', method: 'QR', note: null,
      })
    } else if (b.rapat === 'Hadir sebagian') {
      attendanceRows.push({
        user_id: u.id, event_id: evRapat.id, status: 'HADIR',
        checked_in_at: new Date('2026-10-17T15:05:00+08:00'), late_minutes: 5,
        is_incomplete: true, emergency_exempt: false, points_earned: '5', method: 'QR', note: 'Hadir sebagian',
      })
    } else if (b.rapat === 'Izin') {
      attendanceRows.push({
        user_id: u.id, event_id: evRapat.id, status: 'IZIN',
        checked_in_at: null, late_minutes: 0,
        is_incomplete: false, emergency_exempt: false, points_earned: '0', method: null, note: 'Izin resmi Triwulan I',
      })
      leaveRows.push({
        user_id: u.id, event_id: evRapat.id, leave_type: 'REGULER_H1',
        reason: 'Izin tercatat pada Rekap Keaktifan Triwulan I.',
        letter_url: null, approval_status: 'APPROVED', reviewed_by: ketua.id,
        reviewed_at: new Date('2026-10-17T15:00:00+08:00'),
      })
    } else if (b.rapat === 'Alpa') {
      attendanceRows.push({
        user_id: u.id, event_id: evRapat.id, status: 'ALFA',
        checked_in_at: null, late_minutes: 0,
        is_incomplete: false, emergency_exempt: false, points_earned: '-10', method: null, note: null,
      })
    }

    // 3. KSE Graduation (22 Okt)
    if (b.graduation === 'Hadir') {
      attendanceRows.push({
        user_id: u.id, event_id: evGrad.id, status: 'HADIR',
        checked_in_at: new Date('2026-10-22T09:05:00+08:00'), late_minutes: 5,
        is_incomplete: false, emergency_exempt: false, points_earned: '20', method: 'QR', note: null,
      })
    } else if (b.graduation === 'Izin') {
      attendanceRows.push({
        user_id: u.id, event_id: evGrad.id, status: 'IZIN',
        checked_in_at: null, late_minutes: 0,
        is_incomplete: false, emergency_exempt: false, points_earned: '0', method: null, note: 'Izin resmi Triwulan I',
      })
      leaveRows.push({
        user_id: u.id, event_id: evGrad.id, leave_type: 'REGULER_H1',
        reason: 'Izin tercatat pada Rekap Keaktifan Triwulan I.',
        letter_url: null, approval_status: 'APPROVED', reviewed_by: ketua.id,
        reviewed_at: new Date('2026-10-22T09:00:00+08:00'),
      })
    } else if (b.graduation === 'Alpa') {
      attendanceRows.push({
        user_id: u.id, event_id: evGrad.id, status: 'ALFA',
        checked_in_at: null, late_minutes: 0,
        is_incomplete: false, emergency_exempt: false, points_earned: '-15', method: null, note: null,
      })
    }

    // 4. HUT ILUNI UI 2026 (19 Nov, opsional tanpa penalti)
    if (b.iluni === 'Hadir') {
      attendanceRows.push({
        user_id: u.id, event_id: evIluni.id, status: 'HADIR',
        checked_in_at: new Date('2026-11-19T14:05:00+08:00'), late_minutes: 5,
        is_incomplete: false, emergency_exempt: false, points_earned: '15', method: 'QR', note: 'Kegiatan opsional Yayasan',
      })
    }
  }

  for (let i = 0; i < attendanceRows.length; i += 500) {
    const chunk = attendanceRows.slice(i, i + 500)
    await sql`
      INSERT INTO attendances ${sql(
        chunk as never,
        'user_id', 'event_id', 'status', 'checked_in_at', 'late_minutes',
        'is_incomplete', 'emergency_exempt', 'points_earned', 'method', 'note',
      )}
    `
  }

  if (leaveRows.length) {
    await sql`
      INSERT INTO leave_requests ${sql(
        leaveRows as never,
        'user_id', 'event_id', 'leave_type', 'reason', 'letter_url',
        'approval_status', 'reviewed_by', 'reviewed_at',
      )}
    `
  }

  const bphAccounts = insertedUsers.filter(u => u.role === 'BPH')
  console.log('\n════════════════════════════════════════════════════')
  console.log(' MIGRASI DATA RESMI TRIWULAN I SELESAI')
  console.log('════════════════════════════════════════════════════')
  console.log(` Beswan aktif     : ${insertedUsers.length} orang`)
  console.log(` Akun BPH (${bphAccounts.length})     : ${bphAccounts.map(b => `${b.no_reg} (${b.full_name})`).join(', ')}`)
  console.log(` Kegiatan         : ${insertedEvents.length} kegiatan Triwulan I`)
  console.log(` Log presensi     : ${attendanceRows.length}`)
  console.log(` Log izin disetujui: ${leaveRows.length}`)
  console.log(` Kata sandi default: ${DEFAULT_PASSWORD}`)
  console.log('════════════════════════════════════════════════════\n')

  await sql.end()
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
