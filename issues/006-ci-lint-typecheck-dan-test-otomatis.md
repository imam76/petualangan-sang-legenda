---
id: 6
title: "CI: lint, typecheck, dan test otomatis"
milestone: "M0: Fondasi"
labels: [infra]
status: doing
---

# #6 CI: lint, typecheck, dan test otomatis

**Tujuan:** Setiap push diperiksa otomatis.

**Lingkup**
- Workflow CI (GitHub Actions kalau repo-nya di GitHub): install dengan Bun, lalu lint, typecheck, test, dan build.
- Cache dependensi supaya cepat.

**Selesai jika**
- [ ] Push ke branch mana pun memicu workflow.
- [ ] Test yang gagal membuat status commit merah.

**Bergantung pada:** #1
