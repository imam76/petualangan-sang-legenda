/** Warna dan huruf sementara. Arah visual sebenarnya ditetapkan di #31. */
export const COLORS = {
  letterbox: 0x0d0a12,
  panel: 0x2b2140,
  panelHover: 0x3a2d57,
  panelPressed: 0x1f1830,
  gold: 0xe8c36a,
  text: 0xf3ead7,
  textMuted: 0xa79fb5,
  danger: 0xd9655b,
  success: 0x7fbf7a,
} as const;

/** Warna kartu per ragam: dasar kartu, pita jenis di atasnya, dan warna ikon. */
export const CARD_COLORS = {
  monster: { base: 0x4a2028, band: 0x7a2f3a, icon: 0xf0b8b0 },
  elite: { base: 0x40224f, band: 0x6d3a86, icon: 0xe2c4f2 },
  boss: { base: 0x2a1414, band: 0x8a6a1e, icon: 0xf2d98a },
  potion: { base: 0x1c4234, band: 0x2c6b52, icon: 0xb9f0d4 },
  shield: { base: 0x203a57, band: 0x325c8a, icon: 0xc0dcf7 },
  coin: { base: 0x4d3f17, band: 0x80691f, icon: 0xf7e2a0 },
  merchant: { base: 0x143b40, band: 0x23707a, icon: 0xa8ece8 },
  treasure: { base: 0x3f2a18, band: 0x9a5b2a, icon: 0xf5c08a },
  event: { base: 0x2f2a4d, band: 0x5b4fa0, icon: 0xe6dcff },
  material: { base: 0x2b3a1c, band: 0x55702a, icon: 0xd8eeb0 },
} as const;

/**
 * Suasana babak wilayah (`ActDef.mood`): warna latar papan dan selubung tipis di
 * atas kartu. Satu papan yang sama terasa berbeda saat senja tanpa aset baru.
 * Suasana yang tidak tercantum memakai `MOOD_FALLBACK`.
 */
export const MOOD_COLORS: Record<
  string,
  { readonly backdrop: number; readonly veil: number; readonly veilAlpha: number }
> = {
  siang: { backdrop: 0x16212b, veil: 0x000000, veilAlpha: 0 },
  pagi: { backdrop: 0x1a2a2e, veil: 0xfff2c2, veilAlpha: 0.05 },
  senja: { backdrop: 0x2c1a22, veil: 0xff7a3d, veilAlpha: 0.13 },
  malam: { backdrop: 0x0e1220, veil: 0x23307a, veilAlpha: 0.18 },
};
export const MOOD_FALLBACK = 'siang';

/**
 * Gambar latar papan per wilayah dan suasana babak (alias aset). Gambar yang
 * dilukis untuk suasananya sudah membawa warnanya sendiri, jadi tanpa selubung.
 * Suasana yang belum punya gambar memakai gambar `MOOD_FALLBACK` beserta
 * selubungnya; wilayah tanpa gambar memakai warna suasana saja.
 */
export const REGION_SCENERY: Record<string, Readonly<Record<string, string>>> = {
  hutan_luar: {
    siang: 'latar/hutan-luar-siang',
    senja: 'latar/hutan-luar-senja',
    malam: 'latar/hutan-luar-malam',
  },
};

/**
 * Gambar tokoh di adegan percakapan (alias aset), menurut nama pembicara di
 * naskah (`# pembicara: Nenek`). Pembicara yang tidak tercantum hanya tampil
 * namanya. Gambarnya badan penuh berdiri dengan latar transparan
 * (`scripts/hapus-latar.ts`).
 */
export const SPEAKER_ART: Record<string, string> = {
  Nenek: 'tokoh/nenek-gia',
};

/**
 * Latar adegan percakapan per cerita (alias aset), menurut id cerita (nama
 * berkas `.ink`). Cerita yang tidak tercantum memakai latar papan: wilayah dan
 * babak tempat kartunya muncul.
 */
export const STORY_SCENERY: Record<string, string> = {
  rumah_nenek: 'latar/rumah-nenek-gia-malam',
};

/** Ikon di lambang wilayah pada HUD papan (alias aset). Wilayah lain memakai lambang game. */
export const REGION_EMBLEMS: Record<string, string> = {
  hutan_luar: 'ikon/herba',
};

/** Folder gambar paket "Cozy World UI Premium Pack" di `public/`; lihat docs/lisensi-aset.md. */
export const PREMIUM_SPRITE_DIR =
  'assets/ui/COZY WORLD UI PREMIUM PACK/COZY WORLD UI PREMIUM PACK/ASSETS/ALL SPRITES';
/** Folder ikon benda paket yang sama. */
export const OBJECT_ICON_DIR = `${PREMIUM_SPRITE_DIR}/Icons objects`;

/**
 * Ikon tiap bahan menurut id bahan (#69): berkas di `OBJECT_ICON_DIR`, tanpa `.png`.
 * Dimuat sebagai alias `bahan/<id>`.
 */
