INCLUDE kosakata.ink
# judul: Jalan Pulang

// Kartu penutup wilayah. Sampai di sini berarti level 5 belum tercapai:
// kalau sudah, "Cincin yang Terjaga" muncul lebih dulu dan menutup prolog.

Hutan menipis, dan atap-atap desa terlihat lagi.
{punya("cincin_nenek"):
    Kamu melirik cincin di jarimu. Masih dingin, masih diam. Lima goresan itu belum berarti apa-apa.
    {level() >= 4: Tetapi rasanya sudah dekat. | Jalanmu masih panjang, dan itu tidak apa-apa.}
}
Hari ini kamu belum menjadi siapa-siapa. Tetapi kamu pulang dengan kakimu sendiri, dan besok kamu berangkat lagi.
~ tamat("jalan_masih_panjang")
-> END
