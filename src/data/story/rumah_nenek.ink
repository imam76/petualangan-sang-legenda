INCLUDE kosakata.ink
# judul: Rumah Nenek

// Tahap 4 dan pembuka tahap 5. Kalimat Nenek tentang cincin dipertahankan apa adanya:
// pemain mendapat benda sederhana, bukan artefak dewa.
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
Lalu ia melepas sebuah cincin dari jarinya dan menaruhnya di telapak tanganmu.
"Cincin ini tidak terlalu istimewa, Nak. Tapi cukup berguna untuk membantu keseharianmu." # pembicara: Nenek

+ [Pakai cincinnya]
    Cincin itu pas di jarimu. Tidak terjadi apa-apa.
+ [Tanyakan apa gunanya]
    "Nanti kamu tahu sendiri," jawabnya sambil membereskan mangkuk. "Belum sekarang." # pembicara: Nenek
-
~ beri_item("cincin_nenek")
~ set_flag("antar_nenek", 2)
~ beri_xp(8)
Di bagian dalam cincin ada lima goresan kecil, hampir terhapus. Rasanya benda ini sedang menunggu sesuatu.
Cincin Nenek masih tertidur. Kemampuannya terbuka saat kamu mencapai level 5. # catatan
Esok paginya kamu kembali ke hutan.
-> END
