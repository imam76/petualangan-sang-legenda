INCLUDE kosakata.ink
# judul: Nenek di Tepi Jalan

// Tahap 3. Tidak ada yang memberi quest; hero menolong karena memang perlu ditolong.
// Ceritanya lurus: semua pilihan berakhir dengan mengantar Nenek. Yang berbeda hanya caranya.

Langit mulai jingga. Di tepi jalan setapak seorang nenek berdiri memegangi batang pohon, menoleh ke kiri dan ke kanan.
"Nak, kamu lihat jalan ke desa?" # pembicara: Nenek
"Kalau senja begini, mata Nenek tinggal separuh." # pembicara: Nenek
Tidak ada yang menyuruhmu. Tidak ada upah. Tetapi sebentar lagi hutan gelap.

+ [Tuntun tangannya pelan-pelan]
    Kamu mengulurkan tangan. Genggamannya kecil dan dingin, tetapi kuat.
+ [Beri ia minum dari ramuanmu dulu # syarat: item=ramuan_penyembuh]
    ~ ambil_item("ramuan_penyembuh")
    ~ set_flag("nenek_diberi_minum", 1)
    ~ beri_xp(3)
    Nenek meneguknya sedikit, lalu tertawa kecil.
    "Pahit. Tapi kakinya jadi mau diajak jalan." # pembicara: Nenek
+ [Tanyakan dulu rumahnya di mana # uji: karisma mudah]
    {lolos():
        "Dekat sumur, yang pagarnya miring," jawabnya tanpa ragu. Kamu tahu jalan ke sana.
        ~ beri_xp(2)
    - else:
        Ia menunjuk ke tiga arah sekaligus. Kamu memutuskan mengikuti jalan setapak saja.
    }
-
~ set_flag("antar_nenek", 1)
"Pelan saja ya, Nak. Nenek tidak ke mana-mana." # pembicara: Nenek
Kalian berjalan pulang. Mulai sekarang kamu memperhatikan semak-semak untuk dua orang.
-> END
