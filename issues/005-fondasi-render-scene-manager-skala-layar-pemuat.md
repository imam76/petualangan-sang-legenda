---
id: 5
title: "Fondasi render: scene manager, skala layar, pemuat aset"
milestone: "M0: Fondasi"
labels: [ui]
status: done
---

# #5 Fondasi render: scene manager, skala layar, pemuat aset

**Tujuan:** Kerangka tampilan yang dipakai semua layar.

**Lingkup**
- Scene manager untuk Judul, Run (papan), Battle, Event, dan Hasil, dengan transisi sederhana.
- Resolusi desain tetap (landscape 16:9) yang diskalakan ke ukuran jendela atau layar, termasuk layar HP.
- Pemuat aset (tekstur, font, audio) dengan layar loading.
- Render hanya membaca state dan event dari core; tidak pernah mengubah state secara langsung.

**Selesai jika**
- [x] Berpindah antar-scene kosong berjalan mulus.
- [x] Tampilan tetap proporsional saat jendela diubah ukurannya dan di emulasi layar HP.

**Bergantung pada:** #1
