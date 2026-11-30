// Kosakata naskah: semua fungsi game yang bisa dipanggil cerita.
// Tiap naskah diawali dengan `INCLUDE kosakata.ink`. Daftar ini harus sama dengan
// STORY_FUNCTIONS di src/core/story.ts, tempat penjelasan tiap fungsinya.

// Membaca
EXTERNAL stat(nama_stat)
EXTERNAL level()
EXTERNAL hp()
EXTERNAL hp_maks()
EXTERNAL koin()
EXTERNAL perisai()
EXTERNAL nama()
EXTERNAL punya(id_item)
EXTERNAL kelas(id_kelas)
EXTERNAL latar(id_latar)
EXTERNAL flag(nama_flag)
EXTERNAL lolos()

// Mengubah
EXTERNAL acak(a, b)
EXTERNAL beri_item(id_item)
EXTERNAL ambil_item(id_item)
EXTERNAL beri_koin(jumlah)
EXTERNAL ambil_koin(jumlah)
EXTERNAL pulih(jumlah)
EXTERNAL luka(jumlah)
EXTERNAL beri_perisai(jumlah)
EXTERNAL beri_xp(jumlah)
EXTERNAL set_flag(nama_flag, nilai)
EXTERNAL tambah_flag(nama_flag, jumlah)
EXTERNAL tamat(id_akhir)
