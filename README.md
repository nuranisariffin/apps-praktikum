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
- Bahasa Melayu Tahun 6 diambil daripada PDF DSKP KSSR (Semakan 2017) BM Tahun 6 (terbitan 2021) yang dimuat turun oleh pengguna.
