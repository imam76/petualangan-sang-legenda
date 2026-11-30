INCLUDE kosakata.ink
# judul: Jalan Pulang

// Kartu penutup Hutan Dalam. Sampai di sini berarti cincin belum terjaga: level 5
// belum tercapai, atau cincinnya tidak dibawa (ditinggal di rumah atau dibuang).

Hutan menipis, dan atap-atap desa terlihat lagi.
{punya("cincin_nenek"):
    Kamu melirik cincin di jarimu. Masih dingin, masih diam. Lima goresan itu belum berarti apa-apa.
    {level() >= 4: Tetapi rasanya sudah dekat. | Jalanmu masih panjang, dan itu tidak apa-apa.}
- else:
    Cincin Nenek tidak ikut hari ini. Tanpa cincin itu, tidak ada yang bisa terjaga.
}
Hari ini kamu belum menjadi siapa-siapa. Tetapi kamu pulang dengan kakimu sendiri, dan besok kamu berangkat lagi.
~ tamat("jalan_masih_panjang")
-> END
