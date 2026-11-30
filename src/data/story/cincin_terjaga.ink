INCLUDE kosakata.ink
# judul: Cincin yang Terjaga

// Penutup prolog saat target level 5 tercapai. Kemampuan cincin sengaja belum
// disebut: yang dijaga hanya identitasnya, benda sederhana yang membantu perjalanan panjang.

Kamu sedang mengatur napas ketika jarimu terasa hangat.
Cincin Nenek. Lima goresan di dalamnya menyala samar satu per satu, lalu padam lagi.
Tidak ada petir, tidak ada suara dari langit. Hanya rasa bahwa sesuatu di dalam cincin itu baru saja membuka mata.
"Tidak terlalu istimewa," kata Nenek waktu itu. Kamu mulai curiga ia hanya merendah.
~ set_flag("cincin_terjaga", 1)

+ [Pulang, dan tanyakan pada Nenek]
-
Kamu berbalik ke arah desa. Kemarin kamu hanya sanggup melawan tikus hutan. Hari ini sebuah cincin menjawabmu.
Legenda tidak dimulai saat seseorang mengalahkan raja. Ia dimulai saat seseorang memutuskan melangkah.
~ tamat("cincin_terjaga")
-> END
