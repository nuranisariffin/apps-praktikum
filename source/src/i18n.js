// BM / EN switch for the app's interface (the RPH documents keep the language of their format).
// Works on the rendered page: text nodes, placeholders/titles and [data-en] blocks are swapped,
// and a MutationObserver translates content that the app adds later.
const D = {
  "Apps Praktikum": "Practicum App", "Teman Digital Guru Pelatih": "Student Teacher's Digital Companion",
  "Hi, saya": "Hi, I'm", "Guru Pelatih!": "Student Teacher!", "Praktikum lebih teratur": "A more organised practicum",
  "Rancang, laksana dan refleksi PdP anda.": "Plan, teach and reflect on your lessons.", "Cipta RPH ›": "Create lesson plan ›",
  "Cipta RPH": "Create lesson plan", "Aktiviti Minggu Ini": "This Week's Activity", "RPH minggu ini (sasaran 5)": "Lesson plans this week (target 5)",
  "Lihat semua RPH →": "See all lesson plans →", "← Utama": "← Home", "← Kembali": "← Back", "← Profil": "← Profile", "Maklumat RPH": "Lesson plan details",
  "📘 Pilih SK & SP terus dari DSKP": "📘 Pick Content & Learning Standards from the DSKP",
  "Sains, Matematik, Bahasa Melayu · Tahun 1–6 & Tingkatan 1–5": "Science, Mathematics, Bahasa Melayu · Year 1–6 & Form 1–5",
  "Subjek": "Subject", "— pilih —": "— choose —", "Tahun / Tingkatan": "Year / Form", "Tajuk": "Topic",
  "Standard Kandungan": "Content Standard", "Masukkan ke borang": "Add to form", "Pilih format dokumen": "Choose document format", "Pilih format RPH": "Choose lesson plan format", "Pilih format dahulu. Kod dokumen dan bahasa ditetapkan mengikut format.": "Choose the format first. Document code and language follow the format.",
  "Kod dokumen dan bahasa ditetapkan mengikut format.": "The document code and language follow the format.",
  "Format RPH": "Lesson plan format", "Bahasa RPH": "Lesson plan language", "Bahasa Melayu": "Bahasa Melayu", "English": "English",
  "Mata Pelajaran *": "Subject *", "Tahun / Tingkatan / Kelas *": "Year / Form / Class *", "Topik *": "Topic *",
  "Tajuk / Subtopik": "Title / Subtopic", "Tarikh": "Date", "Hari": "Day", "Masa": "Time", "Tempoh Masa": "Duration",
  "Bilangan Murid": "Number of students", "Kemahiran Generik": "Generic skills",
  "Pilih dari DSKP di atas, atau tampal sendiri. Jika kosong, AI akan mencadangkan (perlu disemak).": "Pick from the DSKP above or paste your own. If left empty, the AI will suggest one (please check it).",
  "Standard Pembelajaran": "Learning Standard", "Maklumat tambahan (pilihan)": "Additional information (optional)",
  "Tahap murid, BBM yang ada, strategi pilihan, nilai murni, dll.": "Pupils' level, available materials, preferred strategies, values, etc.",
  "Contoh gaya penulisan saya (pilihan)": "Sample of my writing style (optional)",
  "Tampal satu atau dua perenggan RPH atau tulisan anda sendiri. AI akan hasilkan RPH mengikut gaya anda. Contoh ini disimpan untuk RPH seterusnya.": "Paste one or two paragraphs of your own lesson plan or writing. The AI will follow your style. The sample is kept for your next lesson plans.",
  "Peruntukan masa (minit)": "Time allocation (minutes)",
  "Cadangkan draf Jurnal Harian / refleksi (biasanya diisi selepas mengajar)": "Suggest a draft daily journal / reflection (usually filled in after teaching)",
  "Jana RPH": "Generate lesson plan", "Susun RPH": "Arrange lesson plan", "Tampal jawapan AI di sini": "Paste the AI's answer here",
  "Salin prompt": "Copy prompt", "Muat turun Word": "Download Word", "Muat turun PDF": "Download PDF", "Cetak": "Print", "Ubah maklumat": "Edit details",
  "Klik pada mana-mana teks dalam RPH untuk menyuntingnya. Perubahan disimpan secara automatik. Kandungan AI ialah draf: semak SK/SP dengan DSKP.": "Click any text in the lesson plan to edit it. Changes are saved automatically. AI content is a draft: check the standards against the DSKP.",
  "Senarai RPH": "Lesson plan list", "RPH disimpan dalam pelayar peranti ini sahaja. Muat turun Word/PDF untuk simpanan kekal.": "Lesson plans are stored in this device's browser. Download Word/PDF to keep a permanent copy.",
  "Kemahiran umum yang diterapkan dalam PdP bersama isi pelajaran. Pilih 2 hingga 3 yang benar-benar berlaku dalam aktiviti anda. Tekan kad untuk tambah ke borang, tekan sekali lagi untuk buang.": "General skills built into lessons alongside the content. Choose 2 to 3 that really happen in your activities. Tap a card to add it to the form, tap again to remove it.",
  "Pilih RPH yang sudah diajar, kemudian isi Langkah 7: Pemerhatian, Penilaian dan Tindakan. Refleksi disimpan bersama RPH dan dimasukkan dalam Word/PDF.": "Choose a lesson plan you have taught, then fill in Step 7: Observation, Evaluation and Actions. The reflection is saved with the lesson plan and included in Word/PDF.",
  "Pemerhatian": "Observation", "Penilaian": "Evaluation", "Tindakan Jangka Pendek": "Short-term action", "Tindakan Jangka Panjang": "Long-term action",
  "Simpan refleksi": "Save reflection", "Lihat RPH": "View lesson plan", "Muat turun Jurnal Harian (Word)": "Download Daily Journal (Word)",
  "📎 Muat naik RPH sendiri (Word atau PDF)": "📎 Upload my own lesson plan (Word or PDF)",
  "Untuk RPH yang anda tulis atau edit sendiri. RPH ini masuk ke senarai dan ke e-Portfolio mengikut tarikh kelas. Untuk menggantikan draf AI, buka RPH itu dan guna butang \"Muat naik versi saya\".": "For lesson plans you wrote or edited yourself. It goes into the list and the e-Portfolio by class date. To replace an AI draft, open that lesson plan and use \"Upload my version\".",
  "Mata pelajaran *": "Subject *", "Tahun / Kelas": "Year / Class", "Tarikh kelas *": "Class date *", "Fail RPH (.docx atau .pdf) *": "Lesson plan file (.docx or .pdf) *", "Tambah RPH": "Add lesson plan",
  "Senarai disusun mengikut tarikh kelas. RPH disimpan dalam pelayar peranti ini sahaja. Muat turun Word/PDF untuk simpanan kekal.": "Sorted by class date. Lesson plans are stored in this device's browser. Download Word/PDF to keep a permanent copy.",
  "Jurnal harian saya": "My daily journals", "Cari subjek, kelas, topik atau isi jurnal…": "Search subject, class, topic or journal text…",
  "Disusun mengikut tarikh kelas. Klik jurnal untuk menyemak atau menyunting semula di atas.": "Sorted by class date. Click a journal to review or edit it again above.",
  "Disusun mengikut minggu. Klik jurnal untuk menyemak atau menyunting semula di atas.": "Sorted by week. Click a journal to review or edit it again above.",
  "Jadual Kelas": "Class Timetable", "📝 Masukkan markah seluruh kelas": "📝 Enter marks for the whole class",
  "Satu pentaksiran untuk semua murid (cth. Ujian 1, Kuiz Pecahan, Lembaran Kerja 3). Biarkan kosong untuk murid yang tidak hadir.": "One assessment for all pupils (e.g. Test 1, Fractions Quiz, Worksheet 3). Leave blank for pupils who were absent.",
  "Tajuk pentaksiran": "Assessment title", "Markah penuh": "Full marks", "Simpan markah": "Save marks",
  "📄 Borang Maklum Balas Murid (OUM)": "📄 Pupils' Feedback Form (OUM)",
  "Muat turun, cetak dan edarkan kepada murid selepas PdP. Fail mengandungi versi sekolah rendah dan sekolah menengah. Muat naik borang yang telah diisi dalam Profil Murid sebagai bukti.": "Download, print and give it to pupils after the lesson. The file has the primary and secondary school versions. Upload the filled-in forms in the pupil's profile as evidence.",
  "Muat turun (BM)": "Download (Malay)", "📊 Muat turun markah kelas (CSV)": "📊 Download class marks (CSV)",
  "📊 Markah & Tahap Penguasaan": "📊 Marks & Mastery Level", "Tajuk (cth. Ujian 1)": "Title (e.g. Test 1)", "Markah": "Mark",
  "Tetapkan TP sendiri (pilihan)": "Set the TP yourself (optional)", "Auto (ikut markah)": "Auto (from marks)",
  "📎 Bukti Borang Maklum Balas": "📎 Feedback form evidence", "📤 Muat naik (gambar / PDF)": "📤 Upload (picture / PDF)", "📤 Muat naik jadual sendiri (gambar atau PDF)": "📤 Upload my own timetable (picture or PDF)",
  "Sudah ada jadual daripada sekolah? Muat naik gambar atau PDF jadual itu. Ia akan dipaparkan di halaman Utama.": "Already have a timetable from school? Upload its picture or PDF. It will be shown on the Home page.",
  "📤 Pilih gambar / PDF": "📤 Choose picture / PDF", "📷 Ambil gambar": "📷 Take photo", "Buang": "Remove", "Papar di Utama:": "Show on Home:",
  "Gambar yang dimuat naik": "Uploaded picture", "Jadual dalam app": "Timetable in the app", "👀 Lihat": "👀 View", "⚙️ Hari & waktu": "⚙️ Days & periods",
  "Tekan mana-mana petak dalam jadual untuk isi mata pelajaran dan kelas. Waktu yang sama berturut-turut akan digabungkan secara automatik.": "Tap any box in the timetable to fill in the subject and class. Back-to-back identical periods are merged automatically.",
  "Tajuk jadual": "Timetable title", "Hari persekolahan": "School days", "Jana waktu secara automatik": "Generate periods automatically",
  "Masa mula": "Start time", "Minit setiap waktu": "Minutes per period", "Bilangan waktu": "Number of periods", "Rehat selepas waktu ke-": "Break after period no.",
  "Minit rehat": "Break minutes", "Jana waktu": "Generate periods", "Isi jadual yang sedia ada dikekalkan mengikut kedudukan waktu.": "Existing entries are kept in period order.",
  "Senarai waktu": "Periods", "+ Tambah waktu": "+ Add period", "Isi waktu": "Fill period", "Mata pelajaran": "Subject", "Kelas": "Class",
  "Bilik / catatan": "Room / note", "Simpan": "Save", "Kosongkan": "Clear", "Tutup": "Close",
  "Kenali Kelas Saya": "Know My Classes",
  "Simpan senarai murid setiap kelas bersama gambar mereka supaya anda cepat mengenali nama setiap murid. Ambil gambar terus dengan kamera telefon.": "Keep each class list with the pupils' photos so you learn every name quickly. Take photos straight from your phone camera.",
  "+ Tambah kelas": "+ Add class", "🔒 Gambar murid disimpan dalam peranti ini dan akaun awan anda sahaja, tidak dikongsi dengan sesiapa. Patuhi peraturan sekolah tentang mengambil gambar murid.": "🔒 Pupils' photos are kept on this device and in your own cloud account only, and are not shared with anyone. Follow your school's rules on photographing pupils.",
  "← Semua kelas": "← All classes", "Cari nama murid…": "Search pupil name…", "Susun ikut nombor": "Sort by number", "Susun A–Z": "Sort A–Z",
  "+ Tambah murid": "+ Add pupils", "Satu nama setiap baris (boleh tampal dari Excel atau senarai sekolah)": "One name per line (you can paste from Excel or the school list)",
  "Tambah ke senarai": "Add to list", "⚙️ Tetapan kelas": "⚙️ Class settings", "Tukar nama kelas": "Rename class", "🗑 Padam kelas": "🗑 Delete class",
  "📷 Kamera": "📷 Camera", "🖼 Galeri": "🖼 Gallery", "Buang gambar": "Remove photo", "Nama murid": "Pupil's name", "Catatan (pilihan)": "Note (optional)", "🗑 Padam murid": "🗑 Delete pupil",
  "Galeri Evidens": "Evidence Gallery", "📷 Galeri evidens": "📷 Evidence gallery", "← e-Portfolio": "← e-Portfolio",
  "Muat naik gambar PdP, BBM, hasil kerja murid atau borang yang telah ditandatangani. Gambar dikecilkan secara automatik, disimpan dalam akaun awan anda, dan dimasukkan ke dalam e-Portfolio di bawah item yang dipilih, bersama kapsyen.":
    "Upload photos of lessons, teaching materials, pupils' work or signed forms. Photos are shrunk automatically, stored in your cloud account and placed in the e-Portfolio under the chosen item, with a caption.",
  "Gambar": "Photos", "Item portfolio": "Portfolio item", "Bahagian SOP": "SOP section", "4.1 Pengurusan": "4.1 Management", "4.2 Kurikulum": "4.2 Curriculum", "4.3 Infrastruktur": "4.3 Infrastructure",
  "RPH berkaitan (pilihan)": "Related lesson plan (optional)", "Kapsyen": "Caption", "Simpan gambar": "Save photos", "Gambar saya": "My photos",
  "e-Portfolio Praktikum": "Practicum e-Portfolio",
  "Senarai semak portfolio HPGD4606 ikut templat e-Portfolio OUM. Item bertanda ": "HPGD4606 portfolio checklist following the OUM e-Portfolio template. Items marked ",
  "automatik": "automatic", " diambil terus daripada apps (RPH, jurnal, kehadiran). Tandakan item lain apabila anda sudah menyediakannya.": " are taken straight from the app (lesson plans, journals, attendance). Tick the other items once you have prepared them.",
  "Kemajuan portfolio": "Portfolio progress", "Senarai semak": "Checklist", "Maklumat muka depan": "Cover page details",
  "No. Matrik": "Matric No.", "No. Telefon": "Phone No.", "E-mel": "Email", "Pusat Pembelajaran": "Learning Centre",
  "Nama dan No. Matrik dikongsi dengan Borang Kehadiran.": "Name and Matric No. are shared with the Attendance Form.",
  "Bahasa portfolio": "Portfolio language", "Jana Portfolio (Word)": "Generate Portfolio (Word)", "Jana Portfolio (PDF)": "Generate Portfolio (PDF)",
  "Fail mengandungi muka depan, senarai semak bertanda, isi kandungan, halaman pemisah setiap item, kemudian semua RPH, jurnal harian, jurnal mingguan dan borang kehadiran. Dokumen lain (borang pengesahan, laporan SOP, BBM, gambar) dimasukkan sendiri selepas halaman pemisahnya.":
    "The file holds the cover, the ticked checklist, the table of content, a divider page for each item, then all lesson plans, daily journals, weekly journals and the attendance form. Add other documents (sign-off form, SOP report, teaching materials, photos) yourself after their divider page.",
  "Dijana automatik": "Generated automatically", "Dihantar melalui pautan dalam e-mel (tidak dimasukkan dalam fail)": "Submitted through the link in your email (not included in the file)",
  "Lampirkan sendiri selepas halaman pemisah": "Add it yourself after the divider page", "Isi sekarang": "Fill in now",
  "Isi Kandungan": "Table of Content", "Borang Kehadiran": "Attendance sheet", "Borang Pengesahan Tamat Praktikum (Sign off)": "Practicum Sign off form",
  "Laporan Program Orientasi Sekolah (SOP)": "School Orientation Programme (SOP) report", "Rancangan Pengajaran Harian (RPH)": "Lesson Plans",
  "Jurnal Harian": "Daily Journal", "Bahan Bantu Mengajar (BBM)": "Teaching materials",
  "Borang Pemerhatian Pengajaran Praktikum oleh Guru Pembimbing": "Teaching practicum observation form by the co-teacher",
  "Borang Maklum Balas Murid (10 hingga 15 sebagai contoh)": "Student’s feedback form (10 to 15 as example)",
  "Gambar aktiviti sekolah dan sampel hasil kerja murid (10 hingga 15 sebagai contoh)": "Photographs of school activities and samples of students’ work (10 to 15 as example)",
  "Borang Maklumat Guru Pembimbing": "Co-teacher information form", "Dokumen lain yang berkaitan": "Any other relevant document",
  "Borang tuntutan guru pembimbing yang lengkap bersama salinan kad pengenalan dimuat naik ke pautan yang diberikan melalui e-mel anda": "Co teacher completed claim form with copy of IC upload to the link given via your email",
  "Kehadiran & Jam Praktikum": "Practicum Attendance & Hours", "Jumlah jam": "Total hours", "Jam mengajar": "Teaching hours", "Jam aktiviti": "Activity hours",
  "Rekod hari ini": "Today's record", "Masa masuk": "Time in", "Masa keluar": "Time out", "Jam mengajar hari ini": "Teaching hours today",
  "Aktiviti (pilihan)": "Activities (optional)", "Simpan rekod": "Save record", "Rekod saya": "My records",
  "Maklumat borang (nama, ID pelajar, sekolah)": "Form details (name, student ID, school)", "Nama pelajar": "Student name",
  "ID pelajar (No. Matrik)": "Student ID (Matric No.)", "Sekolah": "School", "Tarikh mula praktikum": "Practicum start date",
  "Disimpan dalam pelayar peranti ini sahaja. Tarikh mula digunakan untuk mengira Minggu 1, 2, 3 dan seterusnya.": "Stored in this device's browser only. The start date is used to count Week 1, 2, 3 and so on.",
  "Jurnal Mingguan": "Weekly Journal",
  "Satu jurnal setiap minggu (Weekly Reflective Journal OUM). Pilih minggu, kemudian tulis sendiri atau minta AI merumus draf daripada jurnal harian (Langkah 7) minggu itu.": "One journal per week (OUM Weekly Reflective Journal). Choose the week, then write it yourself or ask the AI to draft it from that week's daily journals (Step 7).",
  "Minggu bermula (Isnin)": "Week starting (Monday)", "Bahasa jurnal": "Journal language", "Salin prompt untuk AI": "Copy prompt for AI",
  "Masukkan ke jurnal": "Put into journal", "Simpan jurnal": "Save journal", "Jurnal mingguan saya": "My weekly journals",
  "Akaun Pelajar": "Student Accounts", "Sekat": "Block", "Nama pengguna": "Username", "Kata laluan": "Password", "Cipta akaun": "Create account",
  "Jana kata laluan": "Generate password", "Muat turun senarai (Excel)": "Download list (Excel)", "Memuatkan…": "Loading…",
  "Akaun & Sync": "Account & Sync",
  "Log masuk supaya RPH, refleksi, kehadiran, jurnal mingguan, profil dan gambar anda disimpan di awan dan muncul sendiri di telefon dan laptop. Tanpa log masuk, data kekal dalam peranti ini sahaja.": "Sign in so your lesson plans, reflections, attendance, weekly journals, profile and photo are saved in the cloud and appear on your phone and laptop. Without signing in, data stays on this device only.",
  "Emel atau nama pengguna": "Email or username", "Log masuk": "Sign in", "Daftar akaun baharu": "Register a new account",
  "Log masuk dengan Google": "Sign in with Google", "Lupa kata laluan?": "Forgot password?", "Log masuk sebagai": "Signed in as",
  "🔄 Sync sekarang": "🔄 Sync now", "Log keluar": "Sign out", "Urus akaun pelajar": "Manage student accounts", "Tukar kata laluan": "Change password",
  "Kata laluan sekarang": "Current password", "Kata laluan baharu": "New password", "Simpan kata laluan baharu": "Save new password",
  "Tetapan & Logo": "Settings & Logo", "Nama anda (untuk ucapan di Utama)": "Your name (for the greeting on Home)",
  "Logo institusi / sekolah (pilihan)": "Institution / school logo (optional)", "Simpan tetapan": "Save settings", "Buang logo": "Remove logo",
  "Buang gambar profil": "Remove profile photo", "Backup RPH": "Lesson plan backup",
  "Simpan semua RPH, refleksi dan tetapan dalam satu fail backup. Buat backup sebelum membuang ikon apps, menukar telefon atau mengosongkan pelayar.": "Save all lesson plans, reflections and settings in one file. Back up before removing the app icon, changing phones or clearing the browser.",
  "Muat turun Backup": "Download backup", "Pulihkan dari Backup": "Restore from file",
  "Kandungan AI ialah draf. Sila semak dengan DSKP dan sesuaikan dengan murid anda.": "AI content is a draft. Please check it against the DSKP and adapt it to your pupils.",
  "Utama": "Home", "Panduan": "Guide", "Profil": "Profile", "RPH": "Plans", "Senarai": "List", "Cara Guna": "How to use",
  "Log masuk dengan nama pengguna dan kata laluan yang diberikan oleh pensyarah anda.": "Sign in with the username and password given by your lecturer.",
  "V2 (2026) · Bahasa Melayu": "V2 (2026) · Bahasa Melayu", "Format OUM 1": "OUM Format 1",
  "Lesson Plan Format. Kod: PGDT HPGD4606_APPENDIX 1_V2(2026)": "Lesson Plan Format. Code: PGDT HPGD4606_APPENDIX 1_V2(2026)",
  "Rancangan Pengajaran Harian. Tiada kod dokumen": "Daily Lesson Plan (BM). No document code",
  "HP Kognitif/Psikomotor/Afektif. Kod: PGDT HPGD4606_APPENDIX 1_V2(2026)": "Cognitive/Psychomotor/Affective outcomes. Code: PGDT HPGD4606_APPENDIX 1_V2(2026)",
  "+ Logo institusi": "+ Institution logo", "(Tetapan)": "(Settings)", "Tukar gambar profil": "Change profile photo",
  "Logo OUM sudah disediakan dan digunakan secara automatik dalam semua dokumen.": "The OUM logo is built in and used automatically in all documents.",
  "Guna logo lain (bukan pelajar OUM)": "Use another logo (not an OUM student)", "Logo institusi / sekolah": "Institution / school logo", "Guna semula logo OUM": "Use the OUM logo again",
  "Apps ini bukan apps rasmi OUM. Logo OUM digunakan pada borang praktikum OUM sahaja.": "This is not an official OUM app. The OUM logo is used on OUM practicum forms only.",
  "Hak cipta terpelihara.": "All rights reserved.",
  "Dilarang menjual semula, berkongsi akaun, menyalin atau menciplak apps ini (termasuk reka bentuk, kandungan dan kod) tanpa kebenaran bertulis daripada Nur Anis Ariffin.": "Reselling, sharing accounts, copying or plagiarising this app (including its design, content and code) without written permission from Nur Anis Ariffin is prohibited.",
  "✓ Dipilih": "✓ Selected", "+ Tambah": "+ Add", "✍️ Tulis jurnal ini sendiri berdasarkan apa yang benar-benar berlaku di kelas anda. Jurnal yang peribadi dan jujur lebih bermakna dan tidak serupa dengan rakan.": "✍️ Write this journal yourself, based on what really happened in your class. A personal, honest journal is more meaningful and will not look like your peers' journals.", "📤 Muat naik tulisan saya": "📤 Upload my writing", "Word (.docx), PDF atau .txt: RPH atau tugasan yang anda tulis sendiri sebelum ini.": "Word (.docx), PDF or .txt: a lesson plan or assignment you wrote yourself before.", "↺ Cipta Semula": "↺ Start Over", "Tersilap isi atau ada ralat? Tekan": "Made a mistake or got an error? Tap", "untuk kosongkan borang dan jawapan AI, kemudian mula semula.": "to clear the form and the AI answer, then start again.", "Tarikh mula": "Start date", "Masuk": "In", "Keluar": "Out", "Jam": "Hours", "Mengajar": "Teaching", "Aktiviti": "Activities",
  "Belum ada rekod kehadiran.": "No attendance records yet.", "Belum ada jurnal mingguan.": "No weekly journals yet.", "Tiada RPH dijumpai.": "No lesson plans found.",
  "Belum ada akaun pelajar.": "No student accounts yet.", "Belum ada RPH": "No lesson plans yet",
  "Refleksi belum diisi": "Reflection not filled in", "✓ Refleksi siap": "✓ Reflection done",
  "Refleksi disimpan ✓": "Reflection saved ✓", "Jurnal mingguan disimpan ✓": "Weekly journal saved ✓", "Logo disimpan.": "Logo saved.", "Logo dibuang.": "Logo removed.",
  "Gambar profil dibuang.": "Profile photo removed.", "Logo OUM digunakan semula.": "The OUM logo is used again.", "Tetapan disimpan dalam pelayar ini.": "Settings saved in this browser.",
  "Siap!": "Done!", "Isi tarikh, masa masuk dan masa keluar.": "Fill in the date, time in and time out.",
  "Masa keluar mesti selepas masa masuk.": "Time out must be after time in.", "Jam mengajar melebihi jumlah jam hari itu.": "Teaching hours exceed that day's total hours.",
  "Draf dimasukkan. Semak dan simpan.": "Draft added. Check and save.", "Jawapan AI tidak dapat dibaca. Minta AI ulang dalam JSON sahaja.": "The AI answer could not be read. Ask the AI to repeat it as JSON only.",
  "Prompt disalin. Tampal ke Claude.ai/ChatGPT, kemudian tampal jawapannya di bawah.": "Prompt copied. Paste it into Claude.ai/ChatGPT, then paste the answer below.",
  "Prompt disalin. Tampal ke Claude.ai atau ChatGPT, kemudian tampal jawapannya di bawah.": "Prompt copied. Paste it into Claude.ai or ChatGPT, then paste the answer below.",
  "Salin teks prompt dalam kotak (Ctrl+C).": "Copy the prompt text in the box (Ctrl+C).",
  "Salin teks prompt dalam kotak di bawah (Ctrl+C), kemudian tampal ke AI.": "Copy the prompt text in the box below (Ctrl+C), then paste it into the AI.",
  "Fail ini bukan backup Apps Praktikum.": "This file is not a Practicum App backup.", "Storan pelayar penuh. Padam beberapa RPH lama.": "Browser storage is full. Delete some old lesson plans.",
  "Tandakan sekurang-kurangnya satu SP.": "Tick at least one Learning Standard.", "Padam?": "Delete?", "Tandakan semua SP": "Tick all standards",
  "Tiada jurnal harian diisi untuk minggu ini. AI akan menulis draf umum; lebih baik isi Jurnal Harian dahulu.": "No daily journals filled in for this week. The AI will write a general draft; it is better to fill in the Daily Journal first.",
  "Mencipta…": "Creating…", "⏳ Menjana PDF…": "⏳ Creating PDF…", "Tidak dapat memuatkan senarai. Semak sambungan internet.": "Could not load the list. Check your internet connection.",
};
const RX = [
  [/^Minggu (\d+) · ([\d.]+) jam$/, "Week $1 · $2 hours"], [/^Minggu (\d+)$/, "Week $1"], [/^Disimpan: ([\d.]+) jam ✓$/, "Saved: $1 hours ✓"],
  [/^Jumlah: (\d+) minit$/, "Total: $1 minutes"], [/^(\d+) jurnal harian \(Langkah 7\) dijumpai untuk minggu ini dan akan digunakan oleh AI\.$/, "$1 daily journals (Step 7) found for this week; the AI will use them."],
  [/^Backup (\d+) RPH dimuat turun\.$/, "Backup of $1 lesson plans downloaded."], [/^SK (.+) dan (\d+) SP dimasukkan dari DSKP\.$/, "Content Standard $1 and $2 Learning Standards added from the DSKP."],
  [/^Ralat: (.*)$/, "Error: $1"], [/^Sumber: (.*)$/, "Source: $1"], [/^\((\d+) minit\)$/, "($1 minutes)"],
];
// Mixed text + markup blocks, translated as a whole.
const HTML_EN = {
  aiTips: `💡 To keep the AI from getting slow or laggy: open a <b>new chat</b> for each lesson plan (do not continue a long old chat). Use the <b>Copy</b> button on the AI answer. If the answer stops halfway, type <b>continue</b> and paste the complete answer.`,
  simTip: `<div class="simbox"><b>⚠️ Keep your lesson plan different from your peers' (reduce similarity)</b><p>If many students choose the same subject, year and SK/SP with brief details, the AI answers may be almost the same. The OUM table format is not a problem since everyone uses the same template.</p><ol><li><b>Fill in your real class details</b>: school name, pupils' level, available materials and the activities you plan, in <b>Additional information</b>. The more specific, the more unique the result.</li><li>Use <b>My writing style sample</b> (paste or upload your own writing) so the AI writes in your style.</li><li><b>Read and edit</b> the AI output before submitting: change sentences, activities and examples to fit your real class.</li><li>Write your <b>Daily Journal</b> yourself, based on what really happened in class. This is the most personal part.</li></ol></div>`,
  steps: `<li>Click <b>Copy prompt</b>.</li><li>Open <b>claude.ai</b> or <b>chatgpt.com</b> (free version), paste (Ctrl+V) and send.</li><li>Copy the whole AI answer, paste it in the box below, then click <b>Arrange lesson plan</b>.</li>`,
  attendIntro: `Record your time in and time out every day. Total hours are counted automatically towards <b>240 hours</b> (50 teaching hours + 190 activity hours) over 12 weeks, and can be printed on the OUM Attendance Form.`,
  guideIntro: `Explanation of every card on the Home page: what it does and how to use it, step by step.`,
  guideCards: "<div class=\"gflow\"><b>Suggested workflow</b><div><span><i>1</i>Profile &amp; sign in</span><span><i>2</i>Class Timetable</span><span><i>3</i>Know My Classes</span><span><i>4</i>Create lesson plan</span><span><i>5</i>Teach</span><span><i>6</i>Daily Journal</span><span><i>7</i>Attendance (daily)</span><span><i>8</i>Weekly Journal</span><span><i>9</i>Evidence Gallery</span><span><i>10</i>e-Portfolio</span></div></div><div class=\"simbox\"><b>⚠️ Keep your lesson plan different from your peers' (reduce similarity)</b><p>If many students choose the same subject, year and SK/SP with brief details, the AI answers may be almost the same. The OUM table format is not a problem since everyone uses the same template.</p><ol><li><b>Fill in your real class details</b>: school name, pupils' level, available materials and the activities you plan, in <b>Additional information</b>. The more specific, the more unique the result.</li><li>Use <b>My writing style sample</b> (paste or upload your own writing) so the AI writes in your style.</li><li><b>Read and edit</b> the AI output before submitting: change sentences, activities and examples to fit your real class.</li><li>Write your <b>Daily Journal</b> yourself, based on what really happened in class. This is the most personal part.</li></ol></div><p class=\"note\">Tap a card name below to jump to its explanation.</p><div class=\"gnav\"><button type=\"button\" class=\"gc1\" data-gto=\"g-create\">📝 Create lesson plan</button><button type=\"button\" class=\"gc2\" data-gto=\"g-list\">📁 Lesson plan list</button><button type=\"button\" class=\"gc3\" data-gto=\"g-last\">📅 Latest lesson plan</button><button type=\"button\" class=\"gc4\" data-gto=\"g-journal\">✎ Daily Journal</button><button type=\"button\" class=\"gc5\" data-gto=\"g-attend\">⏱ Attendance &amp; Hours</button><button type=\"button\" class=\"gc6\" data-gto=\"g-weekly\">🗓 Weekly Journal</button><button type=\"button\" class=\"gc7\" data-gto=\"g-portfolio\">📂 e-Portfolio</button><button type=\"button\" class=\"gc8\" data-gto=\"g-evidence\">📷 Evidence Gallery</button><button type=\"button\" class=\"gc1\" data-gto=\"g-timetable\">🗓 Class Timetable</button><button type=\"button\" class=\"gc2\" data-gto=\"g-classes\">👧🏻 Know My Classes</button><button type=\"button\" class=\"gc3\" data-gto=\"g-drive\">☁️ My Google Drive</button><button type=\"button\" class=\"gc4\" data-gto=\"g-kg\">💡 Generic Skills</button><button type=\"button\" class=\"gc5\" data-gto=\"g-install\">📲 Install on Home Screen</button><button type=\"button\" class=\"gc6\" data-gto=\"g-settings\">👤 Profile (Account, Settings &amp; Backup)</button><button type=\"button\" class=\"gc7\" data-gto=\"g-week\">📊 This Week's Activity</button></div><div class=\"gcards\"><article class=\"gcard gc1\" id=\"g-create\"><header><span class=\"gico\">📝</span><h3>Create lesson plan</h3><button type=\"button\" class=\"gopen\" data-go=\"create\">Open →</button></header><p class=\"gfn\"><b>What it does:</b> Prepares a complete daily lesson plan draft in the OUM format with the help of AI. You fill in the class details, the app writes the instructions (prompt) for the AI, then arranges the AI's answer into a neat lesson plan.</p><p class=\"gh\">How to use</p><ol><li>Choose the <b>lesson plan format</b>: OUM V2 (English), OUM V2 (Bahasa Melayu) or OUM 1 (3-domain outcomes). The language follows the format.</li><li>Fill in the required fields marked *: <b>Subject</b>, <b>Year / Class</b> and <b>Topic</b>. Also fill in the date, day, time and number of pupils.</li><li>For Science, Mathematics and Bahasa Melayu, open <b>📘 Pick Content &amp; Learning Standards from the DSKP</b>, choose the subject, year and title, then press <b>Add to form</b>. For other subjects, paste your own standards.</li><li>Optional: write <b>Additional information</b> (pupils' level, teaching aids, strategies) and paste a <b>Sample of my writing style</b> so the result sounds more like you.</li><li>Press <b>Copy prompt</b>. Open claude.ai or chatgpt.com, paste (Ctrl+V) and send.</li><li>Copy the <b>whole</b> AI answer, paste it in the answer box, then press <b>Arrange lesson plan</b>.</li><li>On the lesson plan page, tap any text to edit it. Changes save automatically. Press <b>Download Word</b>, <b>Download PDF</b> or <b>Print</b>.</li></ol><p class=\"gtip\">💡 The AI lesson plan is a draft. Check the standards against the DSKP and adjust the activities to your real class before submitting.</p></article><article class=\"gcard gc2\" id=\"g-list\"><header><span class=\"gico\">📁</span><h3>Lesson plan list</h3><button type=\"button\" class=\"gopen\" data-go=\"list\">Open →</button></header><p class=\"gfn\"><b>What it does:</b> Where all your lesson plans are kept, sorted by class date. You can also upload lesson plans you wrote or edited yourself (Word or PDF).</p><p class=\"gh\">How to use</p><ol><li>Type in the search box to find a lesson plan by subject, class or topic.</li><li>Tap any lesson plan to open it again, edit it or download it.</li><li>For lesson plans you wrote yourself, open <b>📎 Upload my own lesson plan</b>, fill in the subject, class, topic and class date, choose the file, then press <b>Add lesson plan</b>.</li><li>Edited the AI draft in Word? Open that lesson plan and press <b>Upload my version</b>. The e-Portfolio will use your version.</li><li>Press 🗑 twice to delete a lesson plan.</li></ol><p class=\"gtip\">💡 The correct class date matters because the list and the e-Portfolio are sorted by it.</p></article><article class=\"gcard gc3\" id=\"g-last\"><header><span class=\"gico\">📅</span><h3>Latest lesson plan</h3><button type=\"button\" class=\"gopen\" data-go=\"last\">Open →</button></header><p class=\"gfn\"><b>What it does:</b> A shortcut that opens the newest lesson plan you created, without searching the list.</p><p class=\"gh\">How to use</p><ol><li>Tap the <b>Latest lesson plan</b> card on the Home page.</li><li>Your newest lesson plan opens straight away. You can edit, download Word/PDF or print it.</li><li>If you have no lesson plans yet, the app takes you to <b>Create lesson plan</b>.</li></ol><p class=\"gtip\">💡 Handy just before class to look over your plan again.</p></article><article class=\"gcard gc4\" id=\"g-journal\"><header><span class=\"gico\">✎</span><h3>Daily Journal</h3><button type=\"button\" class=\"gopen\" data-go=\"journal\">Open →</button></header><p class=\"gfn\"><b>What it does:</b> The daily journal after teaching (Step 7 of the lesson plan). You write a reflection for each class you have taught, and it is saved with that lesson plan.</p><p class=\"gh\">How to use</p><ol><li>Choose the <b>lesson plan</b> of a class you have taught.</li><li>Fill in the four parts: <b>Observation</b>, <b>Evaluation</b>, <b>Short-term action</b> and <b>Long-term action</b>.</li><li>Press <b>Save reflection</b>. It appears in Step 7 of the lesson plan (Word/PDF).</li><li>Press <b>Download Daily Journal (Word)</b> to get the filled-in OUM Daily Journal form.</li><li>Wrote your own journal in Word/PDF? Use <b>Upload my journal</b> so the e-Portfolio uses your file.</li><li>All reflections are listed under <b>My daily journals</b>. Tap one to check or edit it again.</li></ol><p class=\"gtip\">💡 Write the reflection on the same day you teach, while it is still fresh.</p></article><article class=\"gcard gc5\" id=\"g-attend\"><header><span class=\"gico\">⏱</span><h3>Attendance &amp; Hours</h3><button type=\"button\" class=\"gopen\" data-go=\"attend\">Open →</button></header><p class=\"gfn\"><b>What it does:</b> Records your time in and out on every practicum day. The app counts your hours towards the 240-hour target (50 teaching + 190 activity hours) over 12 weeks and prepares the OUM Attendance Form.</p><p class=\"gh\">How to use</p><ol><li>First time: open <b>Form details</b> and fill in your name, student ID (matric no.), school and <b>practicum start date</b>. This date decides Week 1, 2, 3 and so on.</li><li>Every day, under <b>Today's record</b>, fill in the date, <b>time in</b>, <b>time out</b>, teaching hours that day and activities (optional).</li><li>Press <b>Save record</b>. The progress bars show total, teaching and activity hours.</li><li>Press <b>Download Word</b>, <b>Download PDF</b> or <b>Print</b> for the Attendance Form by week.</li><li>Sign the form after printing.</li></ol><p class=\"gtip\">💡 Record it every day. It is much easier than trying to remember the times a week later.</p></article><article class=\"gcard gc6\" id=\"g-weekly\"><header><span class=\"gico\">🗓</span><h3>Weekly Journal</h3><button type=\"button\" class=\"gopen\" data-go=\"weekly\">Open →</button></header><p class=\"gfn\"><b>What it does:</b> One reflective journal for each practicum week (OUM Weekly Reflective Journal). Write it yourself, or let the AI draft it from that week's daily reflections.</p><p class=\"gh\">How to use</p><ol><li>Choose the <b>Week starting (Monday)</b> and the <b>Journal language</b>.</li><li>Option 1: write it yourself in the four boxes: Observation, Evaluation, Short-term action and Long-term action.</li><li>Option 2: press <b>Copy prompt for AI</b>, paste it at claude.ai or chatgpt.com, copy the answer, paste it in the answer box and press <b>Add to journal</b>.</li><li>Check and edit it, then press <b>Save journal</b>.</li><li>Press <b>Download Word</b>, <b>Download PDF</b> or <b>Print</b>. You can also <b>Upload my weekly journal</b> if you wrote it in Word.</li></ol><p class=\"gtip\">💡 Fill in the Daily Journal first. The more daily reflections you have, the better the weekly draft.</p></article><article class=\"gcard gc7\" id=\"g-portfolio\"><header><span class=\"gico\">📂</span><h3>e-Portfolio</h3><button type=\"button\" class=\"gopen\" data-go=\"portfolio\">Open →</button></header><p class=\"gfn\"><b>What it does:</b> Builds your HPGD4606 practicum e-Portfolio from the OUM template: cover page, 14-item checklist, table of contents, divider pages, then all lesson plans, daily journals, weekly journals and attendance forms in one file.</p><p class=\"gh\">How to use</p><ol><li>Fill in the <b>Cover page details</b>: name, matric no., phone, e-mail, learning centre and semester.</li><li>Look at the <b>Checklist</b>. Auto-ticked items come straight from the app. Tick the others when they are ready.</li><li>Choose the <b>Portfolio language</b>.</li><li>Add photos and signed documents through the <b>📷 Evidence gallery</b>.</li><li>Press <b>Generate Portfolio (Word)</b> or <b>Generate Portfolio (PDF)</b>.</li><li>In Word, press <b>Yes</b> if asked to update the table of contents so the page numbers are correct.</li></ol><p class=\"gtip\">💡 If you uploaded your own version of a lesson plan or journal, the e-Portfolio uses your file instead of the AI draft.</p></article><article class=\"gcard gc8\" id=\"g-evidence\"><header><span class=\"gico\">📷</span><h3>Evidence Gallery</h3><button type=\"button\" class=\"gopen\" data-go=\"evidence\">Open →</button></header><p class=\"gfn\"><b>What it does:</b> Keeps photos of lessons, teaching aids, pupils' work and signed forms. Photos are shrunk automatically and placed in the e-Portfolio under the right item, with a caption.</p><p class=\"gh\">How to use</p><ol><li>Choose or take a <b>photo</b>.</li><li>Choose the <b>Portfolio item</b> (and the <b>SOP section</b> if relevant).</li><li>Fill in the <b>date</b>, choose a <b>related lesson plan</b> (optional) and write a <b>caption</b>.</li><li>Press <b>Save photo</b>. It appears under <b>My photos</b>.</li></ol><p class=\"gtip\">💡 Avoid clear photos of pupils' faces if the school does not allow it. Follow the school's rules.</p></article><article class=\"gcard gc1\" id=\"g-timetable\"><header><span class=\"gico\">🗓</span><h3>Class Timetable</h3><button type=\"button\" class=\"gopen\" data-go=\"timetable\">Open →</button></header><p class=\"gfn\"><b>What it does:</b> Builds your teaching timetable with a different colour for each subject. The timetable (or a picture of the school's timetable) shows on the Home page so you know today's classes.</p><p class=\"gh\">How to use</p><ol><li>Press <b>✏️ Edit</b>, then open <b>⚙️ Days &amp; periods</b>: choose school days, start time, minutes per period, number of periods and break, then press <b>Generate periods</b>.</li><li>Tap any cell and fill in the <b>Subject</b>, <b>Class</b> and room/notes, then press <b>Save</b>. Back-to-back periods merge automatically.</li><li>Press <b>👀 View</b> for a clean view. Tap a class name to go straight to that class's pupil list.</li><li>Already have the school's timetable? Use <b>📤 Upload my own timetable</b> (picture or PDF) and choose what shows on Home.</li><li>Press <b>Download PDF</b> or <b>Print</b> for one landscape A4 page.</li></ol><p class=\"gtip\">💡 After you fill in one cell the app moves to the next, so filling the timetable is quicker.</p></article><article class=\"gcard gc2\" id=\"g-classes\"><header><span class=\"gico\">👧🏻</span><h3>Know My Classes</h3><button type=\"button\" class=\"gopen\" data-go=\"classes\">Open →</button></header><p class=\"gfn\"><b>What it does:</b> Keeps each class's pupil list with their photos, so you can quickly learn and remember every pupil's name.</p><p class=\"gh\">How to use</p><ol><li>Press <b>+ Add class</b> and give the class a name.</li><li>Press <b>+ Add pupils</b>. Write one name per line, or paste straight from Excel or the school list, then press <b>Add to list</b>.</li><li>Tap a pupil's name to add a photo (<b>📷 Camera</b> or <b>🖼 Gallery</b>), number and notes.</li><li>Use <b>🙈 Name practice mode</b> to test yourself: names are hidden and you guess from the photo.</li><li>Press <b>Print</b> for the class list. Rename or delete a class under <b>⚙️ Class settings</b>.</li></ol><p class=\"gtip\">💡 🔒 Pupils' photos stay on your device and in your own account only. Follow the school's rules on photographing pupils.</p></article><article class=\"gcard gc3\" id=\"g-drive\"><header><span class=\"gico\">☁️</span><h3>My Google Drive</h3><button type=\"button\" class=\"gopen\" data-go=\"drive\">Open →</button></header><p class=\"gfn\"><b>What it does:</b> Saves a copy of every file (lesson plans, journals, attendance forms, e-Portfolio, evidence photos) in your own Google Drive, sorted into an <b>Apps Praktikum</b> folder by category.</p><p class=\"gh\">How to use</p><ol><li>Press <b>Connect Google Drive</b>, choose your Google account and press <b>Allow</b> (once only).</li><li>From then on, every Word/PDF you download is also saved in the right folder automatically.</li><li>Tick <b>Save to Drive only</b> if you do not want files downloaded to the device.</li><li>Press <b>Save all my uploaded files to Drive</b> to copy older files in one go.</li><li>Press <b>📂 Open the Apps Praktikum folder</b> to see your files in Drive.</li></ol><p class=\"gtip\">💡 The app can only see the files it saves itself, not anything else in your Drive.</p></article><article class=\"gcard gc4\" id=\"g-kg\"><header><span class=\"gico\">💡</span><h3>Generic Skills</h3><button type=\"button\" class=\"gopen\" data-go=\"kg\">Open →</button></header><p class=\"gfn\"><b>What it does:</b> A list of generic skills (general skills such as thinking, communicating and working together) that you can build into your lesson alongside the content.</p><p class=\"gh\">How to use</p><ol><li>Read the description of each skill.</li><li>Choose <b>2 to 3</b> skills that really happen in your activities.</li><li>Tap a skill to add it straight to the <b>Generic Skills</b> field in the Create lesson plan form.</li></ol><p class=\"gtip\">💡 Make sure the activities in the lesson plan really show the skills you chose.</p></article><article class=\"gcard gc5\" id=\"g-install\"><header><span class=\"gico\">📲</span><h3>Install on Home Screen</h3><a class=\"gopen\" href=\"pasang.html\">Open guide →</a></header><p class=\"gfn\"><b>What it does:</b> Installs the app as an icon on your phone, tablet or laptop home screen, so it opens like a normal app without typing the web address.</p><p class=\"gh\">How to use</p><ol><li>Tap the <b>Install on Home Screen</b> card on the Home page.</li><li>The illustrated guide detects your device (iPhone/iPad, Android, Windows or Mac).</li><li>Follow the illustrated steps for your device.</li></ol><p class=\"gtip\">💡 Share the install guide link with your coursemates.</p></article><article class=\"gcard gc6\" id=\"g-settings\"><header><span class=\"gico\">👤</span><h3>Profile (Account, Settings &amp; Backup)</h3><button type=\"button\" class=\"gopen\" data-go=\"settings\">Open →</button></header><p class=\"gfn\"><b>What it does:</b> Sign in so all your data is saved in the cloud and appears on your phone and laptop, set your name and profile photo, the document logo, and make a backup.</p><p class=\"gh\">How to use</p><ol><li>Sign in with e-mail, username or Google. Press <b>🔄 Sync now</b> if your data has not appeared on another device yet.</li><li>Under <b>⚙ Settings &amp; Logo</b>, enter your name for the Home greeting. The OUM logo is already used automatically in documents.</li><li>Tap the profile picture on Home to change your photo.</li><li>Under <b>💾 Backup</b>, press <b>Download Backup</b> before changing phones or clearing the browser. Use <b>Restore from Backup</b> to bring it back.</li><li>Press <b>Log out</b> when using someone else's device.</li></ol><p class=\"gtip\">💡 If you sign in with a username (not an e-mail), a forgotten password cannot be recovered. Keep your password safe.</p></article><article class=\"gcard gc7\" id=\"g-week\"><header><span class=\"gico\">📊</span><h3>This Week's Activity</h3><button type=\"button\" class=\"gopen\" data-go=\"home\">Open →</button></header><p class=\"gfn\"><b>What it does:</b> A summary on the Home page of what you have done this week: lesson plans, reflections, attendance, weekly journal and evidence photos, with a list of things still to do.</p><p class=\"gh\">How to use</p><ol><li>Look at the <b>Lesson plans this week (target 5)</b> bar for your weekly progress.</li><li>Press <b>‹</b> or <b>›</b> to see the previous or next week.</li><li>Check <b>To do</b> and tap an item to go straight to that part.</li><li>Press <b>See all lesson plans →</b> to go to the list.</li></ol><p class=\"gtip\">💡 Check this at the end of each week so nothing is left behind.</p></article></div>",
  t_create: "Create<br>lesson plan", t_list: "Lesson plan<br>list", t_last: "Latest<br>plan", t_journal: "Daily<br>Journal", t_attend: "Attendance<br>&amp; Hours",
  t_weekly: "Weekly<br>Journal", t_portfolio: "e-Portfolio", t_evidence: "Evidence<br>Gallery", t_timetable: "Class<br>Timetable", t_classes: "Know My<br>Classes", t_drive: "My Google<br>Drive", dr_title: "Save to Google Drive", t_kg: "Generic<br>Skills", t_guide: "How to use", t_install: "Install on<br>Home Screen", gateInst: "📲 How to install the app on your phone / laptop home screen",
};
const ATTRS = ["placeholder", "title", "aria-label", "alt"];
const PH = {
  "cth. Sains": "e.g. Science", "cth. Tahun 4 Bestari": "e.g. Year 4 Bestari", "cth. Manusia": "e.g. Humans", "cth. Sistem Pernafasan": "e.g. Respiratory System",
  "cth. 15 Januari 2027": "e.g. 15 January 2027", "cth. Isnin": "e.g. Monday", "cth. 8.00 - 9.00 pagi": "e.g. 8.00 - 9.00 am", "cth. 30 orang": "e.g. 30 pupils",
  "kosongkan untuk cadangan AI": "leave empty for an AI suggestion", "Cari subjek, tahun atau topik…": "Search subject, year or topic…",
  "Apa yang berlaku semasa PdP? Respons murid?": "What happened during the lesson? How did pupils respond?", "cth. 25/30 murid mencapai objektif.": "e.g. 25/30 pupils achieved the objective.",
  "cth. Bimbingan semula 5 murid esok.": "e.g. Re-teach 5 pupils tomorrow.", "cth. Sediakan lebih banyak BBM konkrit.": "e.g. Prepare more concrete teaching aids.",
  "cth. Mengajar 4T Sains, mesyuarat panitia, kokurikulum": "e.g. Taught 4T Science, panel meeting, co-curriculum", "Tampal keseluruhan jawapan AI": "Paste the whole AI answer",
  "sekurang-kurangnya 6 aksara": "at least 6 characters", "nama@contoh.com atau cikgu_anis": "name@example.com or cikgu_anis", "cth. Cikgu Anis": "e.g. Cikgu Anis",
  "Utama": "Home", "RPH saya": "My lesson plans", "Tukar gambar profil": "Change profile photo", "Padam": "Delete",
  "cth. Murid kelas sederhana. Ada TV pintar dan model paru-paru. Mahu guna Gallery Walk.": "e.g. Average class. Smart TV and a lung model available. Want to use Gallery Walk.",
  "cth. Guru menayangkan video pendek tentang... Murid diminta memerhati dan menyatakan...": "e.g. The teacher shows a short video about... Pupils observe and state...",
};

