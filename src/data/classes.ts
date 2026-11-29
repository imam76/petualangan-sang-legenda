import type { BackgroundDef, ClassDef, PortraitPartDef } from '../core/content';

/**
 * Kelas hero. Menambah kelas baru cukup dengan menambah entri di sini (dan
 * perk khususnya di `perks.ts` lewat `classId`); tidak ada kode lain yang berubah.
 */
export const classes: readonly ClassDef[] = [
  {
    id: 'petarung',
    name: 'Petarung',
    description:
      'Pejuang jarak dekat yang mudah dipelajari: serangan kuat, dan skill yang menahan atau melemahkan musuh.',
    maxHp: 30,
    stats: { strength: 2, agility: 1, wit: 1, charisma: 1 },
    equipment: { weapon: 'pedang_latih' },
    consumables: ['ramuan_penyembuh'],
    skills: ['tebasan_kuat', 'hantaman_perisai', 'raungan_perang', 'tusukan_berbisa'],
  },
];

/**
 * Latar belakang hero: bonus stat kecil. Pilihan khusus di kartu event yang
 * dibuka latar belakang masuk bersama sistem event (M4).
 */
export const backgrounds: readonly BackgroundDef[] = [
  {
    id: 'pemburu',
    name: 'Pemburu',
    description: 'Tumbuh di hutan, terbiasa bergerak senyap. Kelincahan +1.',
    bonuses: { agility: 1 },
  },
  {
    id: 'pedagang_keliling',
    name: 'Pedagang Keliling',
    description: 'Pandai berbicara dan menawar. Karisma +1.',
    bonuses: { charisma: 1 },
  },
  {
    id: 'bekas_prajurit',
    name: 'Bekas Prajurit',
    description: 'Pernah memanggul tombak di garis depan. Kekuatan +1.',
    bonuses: { strength: 1 },
  },
  {
    id: 'cendekiawan',
    name: 'Cendekiawan',
    description: 'Lebih banyak membaca daripada berkelahi. Akal +1.',
    bonuses: { wit: 1 },
  },
];

/**
 * Pilihan tiap lapis portrait. Tampilan tiap id ditentukan lapisan render
 * (sementara gambar prosedural; art final menyusul di #52).
 */
export const portraitParts: readonly PortraitPartDef[] = [
  { id: 'kulit_terang', name: 'Kulit Terang', layer: 'skin' },
  { id: 'kulit_sawo', name: 'Kulit Sawo', layer: 'skin' },
  { id: 'kulit_gelap', name: 'Kulit Gelap', layer: 'skin' },
  { id: 'wajah_bulat', name: 'Wajah Bulat', layer: 'face' },
  { id: 'wajah_lonjong', name: 'Wajah Lonjong', layer: 'face' },
  { id: 'wajah_tegas', name: 'Wajah Tegas', layer: 'face' },
  { id: 'baju_merah', name: 'Baju Merah', layer: 'outfit' },
  { id: 'baju_biru', name: 'Baju Biru', layer: 'outfit' },
  { id: 'baju_hijau', name: 'Baju Hijau', layer: 'outfit' },
  { id: 'rambut_pendek', name: 'Rambut Pendek', layer: 'hair' },
  { id: 'rambut_panjang', name: 'Rambut Panjang', layer: 'hair' },
  { id: 'rambut_jabrik', name: 'Rambut Jabrik', layer: 'hair' },
  { id: 'hiasan_polos', name: 'Tanpa Hiasan', layer: 'accessory' },
  { id: 'hiasan_ikat_kepala', name: 'Ikat Kepala', layer: 'accessory' },
  { id: 'hiasan_anting', name: 'Anting', layer: 'accessory' },
];