export const MATERIAL_ICONS: Record<string, string> = {
  ranting: 'b/icon_firewood',
  rumput: 'a/icon_wheat',
  kayu: 'b/icon_logs_brown',
  jamur: 'a/icon_mushroom_red',
  batu: 'b/icon_stone',
  tanaman_obat: 'a/icon_herbs',
  telur: 'b/icon_eggs',
};

/**
 * Ikon tiap item menurut id item: berkas di `PREMIUM_SPRITE_DIR`, tanpa `.png`.
 * Dimuat sebagai alias `item/<id>`. Item yang belum punya ikon di paket (cincin,
 * gelang, taring, topeng) memakai gambar cadangan dari `itemIcon`.
 */
export const ITEM_ICONS: Record<string, string> = {
  ramuan_penyembuh: 'Icons objects/b/icon_potion_green',
  ramuan_besar: 'Icons objects/b/icon_potion_red',
  gulungan_pelindung: 'Icons objects/b/icon_scroll',
  penawar_racun: 'Icons objects/b/icon_potion_blue',
  pedang_latih: 'Icons objects/c/icon_sword_copper',
  belati_tajam: 'Icons objects/b/icon_knife',
  pedang_besi: 'Icons objects/c/icon_sword_iron',
  kapak_perang: 'Icons objects/c/icon_war_axe_iron',
  bilah_fajar: 'Icons objects/c/icon_sword_gold',
  jubah_pengembara: 'Icons objects/c/icon_cloak_green',
  rompi_kulit: 'Icons objects/c/icon_vest',
  zirah_besi: 'Icons objects/c/icon_chestplate_iron',
  zirah_naga: 'Icons objects/c/icon_chestplate_emerald',
  tameng_kayu: 'Icons objects/c/icon_shield_wood_copper',
  tameng_besi: 'Icons objects/c/icon_shield_round_iron',
  tameng_fajar: 'Icons objects/c/icon_shield_round_gold',
  topi_kulit: 'Icons objects/c/icon_cap_leather',
  helm_besi: 'Icons objects/c/icon_helmet_iron',
  helm_pahlawan: 'Icons objects/c/icon_helmet_gold',
  sepatu_kulit: 'Icons objects/c/icon_boots_short',
  sepatu_pengembara: 'Icons objects/c/icon_boots_tall',
  sepatu_angin: 'Icons objects/c/icon_armor_boots_emerald',
  kalung_cendekia: 'Icons objects/c/icon_necklace_emerald',
  liontin_kehidupan: 'Icons objects/c/icon_necklace_ruby',
  dompet_bertuah: 'Icons objects/b/icon_sack_berries',
  lentera_tua: 'Others/lamp_01',
  kantong_rejeki: 'Icons objects/c/icon_satchel',
  gulungan_kuno: 'Icons objects/b/icon_map',
  jubah_terkutuk: 'Icons objects/c/icon_cloak_red',
};

/** Warna per kelangkaan item dan perk. */
export const RARITY_COLORS = {
  common: { label: 'Biasa', color: 0xc9c2d6 },
  rare: { label: 'Langka', color: 0x6db3f2 },
  legendary: { label: 'Legendaris', color: 0xf2b84b },
} as const;

/** Warna untuk hal terkutuk. */
export const CURSE_COLOR = 0xc77dff;

/** Ungu hero: tulisan HERO di kartunya, dan tombol tutup Tas. */
export const HERO_CARD_COLORS = {
  band: 0x6b5a9a,
} as const;

/** Nama keluarga huruf yang dimuat lewat `assets.ts`. */
export const FONT_FAMILY = 'Alegreya';
/**
 * Huruf untuk tulisan informasi (keterangan, angka, label kecil): pasangan sans
 * dari Alegreya, lebih mudah dibaca di ukuran kecil. Alegreya tetap untuk judul.
 */
export const TEXT_FONT_FAMILY = 'Alegreya Sans';

/** Huruf cadangan untuk layar loading, sebelum huruf game selesai dimuat. */
export const FALLBACK_FONT_FAMILY = 'Georgia, serif';

/** Warna lencana niat musuh per tingkat ancaman: dasar, bingkai, dan ikon. */
export const INTENT_COLORS = {
  danger: { base: 0x4a1d24, border: 0xd9655b, icon: 0xffb3a8 },
  warn: { base: 0x4a3a17, border: 0xe8a94a, icon: 0xffd98a },
  info: { base: 0x1f3550, border: 0x5b9bd9, icon: 0xb8dcff },
  neutral: { base: 0x2b2640, border: 0x8b84a8, icon: 0xd5d0e6 },
} as const;

/** Warna lencana status menurut id; status lain memakai warna cadangan. */
export const STATUS_COLORS: Record<string, number> = {
  racun: 0x6fbf5f,
  pingsan: 0xe8c36a,
  tegar: 0x9aa7b8,
  lemah: 0x7e9ad9,
  rentan: 0xe8864a,
};
export const STATUS_COLOR_FALLBACK = 0xa79fb5;

/** Warna latar scene battle. */
export const BATTLE_BACKDROP = 0x241518;
