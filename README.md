# Apps Praktikum

Teman digital guru pelatih: jana Rancangan Pengajaran Harian (RPH) ikut format praktikum OUM dengan bantuan AI.

**Buka apps:** https://nuranisariffin.github.io/apps-praktikum/

- Mod percuma: salin prompt ke Claude.ai / ChatGPT / Gemini, tampal jawapan, apps susun RPH.
- Muat turun Word dan PDF, senarai RPH tersimpan, jurnal refleksi.
- Kod sumber dalam folder `source/` (bina semula dengan `npm i && node build.mjs`).

© 2026 Nur Anis Ariffin · BluePenA+™

## Senarai SK/SP DSKP

Pemilih DSKP dalam borang RPH menggunakan `source/src/dskp.json`, yang diekstrak daripada PDF DSKP rasmi di laman Bahagian Pembangunan Kurikulum (bpk.moe.gov.my) untuk Sains, Matematik dan Bahasa Melayu, Tahun 1–6 (KSSR Semakan 2017) dan Tingkatan 1–5 (KSSM). Skrip pengekstrakan ada dalam `source/dskp-tools/`.

- Matematik dan Sains Tingkatan 4 & 5 menggunakan versi Bahasa Inggeris (hanya versi itu di laman BPK).
- Untuk lesson plan English, pemilih guna `source/src/dskp_en.json` (DSKP rasmi versi English BPK untuk Science/Mathematics Year 1-6 dan Form 1-3). Mathematics Year 2 tiada versi English di BPK, jadi diterjemah dan ditanda "translation". Bahasa Melayu kekal dalam BM.
- Bahasa Melayu Tahun 6 diambil daripada PDF DSKP KSSR (Semakan 2017) BM Tahun 6 (terbitan 2021) yang dimuat turun oleh pengguna.