let lang = "ms";
try { lang = localStorage.getItem("rph_ui_lang") || "ms"; } catch {}
const SKIP = "#doc, textarea, script, style, svg, #promptBox, .no-i18n";
const orig = new WeakMap();

function trText(node) {
  if (node.parentElement?.closest(SKIP)) return;
  const raw = orig.has(node) ? orig.get(node) : node.nodeValue;
  const t = raw.trim();
  if (!t) return;
  let en = D[t];
  if (en === undefined) for (const [re, rep] of RX) if (re.test(t)) { en = t.replace(re, rep); break; }
  if (en === undefined) return;
  if (!orig.has(node)) orig.set(node, raw);
  const next = lang === "en" ? raw.replace(t, en) : raw;
  if (node.nodeValue !== next) node.nodeValue = next;
}
function trEl(el) {
  if (el.closest?.(SKIP)) return;
  if (el.dataset?.en) {
    if (!("ms" in el.dataset)) el.dataset.ms = el.innerHTML;
    const html = lang === "en" ? HTML_EN[el.dataset.en] : el.dataset.ms;
    if (html != null && el.innerHTML !== html) el.innerHTML = html;
    return;
  }
  for (const a of ATTRS) {
    if (!el.hasAttribute?.(a)) continue;
    const key = "ms_" + a.replace("-", "_");
    const ms = el.dataset[key] ?? el.getAttribute(a);
    const en = PH[ms] ?? D[ms];
    if (en === undefined) continue;
    el.dataset[key] = ms;
    const v = lang === "en" ? en : ms;
    if (el.getAttribute(a) !== v) el.setAttribute(a, v);
  }
}
function walk(root) {
  if (root.nodeType === 3) return trText(root);
  if (root.nodeType !== 1) return;
  trEl(root);
  if (root.dataset?.en) return;
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
    acceptNode: (n) => {
      if (n.nodeType !== 1) return NodeFilter.FILTER_ACCEPT;
      if (n.matches(SKIP)) return NodeFilter.FILTER_REJECT;
      if (n.dataset.en) { trEl(n); return NodeFilter.FILTER_REJECT; }
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  let n;
  while ((n = tw.nextNode())) n.nodeType === 3 ? trText(n) : trEl(n);
}
let busy = false;
const mo = new MutationObserver((list) => {
  if (busy || lang !== "en") return;
  busy = true;
  for (const m of list) {
    if (m.type === "characterData") trText(m.target);
    else for (const n of m.addedNodes) walk(n);
  }
  busy = false;
});

export function setUiLang(l) {
  lang = l === "en" ? "en" : "ms";
  try { localStorage.setItem("rph_ui_lang", lang); } catch {}
  document.documentElement.lang = lang === "en" ? "en" : "ms";
  busy = true; walk(document.body); busy = false;
  for (const b of document.querySelectorAll(".langBtn")) { b.textContent = lang === "en" ? "BM" : "EN"; b.title = lang === "en" ? "Tukar ke Bahasa Melayu" : "Switch to English"; }
}
export function initI18n() {
  for (const b of document.querySelectorAll(".langBtn")) b.onclick = () => setUiLang(lang === "en" ? "ms" : "en");
  mo.observe(document.body, { childList: true, subtree: true, characterData: true });
  setUiLang(lang);
}
export const uiLang = () => lang;
