INCLUDE kosakata.ink
# judul: Rumah Nenek

// Penutup quest misi Nenek: Nenek sampai di rumahnya, jadi misinya selesai apa pun
// pilihanmu soal cincin. Kalimat Nenek tentang cincin dipertahankan apa adanya: pemain
// mendapat benda sederhana, bukan artefak dewa. Cincin memakan slot jimat: kalau slot
// penuh, pemain membuang satu jimat lewat Tas, atau menolak. Menolak berarti cincin dan
// kemungkinan ceritanya hilang; Nenek tidak menawarkannya lagi.
// Pilihan tunggal dipakai sebagai jeda halaman, supaya satu layar tidak lebih dari sekitar 60 kata.

Lampu-lampu desa terlihat di antara pepohonan. Nenek berhenti di depan rumah kecil berpagar miring, dekat sumur.
Kamu hampir tertawa. Rumahnya di desamu sendiri, tiga rumah dari tempatmu menghitung uang saku tadi pagi.
{flag("nenek_diberi_minum"):
    "Ramuanmu pahit, tapi niatmu manis. Nenek ganti dengan sup." # pembicara: Nenek
- else:
    "Masuk dulu. Sup Nenek masih hangat." # pembicara: Nenek
}

+ [Masuk dan makan]
-
~ pulih(8)
Selesai makan, ia menatapmu lama.
"Kamu mau jadi orang besar, ya? Kelihatan dari caramu memegang pedang. Terlalu erat." # pembicara: Nenek
"Jalan jauh tidak dimenangkan yang paling kuat, Nak. Yang sampai adalah yang ingat pulang dan ingat menolong." # pembicara: Nenek
Lalu ia melepas sebuah cincin dari jarinya dan mengulurkannya padamu.
"Cincin ini tidak terlalu istimewa, Nak. Tapi cukup berguna untuk membantu keseharianmu." # pembicara: Nenek
Cincin Nenek memakan satu slot jimat, dan baru bangun saat kamu mencapai level 5. Kalau slot penuh, kosongkan satu lewat Tas. # catatan

+ [Terima cincinnya # syarat: muat=cincin_nenek]
    ~ beri_item("cincin_nenek")
    Cincin itu pas di jarimu. Di bagian dalamnya ada lima goresan kecil, hampir terhapus.
    "Nanti kamu tahu sendiri gunanya. Belum sekarang." # pembicara: Nenek
    Hutan dekat desa tidak akan membawamu ke level 5. Besok kamu boleh membawanya lebih jauh, ke Hutan Dalam.
    ~ tamat("cincin_nenek")
+ [Tolak dengan halus]
    Kamu menggeleng pelan. Nenek tidak memaksa; ia memasang cincin itu kembali di jarinya.
    "Ya sudah, Nenek simpan saja. Cincin tua memang lebih betah di jari yang tua." # pembicara: Nenek
    ~ tamat("cincin_ditolak")
-
-> END
