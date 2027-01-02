// Game PdP: (1) pick a DSKP topic, (2) pick the game types, (3) free-AI prompt whose JSON answer becomes cards,
// (4) check / edit the cards and play on the projector. The game itself is game-player.html, filled with one JSON block,
// so the same file runs inside the app (iframe) and as a downloaded offline HTML file.
import { jsonrepair } from "jsonrepair";
import DSKP from "./dskp.json";
import DSKP_EN from "./dskp_en.json";
import CONTOH from "./game-contoh.json";
import { artwork, thumb, plain } from "./game-art.js";
import { subjects, sheets, grid, collagePrompt, readCollage, guessGrid, cutCollage, place, pictured } from "./game-collage.js";
import { THUMB } from "./game-bg.js";
import PLAYER from "./game-player.html";
import { KKEY } from "./classroom.js";
import { addDict, uiLang } from "./i18n.js";
import { run, put, all, gameSave, gameDrop, gameGet, gamesClear, waiting, onGames } from "./game-store.js";

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const titleCase = (s) => s.toLowerCase().replace(/(^|[\s(\-/])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const KEY = "rph_game", MAIN = "rph_game_main"; // form draft; scoreboard settings kept by the player
const FIELDS = ["gm_mp", "gm_tahun", "gm_topik", "gm_sksp", "gm_lang", "gm_lvl", "gm_extra"];
// [id, icon, name, description, content it needs from the AI answer]
const MODES = [["match", "🔗", "Padankan", "Murid memadankan kad di atas dengan pasangannya di bawah.", "pairs"],
  ["quiz", "🃏", "Pilih kad gambar", "Soalan dipaparkan dan murid memilih satu daripada empat kad.", "qs"],
  ["roda", "🎡", "Roda berputar", "Roda memilih kumpulan atau murid, kemudian soalan dibuka.", "qs"],
  ["kotak", "🎁", "Kotak misteri", "Pilih kotak bernombor: soalan, bonus atau hilang giliran.", "qs"],
  ["sort", "🗂️", "Asingkan kumpulan", "Murid memasukkan setiap kad ke dalam kumpulan yang betul.", "sort"],
  ["seq", "🔢", "Susun urutan", "Murid menyusun kad langkah atau peristiwa ikut urutan.", "seq"],
  ["bf", "✅", "Betul atau salah", "Satu kelas boleh berdiri atau angkat tangan untuk menjawab.", "bf"],
  ["memori", "🧠", "Kad memori", "Cari dua kad yang sepadan daripada kad yang tertutup.", "pairs"],
  ["teka", "🖼️", "Teka gambar", "Gambar dibuka sedikit demi sedikit hingga murid dapat meneka.", "kata"],
  ["cari", "🔍", "Cari perkataan", "Murid mencari perkataan yang tersembunyi dalam petak huruf.", "kata"],
  ["huruf", "🔤", "Susun huruf", "Murid menyusun huruf yang bercampur menjadi perkataan.", "kata"],
  ["ular", "🐍", "Tangga dan ular", "Jawab soalan dengan betul untuk membaling dadu.", "qs"]];
const NEED = Object.fromEntries(MODES.map((m) => [m[0], m[4]])), FIRST = ["match", "quiz", "roda"];
const THEMES = [["auto", "Ikut game (lain-lain)", `<rect width="80" height="45" fill="#a9e2f7"/><circle cx="66" cy="11" r="6" fill="#ffd23f"/><path d="M0 36Q40 26 80 34V45H0Z" fill="#7cc35e"/><rect x="80" width="80" height="45" fill="#1f7fae"/><path d="M80 40Q120 32 160 39V45H80Z" fill="#e8cf94"/><path d="M108 20L99 13V27Z" fill="#ffd23f"/><ellipse cx="117" cy="20" rx="12" ry="7" fill="#ffd23f"/><circle cx="123" cy="18" r="1.500" fill="#20243a"/><circle cx="142" cy="12" r="3" fill="none" stroke="#fff"/><rect y="45" width="80" height="45" fill="#1a2466"/><circle cx="58" cy="60" r="8" fill="#ff9d5c"/><g fill="#fff"><circle cx="12" cy="55" r="1.300"/><circle cx="30" cy="70" r="1.300"/><circle cx="42" cy="54" r="1"/></g><path d="M0 82Q40 74 80 80V90H0Z" fill="#7480b5"/><rect x="80" y="45" width="80" height="45" fill="#ffb877"/><path d="M104 90L122 60H132L150 90Z" fill="#9c5a44"/><path d="M122 60H132L136 67L127 70L118 67Z" fill="#e5402f"/><path d="M80 84Q120 76 160 83V90H80Z" fill="#8dbb5a"/><path d="M80 0V90M0 45H160" stroke="#fff" stroke-width="3"/>`],
  ["kebun", "Kebun", `<rect width="160" height="90" fill="#c9eef6"/><circle cx="132" cy="20" r="12" fill="#ffd23f"/><path d="M0 58Q50 40 90 52T160 44V90H0Z" fill="#7cc35e"/><rect y="70" width="160" height="20" fill="#4b2a1b"/><path d="M70 70C66 46 74 34 96 26" stroke="#2f8f3e" stroke-width="5" fill="none"/><path d="M69 56Q50 60 44 46Q62 42 69 56M72 44Q92 52 100 40Q82 32 72 44M96 26Q96 10 114 12Q114 26 96 26" fill="#3fa34d"/>`],
  ["angkasa", "Angkasa lepas", `<rect width="160" height="90" fill="#1a2466"/><g fill="#fff"><circle cx="16" cy="16" r="1.5"/><circle cx="44" cy="34" r="1"/><circle cx="60" cy="10" r="1.5"/><circle cx="108" cy="14" r="1"/><circle cx="150" cy="52" r="1.5"/><circle cx="26" cy="54" r="1"/></g><circle cx="132" cy="24" r="12" fill="#ff9d5c"/><ellipse cx="132" cy="24" rx="22" ry="4" fill="none" stroke="#ffd9a0" stroke-width="2.5" transform="rotate(-18 132 24)"/><path d="M0 76Q60 64 160 72V90H0Z" fill="#7480b5"/><g transform="translate(76 42) rotate(24)"><path d="M-5 20Q0 36 5 20Z" fill="#ffd23f"/><path d="M-8 8Q-15 15 -13 23L-6 18ZM8 8Q15 15 13 23L6 18Z" fill="#e5402f"/><path d="M0 -26Q12 -12 8 20H-8Q-12 -12 0 -26Z" fill="#f4f6ff"/><path d="M0 -26Q6 -19 8 -12H-8Q-6 -19 0 -26Z" fill="#e5402f"/><circle cy="-2" r="4.5" fill="#8fe0f5" stroke="#2b3a94" stroke-width="2"/></g>`],
  ["kereta", "Kereta api", `<rect width="160" height="90" fill="#a9e2f7"/><path d="M0 56L30 26L62 52L92 22L160 60V74H0Z" fill="#8bb8d8"/><path d="M0 62Q80 48 160 58V90H0Z" fill="#7cc35e"/><rect y="74" width="160" height="16" fill="#5a3b2c"/><rect y="73" width="160" height="2" fill="#c9d0da"/><rect x="16" y="46" width="38" height="21" rx="3" fill="#ffd23f"/><rect x="60" y="46" width="38" height="21" rx="3" fill="#7fd6f2"/><path d="M104 38H122V67H104Z" fill="#d8352a"/><path d="M122 48H140Q147 48 147 55V67H122Z" fill="#2f8f3e"/><path d="M133 48L132 37H142L141 48Z" fill="#2b2f45"/><g fill="#fff"><rect x="20" y="51" width="8" height="8"/><rect x="31" y="51" width="8" height="8"/><rect x="42" y="51" width="8" height="8"/><rect x="64" y="51" width="8" height="8"/><rect x="75" y="51" width="8" height="8"/><rect x="86" y="51" width="8" height="8"/><rect x="108" y="43" width="10" height="9"/><circle cx="146" cy="28" r="6"/><circle cx="136" cy="20" r="8" opacity=".85"/></g><g fill="#2b2f45"><circle cx="25" cy="69" r="5"/><circle cx="46" cy="69" r="5"/><circle cx="69" cy="69" r="5"/><circle cx="90" cy="69" r="5"/><circle cx="112" cy="69" r="5"/><circle cx="127" cy="69" r="5"/><circle cx="140" cy="69" r="5"/></g>`]];

addDict({
  "Game PdP": "Classroom Games", "Bina game untuk skrin projektor dalam 4 langkah. Pilih DSKP, pilih jenis game, dapatkan soalan daripada AI percuma, kemudian main bersama kelas.": "Make games for the projector screen in 4 steps. Pick the DSKP, pick the game types, get questions from a free AI, then play with your class.",
  "Cuba game contoh": "Try the sample game", "Pilih topik": "Choose the topic", "Pilih jenis game": "Choose the game types", "Dapatkan soalan": "Get the questions", "Semak kad dan main": "Check the cards and play",
  "Pilih dari DSKP": "Pick from the DSKP", "Bahasa game": "Game language", "Aras soalan": "Question level", "Mudah": "Easy", "Sederhana": "Medium", "Mencabar (KBAT)": "Challenging (HOTS)",
  "Salin prompt game": "Copy game prompt", "Tampal jawapan AI di sini": "Paste the AI answer here", "Jadikan game": "Make the game",
  "▶ Main sekarang": "▶ Play now", "💾 Simpan": "💾 Save", "⬇ Muat turun untuk guna tanpa internet": "⬇ Download to use offline",
  "Tajuk game": "Game title", "Nama murid untuk roda (pilihan)": "Pupil names for the wheel (optional)", "Tiada, isi kemudian": "None, fill in later",
  "Kad padanan": "Matching cards", "Soalan kad gambar": "Picture card questions", "+ Tambah pasangan": "+ Add a pair", "+ Tambah soalan": "+ Add a question",
  "Game saya": "My games", "Dibina": "Created", "Dikemas kini": "Updated", "Main": "Play", "Buka": "Open", "Padam": "Delete", "Padam?": "Delete?", "Belum ada game disimpan.": "No saved games yet.",
  "Murid memadankan kad di atas dengan pasangannya di bawah.": "Pupils match each card on top with its partner below.", "Soalan dipaparkan dan murid memilih satu daripada empat kad.": "A question is shown and pupils pick one of four cards.",
  "Roda memilih kumpulan atau murid, kemudian soalan dibuka.": "The wheel picks a group or a pupil, then a question opens.", "Padankan": "Match", "Pilih kad gambar": "Pick a picture card", "Roda berputar": "Spinning wheel",
  "Prompt disalin. Tampal dalam chat baharu di Claude, ChatGPT atau Gemini, kemudian salin keseluruhan jawapannya.": "Prompt copied. Paste it in a new chat in Claude, ChatGPT or Gemini, then copy the whole answer.",
  "🎨 Gambar cantik daripada ChatGPT": "🎨 Beautiful pictures from ChatGPT", "Salin prompt dan tampal dalam ChatGPT. ChatGPT akan menghasilkan satu kolaj yang mengandungi semua gambar.": "Copy the prompt and paste it into ChatGPT. It makes one collage with all the pictures.", "Simpan kolaj itu, kemudian muat naik di sini.": "Save the collage, then upload it here.", "Apps akan memotong kolaj dan meletakkan setiap gambar pada kad yang betul.": "The app cuts it up and puts each picture on the right card.",
  "Semak gambar": "Check the pictures", "Pastikan setiap gambar sepadan dengan namanya. Jika tertukar, tekan dua gambar untuk menukar tempatnya.": "Make sure each picture matches its name. If two are mixed up, tap both to swap them.", "Potongan tidak kena? Ubah bilangan petak:": "Cut in the wrong place? Change the grid:", "Lajur": "Columns", "Baris": "Rows", "Masukkan ke kad": "Put on the cards",
  "Tekan gambar kecil untuk menukar emoji atau memuat naik gambar sendiri. Semak fakta dan jawapan sebelum bermain di kelas.": "Tap a small picture to change the emoji or upload your own. Check the facts and answers before playing in class.",
  "Bulatan hijau menandakan jawapan yang betul.": "The green circle marks the correct answer.", "Masukkan ke borang": "Fill the form",
  "Game disimpan dalam Game saya.": "Game saved in My games.", "Game disimpan dalam peranti ini sahaja kerana ruang simpanan akaun penuh. Padam beberapa gambar, fail atau game lama dahulu.": "Game saved on this device only because your account storage is full. Delete some old photos, files or games first.", "⏳ Belum sampai ke akaun": "⏳ Not in your account yet", "Memuatkan game…": "Loading game…", "Game ini tidak dapat dimuatkan. Semak sambungan internet dan cuba lagi.": "This game could not be loaded. Check your internet connection and try again.", "Game dimuat turun. Buka fail itu dalam Chrome atau Edge.": "Game downloaded. Open the file in Chrome or Edge.",
  "Semua game yang anda buat disenaraikan di sini, di laptop dan telefon yang log masuk akaun yang sama. Game daripada peranti lain perlukan internet kali pertama dibuka.": "Every game you make is listed here, on any laptop or phone signed in to the same account. Games from another device need internet the first time you open them.",
  "Isi sekurang-kurangnya Topik.": "Fill in at least the Topic.", "Pilih sekurang-kurangnya satu jenis game.": "Pick at least one game type.",
  "Kotak misteri": "Mystery boxes", "Pilih kotak bernombor: soalan, bonus atau hilang giliran.": "Pick a numbered box: a question, a bonus or a lost turn.", "Asingkan kumpulan": "Sort into groups", "Murid memasukkan setiap kad ke dalam kumpulan yang betul.": "Pupils put each card in the right group.",
  "Susun urutan": "Put in order", "Murid menyusun kad langkah atau peristiwa ikut urutan.": "Pupils put steps or events in the right order.", "Betul atau salah": "True or false", "Satu kelas boleh berdiri atau angkat tangan untuk menjawab.": "The whole class can stand or raise a hand to answer.",
  "Kad memori": "Memory cards", "Cari dua kad yang sepadan daripada kad yang tertutup.": "Find two matching cards among the face-down cards.", "Teka gambar": "Guess the picture", "Gambar dibuka sedikit demi sedikit hingga murid dapat meneka.": "A picture is uncovered bit by bit until pupils can guess it.",
  "Cari perkataan": "Word search", "Murid mencari perkataan yang tersembunyi dalam petak huruf.": "Pupils find words hidden in a grid of letters.", "Susun huruf": "Unscramble", "Murid menyusun huruf yang bercampur menjadi perkataan.": "Pupils arrange mixed letters into a word.",
  "Ikut game (lain-lain)": "Match the game (mixed)", "Tangga dan ular": "Snakes and ladders", "Jawab soalan dengan betul untuk membaling dadu.": "Answer correctly to roll the dice.", "Tema": "Theme", "Kebun": "Garden", "Angkasa lepas": "Outer space", "Kereta api": "Train", "Pilih semua": "Select all",
  "Pernyataan betul atau salah": "True or false statements", "+ Tambah pernyataan": "+ Add a statement", "Kad urutan": "Cards in order", "Susun kad di sini mengikut urutan yang betul. Game akan mencampurkannya.": "List the cards here in the right order. The game shuffles them.", "+ Tambah kad": "+ Add a card", "Kad ikut kumpulan": "Cards by group", "Perkataan dan petunjuk": "Words and clues", "+ Tambah perkataan": "+ Add a word", "+ Tambah set": "+ Add a set", "Belum ada kad untuk bahagian ini.": "No cards for this part yet.", "Betul": "True", "Salah": "False",
  "Kotak jawapan masih kosong. Tampal jawapan AI dahulu.": "The answer box is empty. Paste the AI answer first.", "Tiada JSON dijumpai. Pastikan anda menyalin jawapan AI, bukan prompt.": "No JSON found. Make sure you copied the AI's answer, not the prompt.",
  "Jawapan AI rosak. Buka chat baharu, tampal prompt semula dan cuba sekali lagi.": "The AI answer is broken. Open a new chat, paste the prompt again and retry.", "Tiada kad atau soalan dijumpai dalam jawapan AI. Buka chat baharu dan tampal prompt semula.": "No cards or questions found in the AI answer. Open a new chat and paste the prompt again.",
  "Tidak dapat menyalin secara automatik. Salin teks dalam kotak di bawah.": "Could not copy automatically. Copy the text in the box below.", "Belum cukup kad untuk jenis game yang dipilih.": "Not enough cards for the chosen game types.",
  "Game tidak dapat disimpan. Storan pelayar mungkin penuh.": "The game could not be saved. Browser storage may be full.", "Fail ini bukan gambar yang boleh dibaca.": "This file is not a readable picture.", "Muat naik gambar": "Upload a picture", "Buang gambar": "Remove picture", "Siap": "Done", "Tukar gambar kad": "Change card picture",
  "Taip atau tampal satu emoji": "Type or paste one emoji",
});

// ---------- saved games + current draft: IndexedDB (pictures would fill localStorage, which holds the RPH) ----------
// (see game-store.js, which also keeps them in the teacher's account)

const say = (ms, en) => (uiLang() === "en" ? en : ms);
const S = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; } };
const save = (o) => { try { localStorage.setItem(KEY, JSON.stringify({ ...S(), ...o })); } catch {} };
const modes = () => { const m = S().modes; return Array.isArray(m) ? m : FIRST; };
const themeOf = () => (THEMES.some((x) => x[0] === S().theme) ? S().theme : "auto");
const readForm = () => Object.fromEntries(FIELDS.map((id) => [id, ($("#" + id)?.value || "").trim()]));
function setMsg(id, t, cls = "ok") { const e = $(id); if (e) { e.textContent = t; e.className = "status " + (t ? cls : ""); } }

// ---------- prompt: asks only for the content the chosen game types need ----------
function prompt(f) {
  const en = f.gm_lang === "en", need = new Set(modes().map((m) => NEED[m]));
  const K = (t, e) => ({ teks: t, emoji: e }), ex = { tajuk: "...", arahan: "..." }, parts = [];
  if (need.has("pairs")) { ex.padanan = [{ kiri: "...", emoji_kiri: "🌞", kanan: "...", emoji_kanan: "🌱", fakta: "..." }];
    parts.push(`"padanan": 8 pasangan kad. Empat yang pertama untuk pusingan 1 dan empat lagi untuk pusingan 2 yang lebih mencabar.
   - "kiri" dan "kanan" pendek, maksimum 6 patah perkataan.
   - Semua "kiri" mesti berbeza, dan hanya ada SATU "kanan" yang betul untuk setiap satu.
   - "fakta": satu ayat pendek yang menerangkan mengapa pasangan itu betul.`); }
  if (need.has("qs")) { ex.soalan = [{ soalan: "...", emoji: "🌧️", pilihan: [K("...", "💧"), K("...", "🔥"), K("...", "🪨"), K("...", "🌬️")], betul: "teks pilihan yang betul, disalin tepat", sebab: "..." }];
    parts.push(`"soalan": 10 soalan aneka pilihan. Setiap soalan ada 4 pilihan dan hanya SATU jawapan yang betul.
   - Soalan maksimum 18 patah perkataan. Pilihan maksimum 6 patah perkataan.
   - "sebab": satu ayat pendek yang menerangkan jawapan.`); }
  if (need.has("bf")) { ex.betul_salah = [{ penyata: "...", emoji: "🌊", betul: true, sebab: "..." }];
    parts.push(`"betul_salah": 8 pernyataan, separuh betul dan separuh salah, dalam susunan rawak. "betul" ialah true atau false. "sebab" menerangkan fakta yang sebenar dalam satu ayat pendek.`); }
  if (need.has("seq")) { ex.urutan = [{ arahan: "...", langkah: [K("langkah pertama", "1️⃣"), K("langkah kedua", "2️⃣")], sebab: "..." }];
    parts.push(`"urutan": 2 set. Setiap set ada 4 hingga 5 langkah, peringkat, peristiwa atau nilai yang mempunyai SATU urutan yang pasti. Tulis dalam urutan yang BETUL (apps akan mencampurkannya). Setiap langkah maksimum 6 patah perkataan. Jangan masukkan nombor urutan dalam teks atau emoji.`); }
  if (need.has("sort")) { ex.asing = [{ arahan: "...", kumpulan: [{ nama: "...", item: [K("...", "🪨")] }, { nama: "...", item: [K("...", "🛟")] }] }];
    parts.push(`"asing": 2 set. Setiap set ada 2 atau 3 kumpulan, dan jumlah 8 item. Setiap item hanya sesuai untuk SATU kumpulan. Nama kumpulan dan item maksimum 4 patah perkataan.`); }
  if (need.has("kata")) { ex.kata = [{ kata: "...", petunjuk: "...", emoji: "🌱" }];
    parts.push(`"kata": 8 istilah penting topik ini dalam tulisan Rumi. Setiap satu 3 hingga 12 huruf A hingga Z, sebaik-baiknya satu perkataan sahaja, tanpa nombor. "petunjuk": satu ayat pendek yang tidak menyebut perkataan itu. Pilih perkataan yang boleh digambarkan dengan emoji yang jelas dan berbeza.`); }
  parts.push(`"tajuk": nama game, maksimum 5 patah perkataan. "arahan": satu ayat arahan untuk game padanan.`);
  return `Anda guru berpengalaman di Malaysia. Sediakan kandungan game kelas yang dipaparkan pada skrin projektor dan dimainkan secara berkumpulan.

MAKLUMAT
- Mata pelajaran: ${f.gm_mp || "-"}
- Tahun / Tingkatan: ${f.gm_tahun || "-"}
- Topik: ${f.gm_topik}
${f.gm_sksp ? `- Standard Kandungan / Standard Pembelajaran (ikut tepat, jangan keluar daripada skop ini):\n${f.gm_sksp.split("\n").map((l) => "  " + l).join("\n")}\n` : ""}- Aras soalan: ${f.gm_lvl || "Sederhana"}
- Bahasa: ${en ? "English. Write every value in the JSON in simple English suited to the pupils' level." : "Bahasa Melayu baku yang mudah. Jika mata pelajaran ialah bahasa lain, kandungan yang dipelajari boleh dalam bahasa itu."}
${f.gm_extra ? `- Maklumat tambahan daripada guru: ${f.gm_extra}\n` : ""}
KANDUNGAN YANG DIPERLUKAN
${parts.map((p, i) => `${i + 1}. ${p}`).join("\n")}

EMOJI
- Setiap kad perlukan SATU emoji yang paling hampir dengan maksudnya, kerana emoji itu menjadi gambar pada kad.
- Letak emoji dalam medan emoji sahaja. Jangan masukkan emoji dalam teks kad.
- Guna emoji yang berbeza untuk setiap kad dalam satu soalan atau set. Emoji pada soalan atau pernyataan tidak boleh membocorkan jawapan; jika tiada yang sesuai, biarkan "".

Semak semula setiap fakta dan jawapan sebelum membalas. Jangan reka fakta.

Balas dengan SATU blok kod JSON sahaja, tanpa penerangan lain dan tanpa Canvas, fail atau Artifact. Ikut nama medan ini dengan tepat:
${JSON.stringify(ex, null, 1)}

Jangan guna tanda petikan berganda (") di dalam teks; guna petikan tunggal (') jika perlu. Pastikan JSON lengkap hingga kurungan } terakhir.`;
}

// ---------- AI answer → draft { title, arahan, pairs:[{a,b,f}], qs:[{q,e,i,opt:[{t,e,i}],ok,say}] } ----------
const str = (v, n) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const emo = (v) => { const s = str(v, 24); return /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20E3/u.test(s) ? [...new Intl.Segmenter().segment(s)].slice(0, 2).map((x) => x.segment).join("") : ""; };
export function parseGame(text) {
  let t = String(text || "").replace(/```(?:json)?/gi, "").replace(/[\u201C\u201D\u201E]/g, '"').replace(/\u00A0/g, " ");
  if (!t.trim()) throw new Error("Kotak jawapan masih kosong. Tampal jawapan AI dahulu.");
  const k = Math.max(t.lastIndexOf('"tajuk"'), 0), a = k ? t.lastIndexOf("{", k) : t.indexOf("{");
  if (a < 0) throw new Error("Tiada JSON dijumpai. Pastikan anda menyalin jawapan AI, bukan prompt.");
  t = t.slice(a);
  let d = null;
  for (const s of [t.slice(0, t.lastIndexOf("}") + 1), t]) { try { d = JSON.parse(s); break; } catch {} try { d = JSON.parse(jsonrepair(s)); break; } catch {} }
  if (!d || typeof d !== "object") throw new Error("Jawapan AI rosak. Buka chat baharu, tampal prompt semula dan cuba sekali lagi.");
  const pairs = (Array.isArray(d.padanan) ? d.padanan : []).map((p) => ({ a: { t: plain(str(p?.kiri, 80)), e: emo(p?.emoji_kiri) }, b: { t: plain(str(p?.kanan, 80)), e: emo(p?.emoji_kanan) }, f: str(p?.fakta, 200) })).filter((p) => p.a.t && p.b.t && p.a.t !== "...");
  let drop = 0;
  const qs = (Array.isArray(d.soalan) ? d.soalan : []).map((q) => {
    const opt = (Array.isArray(q?.pilihan) ? q.pilihan : []).map((o) => (typeof o === "string" ? { t: plain(str(o, 80)), e: "" } : { t: plain(str(o?.teks, 80)), e: emo(o?.emoji) })).filter((o) => o.t).slice(0, 4);
    const n = (s) => plain(str(s, 80)).toLowerCase().replace(/[.!]+$/, "");
    const ok = typeof q?.betul === "number" ? -1 : opt.findIndex((o) => n(o.t) === n(q?.betul));
    return { q: str(q?.soalan, 200), e: emo(q?.emoji), opt, ok, say: str(q?.sebab, 240) };
  }).filter((q) => { const good = q.q && q.q !== "..." && q.opt.length >= 2 && q.ok >= 0; if (!good) drop++; return good; });
  const arr = (v) => (Array.isArray(v) ? v : []), cd = (o) => (typeof o === "string" ? { t: plain(str(o, 80)), e: "" } : { t: plain(str(o?.teks, 80)), e: emo(o?.emoji) }), real = (t) => t && t !== "...";
  const bf = arr(d.betul_salah).map((b) => ({ s: str(b?.penyata, 200), e: emo(b?.emoji), ok: b?.betul === true || /^(true|betul|ya)$/i.test(String(b?.betul)), say: str(b?.sebab, 240) })).filter((b) => real(b.s));
  const seq = arr(d.urutan).map((u) => ({ t: str(u?.arahan, 120), o: arr(u?.langkah).map(cd).filter((c) => real(c.t)).slice(0, 6), say: str(u?.sebab, 240) })).filter((u) => u.o.length > 2);
  const sort = arr(d.asing).map((a) => { const g = arr(a?.kumpulan).filter((k) => str(k?.nama, 60)).slice(0, 3); return { t: str(a?.arahan, 120), g: g.map((k) => str(k.nama, 60)), items: g.flatMap((k, i) => arr(k.item).map((x) => ({ ...cd(x), g: i }))).filter((c) => real(c.t)).slice(0, 12) }; }).filter((a) => a.g.length > 1 && a.items.length > 1);
  const kata = arr(d.kata).map((k) => ({ w: plain(str(k?.kata, 30)), h: str(k?.petunjuk, 200), e: emo(k?.emoji) })).filter((k) => real(k.w));
  if (!pairs.length && !qs.length && !bf.length && !seq.length && !sort.length && !kata.length) throw new Error("Tiada kad atau soalan dijumpai dalam jawapan AI. Buka chat baharu dan tampal prompt semula.");
  return { title: str(d.tajuk, 60), arahan: str(d.arahan, 120), pairs, qs, bf, seq, sort, kata, drop };
}

// ---------- draft → player data ----------
function toPlayer(d, extra = {}) {
  const cards = {}; let n = 0;
  const add = (c) => { const id = "k" + n++; cards[id] = { l: plain(c.t), ...artwork({ ...c, t: plain(c.t) }, n) }; return id; };
  const ps = d.pairs.filter((p) => p.a.t && p.b.t), rounds = [], say = {};
  // Rounds of 4; a last round with a single pair would be no game, so it joins the one before it.
  const size = []; for (let left = ps.length; left > 0;) { const k = left === 5 ? 5 : Math.min(4, left); size.push(k); left -= k; }
  let i = 0;
  for (const k of size) {
    const p = {};
    for (const x of ps.slice(i, i + k)) { const a = add(x.a), b = add(x.b); p[a] = b; if (x.f) say[b] = x.f; }
    rounds.push({ t: d.arahan || "", p }); i += k;
  }
  const qs = d.qs.map((q) => {
    const o = q.opt.map((c, j) => ({ c, j })).filter((x) => x.c.t);
    if (!q.q || o.length < 2 || !o.some((x) => x.j === q.ok)) return null;
    const ids = o.map((x) => [x.j, add(x.c)]);
    const r = { q: q.q, opt: ids.map((x) => x[1]), ans: ids.find((x) => x[0] === q.ok)[1], say: q.say };
    if (q.e || q.i) r.pic = add({ t: "", e: q.e, i: q.i });
    return r;
  }).filter(Boolean);
  const img = (c) => (c.i || c.e ? add({ t: "", e: c.e, i: c.i }) : undefined);
  const bf = (d.bf || []).filter((b) => b.s).map((b) => ({ s: b.s, c: img(b), ok: b.ok, say: b.say }));
  const seq = (d.seq || []).map((u) => ({ t: u.t, o: u.o.filter((c) => c.t).map(add), say: u.say })).filter((u) => u.o.length > 1);
  const sort = (d.sort || []).map((a) => ({ t: a.t, g: a.g, items: a.items.filter((c) => c.t).map((c) => [add(c), c.g]) })).filter((a) => a.items.length > 1);
  const kata = (d.kata || []).filter((k) => k.w).map((k) => ({ w: k.w, h: k.h, c: img(k) }));
  const letters = kata.filter((k) => k.w.replace(/[^A-Za-z]/g, "").length > 2).length;
  const ok = { match: ps.length > 1, memori: ps.length > 2, quiz: qs.length, roda: qs.length, kotak: qs.length > 1, ular: qs.length > 1, bf: bf.length, seq: seq.length, sort: sort.length, teka: kata.filter((k) => k.c).length > 2, cari: letters > 2, huruf: letters };
  return { title: d.title || "Game PdP", sub: d.sub || "", lang: d.lang || "ms", modes: (d.modes?.length ? d.modes : FIRST).filter((m) => ok[m]), cards, rounds, say, qs, bf, seq, sort, kata, theme: d.theme || "auto", ...extra };
}
// Backdrop pictures. Without them (offline, slow line) the player shows its own drawings.
let GB = { bg: {}, ob: {} }, gbJob = null;
const loadGB = () => (gbJob ||= fetch("game-latar.json").then((r) => { if (!r.ok) throw 0; return r.json(); }).then((j) => { GB = j; }).catch(() => { gbJob = null; }));
// Time limits set inside the player go along with a downloaded game.
const mainSt = () => { try { return JSON.parse(localStorage.getItem(MAIN) || "{}") || {}; } catch { return {}; } };
const masa = () => { const m = mainSt().masa; return m && Object.keys(m).length ? { masa: m } : {}; };
const waitGB = () => Promise.race([loadGB(), new Promise((r) => setTimeout(r, 8000))]);
const html = (data) => PLAYER.replace("/*TITLE*/", () => esc(data.title)).replace("/*DATA*/", () => JSON.stringify({ ...data, gb: GB }).replace(/</g, "\\u003c"));

async function play(data) {
  if (!data.modes?.length && data.modes) { setMsg("#gm_msg4", "Belum cukup kad untuk jenis game yang dipilih.", "err"); return; }
  closePlayer();
  const box = document.createElement("div"); box.id = "gmPlay"; box.className = "gm-play";
  const f = document.createElement("iframe"); f.title = data.title; f.allow = "fullscreen; autoplay";
  box.append(f); document.body.append(box); document.documentElement.style.overflow = "hidden";
  if (!GB.bg.kebun) { box.classList.add("tunggu"); await waitGB(); box.classList.remove("tunggu"); if (!box.isConnected) return; }
  f.onload = () => f.focus(); f.srcdoc = html({ ...data, app: true });
}
function closePlayer() { const b = $("#gmPlay"); if (b) { b.remove(); document.documentElement.style.overflow = ""; renderMasa(); } }
window.addEventListener("message", (e) => { const f = $("#gmPlay iframe"); if (f && e.source === f.contentWindow && e.data === "game-tutup") closePlayer(); });
window.addEventListener("popstate", closePlayer);

// ---------- editor ----------
let D = null, timer = 0, dirty = false; // dirty = changed since it was last saved in "Game saya"
const keep = () => { dirty = true; clearTimeout(timer); timer = setTimeout(() => { if (D) put({ ...D, id: "draf" }).catch(() => {}); }, 400); };
const card = (c, path) => `<span class="gm-c"><button type="button" class="gm-p" data-pic="${path}" aria-label="Tukar gambar kad">${c.i ? `<img src="${esc(c.i)}" alt="">` : thumb(c) || esc(c.e || "➕")}</button><input data-t="${path}" value="${esc(c.t)}" maxlength="80"></span>`;
// path "p.0.a" pair side, "q.0.q" question, "q.0.2" option, "b.0" statement, "u.0.1" step, "s.0.1" item to sort, "k.0" word
const at = (path) => { const [k, i, s] = path.split("."); return k === "p" ? D.pairs[i][s] : k === "b" ? D.bf[i] : k === "u" ? D.seq[i].o[s] : k === "s" ? D.sort[i].items[s] : k === "k" ? D.kata[i] : s === "q" ? D.qs[i] : D.qs[i].opt[s]; };
const picB = (c, path) => `<button type="button" class="gm-p" data-pic="${path}" aria-label="Tukar gambar kad">${c.i ? `<img src="${esc(c.i)}" alt="">` : thumb(c) || esc(c.e || "➕")}</button>`;
const delB = (path) => `<button type="button" class="gm-x" data-x="${path}" aria-label="Buang">✕</button>`;
const field = (path, key, v, label, max = 200) => `<input data-f="${path}|${key}" value="${esc(v)}" maxlength="${max}" aria-label="${label}">`;
function renderEd() {
  const v = $("#gm_step4"); if (!v) return;
  v.hidden = !D; if (!D) return;
  $("#gm_title").value = D.title;
  $("#gm_pairs").innerHTML = D.pairs.map((p, i) => `<div class="gm-row">${card(p.a, `p.${i}.a`)}<b aria-hidden="true">↔</b>${card(p.b, `p.${i}.b`)}<button type="button" class="gm-x" data-x="p.${i}" aria-label="Buang">✕</button></div>`).join("");
  $("#gm_qs").innerHTML = D.qs.map((q, i) => `<div class="gm-q"><div class="gm-row"><button type="button" class="gm-p" data-pic="q.${i}.q" aria-label="Tukar gambar kad">${q.i ? `<img src="${esc(q.i)}" alt="">` : esc(q.e || "➕")}</button><input data-q="${i}" value="${esc(q.q)}" maxlength="200" aria-label="Soalan ${i + 1}"><button type="button" class="gm-x" data-x="q.${i}" aria-label="Buang">✕</button></div>
    <div class="gm-o">${q.opt.map((o, j) => `<label><input type="radio" name="gmq${i}" data-ok="${i}.${j}"${j === q.ok ? " checked" : ""} aria-label="Jawapan betul">${card(o, `q.${i}.${j}`)}</label>`).join("")}</div></div>`).join("");
  const none = `<p class="note">Belum ada kad untuk bahagian ini.</p>`, need = new Set(modes().map((m) => NEED[m]));
  $("#gm_bf").innerHTML = (D.bf || []).map((b, i) => `<div class="gm-row">${picB(b, `b.${i}`)}${field(`b.${i}`, "s", b.s, "Pernyataan")}<select data-f="b.${i}|ok" aria-label="Jawapan betul"><option value="1"${b.ok ? " selected" : ""}>Betul</option><option value=""${b.ok ? "" : " selected"}>Salah</option></select>${delB(`b.${i}`)}</div>`).join("") || none;
  $("#gm_seq").innerHTML = (D.seq || []).map((u, i) => `<div class="gm-q">${field(`U.${i}`, "t", u.t, "Arahan", 120)}${u.o.map((c, j) => `<div class="gm-row"><b>${j + 1}</b>${picB(c, `u.${i}.${j}`)}${field(`u.${i}.${j}`, "t", c.t, "Kad", 80)}${delB(`u.${i}.${j}`)}</div>`).join("")}<button type="button" class="vd-alt" data-add="u.${i}">+ Tambah kad</button></div>`).join("") || none;
  $("#gm_sort").innerHTML = (D.sort || []).map((a, i) => `<div class="gm-q">${field(`S.${i}`, "t", a.t, "Arahan", 120)}<div class="gm-row">${a.g.map((g, j) => field(`G.${i}`, j, g, "Kumpulan", 60)).join("")}</div>${a.items.map((c, j) => `<div class="gm-row">${picB(c, `s.${i}.${j}`)}${field(`s.${i}.${j}`, "t", c.t, "Kad", 80)}<select data-f="s.${i}.${j}|g" aria-label="Kumpulan">${a.g.map((g, n) => `<option value="${n}"${n === c.g ? " selected" : ""}>${esc(g)}</option>`).join("")}</select>${delB(`s.${i}.${j}`)}</div>`).join("")}<button type="button" class="vd-alt" data-add="s.${i}">+ Tambah kad</button></div>`).join("") || none;
  $("#gm_kata").innerHTML = (D.kata || []).map((k, i) => `<div class="gm-row gm-k">${picB(k, `k.${i}`)}${field(`k.${i}`, "w", k.w, "Perkataan", 30)}${field(`k.${i}`, "h", k.h, "Petunjuk")}${delB(`k.${i}`)}</div>`).join("") || none;
  // Show only the parts that the chosen games use (or that already hold cards).
  for (const k of ["pairs", "qs", "bf", "seq", "sort", "kata"]) $("#gm_ed_" + k).hidden = !need.has(k) && !(D[k] || []).length;
  renderSheets();
  let ks = []; try { ks = (JSON.parse(localStorage.getItem(KKEY) || "{}").classes || []).filter((c) => c.students?.length); } catch {}
  const cur = $("#gm_kelas").value;
  $("#gm_kelas").innerHTML = `<option value="">Tiada, isi kemudian</option>` + ks.map((c) => `<option value="${esc(c.id)}">${esc(c.name)} (${c.students.length})</option>`).join("");
  if (ks.some((c) => c.id === cur)) $("#gm_kelas").value = cur;
}
// ---------- collage: one ChatGPT picture for up to 8 cards ----------
const needed = () => new Set(modes().map((m) => NEED[m]));
const curSheets = () => sheets(subjects(D, needed()));
function renderSheets() {
  const has = pictured(D), a = curSheets(), box = $("#gm_sheets");
  box.innerHTML = a.map((s, i) => { const n = s.filter((x) => has(x.t)).length;
    return `<div class="gm-sh"><div><b>${say("Kolaj", "Collage")} ${i + 1}: ${s.length} ${say("gambar", "pictures")}${n === s.length ? " ✓" : n ? ` (${n} ${say("sudah ada", "done")})` : ""}</b><small>${esc(s.map((x) => x.t).join(", "))}</small></div><span><button type="button" class="sun" data-cp="${i}">${say("Salin prompt", "Copy prompt")}</button><label class="vd-refadd">${say("Muat naik kolaj", "Upload collage")}<input type="file" data-cu="${i}" accept="image/*" hidden></label></span></div>`; }).join("")
    + (a.length > 1 ? `<p class="note">${say("Kolaj 1 paling penting. Kad yang belum ada gambar akan terus menggunakan gambar daripada apps, jadi kolaj lain boleh dibuat kemudian.", "Collage 1 matters most. Cards without a picture keep the app's own picture, so the other collages can wait.")}</p>` : "");
}
function initCollage(done) {
  const dlg = $("#gm_col"), cells = $("#gm_cells"), cc = $("#gm_cc"), cr = $("#gm_cr"); let src = null, list = [], pics = [], sel = -1;
  cc.innerHTML = cr.innerHTML = [1, 2, 3, 4, 5, 6].map((n) => `<option>${n}</option>`).join("");
  const draw = () => { cells.style.setProperty("--k", Math.min(4, +cc.value));
    cells.innerHTML = pics.map((p, i) => `<button type="button" class="gm-ce${i === sel ? " on" : ""}${list[i] ? "" : " no"}" data-i="${i}" aria-pressed="${i === sel}"><img src="${p}" alt="">${list[i] ? esc(list[i].t) : say("Tidak digunakan", "Not used")}</button>`).join(""); };
  const cut = () => { sel = -1; pics = cutCollage(src, +cc.value, +cr.value); draw(); };
  $("#gm_sheets").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-cp]"); if (!b) return;
    const i = +b.dataset.cp, s = curSheets()[i]; if (!s) return;
    // The order in the prompt is kept, so later edits to the cards cannot shift the pictures.
    (D.col ||= {})[i] = s; keep();
    const t = collagePrompt(s, D.sub || D.title), box = $("#gm_colBox"); box.value = t;
    try { await navigator.clipboard.writeText(t); box.hidden = true; setMsg("#gm_msgC", say(`Prompt kolaj ${i + 1} disalin. Tampal dalam ChatGPT, simpan gambarnya, kemudian tekan Muat naik kolaj.`, `Prompt for collage ${i + 1} copied. Paste it into ChatGPT, save the picture, then press Upload collage.`)); }
    catch { box.hidden = false; box.focus(); box.select(); setMsg("#gm_msgC", "Tidak dapat menyalin secara automatik. Salin teks dalam kotak di bawah.", "err"); }
  });
  $("#gm_sheets").addEventListener("change", async (e) => {
    const x = e.target.closest("[data-cu]"), f = x?.files[0]; if (!f) return; x.value = "";
    const i = +x.dataset.cu; list = D.col?.[i] || curSheets()[i]; setMsg("#gm_msgC", "");
    try { src = await readCollage(f); } catch { return setMsg("#gm_msgC", "Fail ini bukan gambar yang boleh dibaca.", "err"); }
    const [c, r] = guessGrid(src, list.length); cc.value = c; cr.value = r; cut(); dlg.showModal();
  });
  cc.onchange = cr.onchange = cut;
  cells.onclick = (e) => { const b = e.target.closest("[data-i]"); if (!b) return; const i = +b.dataset.i;
    if (sel < 0) sel = i; else { [pics[sel], pics[i]] = [pics[i], pics[sel]]; sel = -1; } draw(); };
  $("#gm_colX").onclick = () => dlg.close();
  $("#gm_colOk").onclick = () => { const n = place(D, Object.fromEntries(list.map((s, i) => [s.t, pics[i]]).filter((x) => x[1]))); dlg.close(); done();
    setMsg("#gm_msgC", say(`Siap. ${n} kad sudah ada gambar baharu. Tekan Main sekarang untuk melihatnya.`, `Done. ${n} cards have new pictures. Press Play to see them.`)); };
  dlg.addEventListener("close", () => { src = null; pics = []; cells.innerHTML = ""; });
}
const classNames = () => { const id = $("#gm_kelas").value; if (!id) return []; try { return JSON.parse(localStorage.getItem(KKEY)).classes.find((c) => c.id === id).students.map((s) => s.name).filter(Boolean); } catch { return []; } };
const withModes = () => ({ ...D, modes: modes(), theme: themeOf() });
async function simpan() {
  D.gid ||= rid();
  const { gid, ...g } = withModes(), r = await gameSave({ ...g, id: gid, at: Date.now() });
  keep(); dirty = false; renderSaved();
  return r;
}
// Chosen games the current cards cannot fill, e.g. a game type ticked after the AI answered.
const lacking = (data) => modes().filter((m) => !data.modes.includes(m)).map((m) => MODES.find((x) => x[0] === m)[2]);
const warnLack = (data) => { const l = lacking(data); if (l.length) setMsg("#gm_msg4", say(`Belum ada kad untuk: ${l.join(", ")}. Salin prompt semula untuk mendapatkannya.`, `No cards yet for: ${l.join(", ")}. Copy the prompt again to get them.`), "err"); };

function shrink(file) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, 560 / Math.max(img.width, img.height)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
      const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL("image/jpeg", 0.8)); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("bad image")); };
    img.src = url;
  });
}

// A game's id starts with the time it was made (see rid); at = when it was last saved.
const madeAt = (g) => { const t = parseInt(g.id.slice(0, 8), 36); return g.id.length === 13 && t > 1.7e12 && t <= g.at ? t : g.at; };
const when = (t) => { const d = new Date(t), p = (n) => String(n).padStart(2, "0"); return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}, ${p(d.getHours())}:${p(d.getMinutes())}`; };
const dates = (g) => { const m = madeAt(g); return `<small class="gm-dt">🗓️ <i>Dibina</i> ${when(m)}${g.at - m > 60000 ? ` · <i>Dikemas kini</i> ${when(g.at)}` : ""}</small>`; };
async function renderSaved() {
  const box = $("#gm_list"); if (!box) return;
  let a = []; try { a = (await all()).filter((x) => x.id !== "draf").sort((x, y) => y.at - x.at); } catch {}
  const w = waiting(); $("#gm_go").hidden = !a.length; $("#gm_cnt").textContent = `(${a.length})`;
  box.innerHTML = a.length ? a.map((g) => `<div class="gm-s" data-id="${esc(g.id)}"><b>${esc(g.title)}</b><small>${esc(g.sub || "")}</small>${dates(g)}${w[g.id] ? `<small>⏳ Belum sampai ke akaun</small>` : ""}<span><button type="button" class="primary" data-act="main">Main</button><button type="button" data-act="buka">Buka</button><button type="button" class="pink" data-act="padam">Padam</button></span></div>`).join("") : `<p class="note">Belum ada game disimpan.</p>`;
}

function initPicker() {
  const [mp, th, tp, sk] = ["gmk_mp", "gmk_th", "gmk_tp", "gmk_sk"].map((x) => $("#" + x)), sp = $("#gm_sp"), btn = $("#gmk_isi");
  const opt = (v, t) => `<option value="${esc(v)}">${esc(t)}</option>`;
  const src = () => ($("#gm_lang").value === "en" ? { ...DSKP, ...DSKP_EN } : DSKP);
  // English DSKP covers fewer years; the Malay one fills the gaps.
  const doc = () => src()[mp.value]?.[th.value] || DSKP[mp.value]?.[th.value];
  const topic = () => (doc()?.t || [])[tp.value], skO = () => (topic()?.[2] || [])[sk.value];
  const reset = (...els) => { els.forEach((e) => { e.innerHTML = ""; e.disabled = true; }); sp.innerHTML = ""; btn.disabled = true; };
  mp.innerHTML = opt("", "— pilih —") + Object.keys(DSKP).map((s) => opt(s, s)).join("");
  mp.onchange = () => { reset(th, tp, sk); if (!DSKP[mp.value]) return; th.innerHTML = opt("", "— pilih —") + Object.keys(DSKP[mp.value]).map((l) => opt(l, l)).join(""); th.disabled = false; };
  th.onchange = () => { reset(tp, sk); const d = doc(); if (!d) return; [tp, sk].forEach((e) => (e.dir = d.rtl ? "rtl" : ""));
    tp.innerHTML = opt("", "— pilih —") + d.t.map((t, i) => opt(i, `${t[0]}.0 ${t[1] ? titleCase(t[1]) : "Tajuk " + t[0]}${t[3] ? ` (${t[3]})` : ""}`)).join(""); tp.disabled = false; };
  const showSp = () => { const s = skO(); sp.innerHTML = ""; btn.disabled = !s; if (!s) return; sp.classList.toggle("rtl", !!doc()?.rtl);
    sp.innerHTML = s[2].map(([n, t, r], i) => `<label><input type="checkbox" value="${i}"${i === 0 ? " checked" : ""}><span><b>${esc(n)}</b> ${esc(t)}${r ? `<small class="dk-rumi" dir="ltr">${esc(r)}</small>` : ""}</span></label>`).join(""); };
  tp.onchange = () => { reset(sk); const t = topic(); if (!t) return; sk.innerHTML = t[2].map((s, i) => opt(i, `${s[0]} ${s[1]}`)).join(""); sk.disabled = false; showSp(); };
  sk.onchange = showSp;
  btn.onclick = () => {
    const t = topic(), s = skO(); if (!t || !s) return;
    const both = (j, r) => (r ? `${j} (${r})` : j), picked = [...sp.querySelectorAll("input:checked")].map((c) => s[2][+c.value]);
    $("#gm_mp").value = mp.value; $("#gm_tahun").value = th.value; $("#gm_topik").value = both(s[1], s[3]);
    $("#gm_sksp").value = [`SK ${both(`${s[0]} ${s[1]}`, s[3])}`, ...picked.map(([n, x, r]) => `SP ${both(`${n} ${x}`, r)}`)].join("\n");
    save(readForm()); setMsg("#gm_msg1", say(`SK ${s[0]} dan ${picked.length} SP dimasukkan.`, `Standard ${s[0]} and ${picked.length} learning standard(s) added.`));
  };
  $("#gm_lang").addEventListener("change", () => { if (th.value) th.onchange(); });
}

const renderModes = () => { const m = modes(); $("#gm_modes").innerHTML = MODES.map(([k, e, n, d]) => `<button type="button" class="gm-m" data-m="${k}" aria-pressed="${m.includes(k)}"><i aria-hidden="true">${e}</i><b>${n}</b><small>${d}</small></button>`).join("");
  $("#gm_themes").innerHTML = THEMES.map(([k, n, v]) => `<button type="button" class="gm-m gm-t" data-th="${k}" aria-pressed="${k === themeOf()}"><svg viewBox="0 0 160 90" aria-hidden="true">${THUMB[k] ? `<image href="${THUMB[k]}" width="160" height="90" preserveAspectRatio="xMidYMid slice"/>` : v}</svg><b>${n}</b></button>`).join(""); };
// Minutes per game live in the player's own settings, so the setup page and the game always show the same time.
const MINIT = [0, 3, 5, 10, 15, 20, 30];
const setMasa = (ks, n) => { n = Math.min(120, Math.max(0, Math.round(+n) || 0)); const o = mainSt(), m = { ...o.masa }; for (const k of ks) if (n) m[k] = n; else delete m[k]; try { localStorage.setItem(MAIN, JSON.stringify({ ...o, masa: m })); } catch {} };
function masaBtn() {
  const t = mainSt().masa || {}, v = modes().map((k) => t[k] || 0), n = v.every((x) => x === v[0]) ? v[0] || 0 : -1;
  $("#gm_masaAll").innerHTML = MINIT.map((i) => `<button type="button" data-n="${i}" aria-pressed="${i === n}">${i ? `${i} minit` : "Tiada had"}</button>`).join("");
}
function renderMasa() {
  const t = mainSt().masa || {}, m = modes(); masaBtn();
  $("#gm_masa").innerHTML = MODES.filter((x) => m.includes(x[0])).map(([k, e, n]) => `<label><i aria-hidden="true" style="font-style:normal">${e}</i><b>${n}</b><input type="number" inputmode="numeric" min="0" max="120" data-mk="${k}" value="${t[k] || ""}" placeholder="–"><small>minit</small></label>`).join("");
}
// "Ulang semula": empties the page and the current cards. Saved games stay.
async function ulang() {
  D = null; clearTimeout(timer);
  try { localStorage.removeItem(KEY); } catch {}
  setMasa(MODES.map((x) => x[0]), 0);
  for (const id of FIELDS) { const e = $("#" + id); if (e.tagName === "SELECT") e.value = ([...e.options].find((o) => o.defaultSelected) || e.options[0]).value; else e.value = ""; }
  $("#gmk_mp").value = ""; $("#gmk_mp").onchange();
  for (const id of ["#gm_ans", "#gm_promptBox", "#gm_colBox", "#gm_title"]) $(id).value = "";
  $("#gm_promptBox").hidden = $("#gm_colBox").hidden = true;
  for (const id of ["#gm_msg1", "#gm_msg3", "#gm_msg4", "#gm_msgC"]) setMsg(id, "");
  try { await run("readwrite", (s) => s.delete("draf")); } catch {}
  renderGame(); setMsg("#gm_msg0", "Semua sudah dikosongkan. Game yang disimpan dalam Game saya masih ada.");
}
export function renderGame() { loadGB(); renderModes(); renderMasa(); renderEd(); renderSaved(); }
export async function gameWipe() { D = null; closePlayer(); try { localStorage.removeItem(KEY); localStorage.removeItem(MAIN); } catch {} for (const id of FIELDS) { const e = $("#" + id); if (e) e.tagName === "SELECT" ? (e.selectedIndex = 0) : (e.value = ""); } $("#gm_ans").value = ""; try { await gamesClear(); } catch {} renderGame(); }

export function initGame() {
  const v = $("#v-game"); if (!v) return;
  const st = S(); for (const id of FIELDS) if (st[id] != null) $("#" + id).value = st[id];
  if (!$("#gm_lvl").value) $("#gm_lvl").value = "Sederhana";
  initPicker(); renderGame();
  onGames(renderSaved);
  $("#gm_go").onclick = () => $("#gm_mine").scrollIntoView({ behavior: "smooth", block: "start" });
  all().then((a) => { const d = a.find((x) => x.id === "draf"); if (d && !D) { D = d; renderEd(); if (!d.gid) simpan().catch(() => {}); } }) // a game made before games were saved by themselves
    .catch(() => {});
  v.addEventListener("input", (e) => {
    const x = e.target, ds = x.dataset;
    if (FIELDS.includes(x.id)) return save(readForm());
    if (!D) return;
    if (x.id === "gm_title") D.title = x.value.trim();
    else if (ds.t) at(ds.t).t = x.value.trim();
    else if (ds.q) D.qs[ds.q].q = x.value.trim();
    else if (ds.f) { const [pt, key] = ds.f.split("|"), [k, i] = pt.split("."), v = x.value.trim();
      if (k === "U") D.seq[i].t = v; else if (k === "S") D.sort[i].t = v; else if (k === "G") { D.sort[i].g[key] = v; }
      else at(pt)[key] = key === "ok" ? !!v : key === "g" ? +v : v; }
    else if (ds.ok) { const [i, j] = ds.ok.split("."); D.qs[i].ok = +j; }
    else return;
    keep();
  });
  v.addEventListener("change", (e) => { if (D && e.target.dataset.f?.startsWith("G.")) renderEd(); });
  $("#gm_demo").onclick = () => play({ ...CONTOH, theme: themeOf() });
  $("#gm_modes").onclick = (e) => { const k = e.target.closest("[data-m]")?.dataset.m; if (!k) return; const m = modes(); save({ modes: MODES.map((x) => x[0]).filter((x) => (x === k ? !m.includes(x) : m.includes(x))) }); renderModes(); renderMasa(); renderEd(); };
  $("#gm_themes").onclick = (e) => { const k = e.target.closest("[data-th]")?.dataset.th; if (k) { save({ theme: k }); renderModes(); } };
  $("#gm_all").onclick = () => { save({ modes: MODES.map((x) => x[0]) }); renderModes(); renderMasa(); renderEd(); };
  $("#gm_masaAll").onclick = (e) => { const n = e.target.closest("[data-n]")?.dataset.n; if (n != null) { setMasa(MODES.map((x) => x[0]), n); renderMasa(); } };
  $("#gm_masa").oninput = (e) => { setMasa([e.target.dataset.mk], e.target.value); masaBtn(); };
  $("#gm_masa").onchange = renderMasa;
  let resetT;
  $("#gm_reset").onclick = (e) => {
    const b = e.currentTarget, off = () => { clearTimeout(resetT); delete b.dataset.confirm; b.textContent = "↺ Ulang semula"; };
    if (b.dataset.confirm) { off(); return ulang(); }
    b.dataset.confirm = "1"; b.textContent = "Tekan sekali lagi untuk kosongkan"; setMsg("#gm_msg0", ""); resetT = setTimeout(off, 4000);
  };
  $("#gm_copy").onclick = async () => {
    const f = readForm();
    if (!f.gm_topik) { setMsg("#gm_msg3", "Isi sekurang-kurangnya Topik.", "err"); $("#gm_topik").focus(); return; }
    if (!modes().length) { setMsg("#gm_msg3", "Pilih sekurang-kurangnya satu jenis game.", "err"); return; }
    const t = prompt(f), box = $("#gm_promptBox"); box.value = t;
    try { await navigator.clipboard.writeText(t); box.hidden = true; setMsg("#gm_msg3", "Prompt disalin. Tampal dalam chat baharu di Claude, ChatGPT atau Gemini, kemudian salin keseluruhan jawapannya."); }
    catch { setMsg("#gm_msg3", "Tidak dapat menyalin secara automatik. Salin teks dalam kotak di bawah.", "err"); box.hidden = false; box.focus(); box.select(); }
  };
  $("#gm_make").onclick = () => {
    try {
      const g = parseGame($("#gm_ans").value), f = readForm();
      D = { title: g.title || f.gm_topik, arahan: g.arahan, pairs: g.pairs, qs: g.qs, bf: g.bf, seq: g.seq, sort: g.sort, kata: g.kata, sub: [f.gm_mp, f.gm_tahun, f.gm_topik].filter(Boolean).join(" · "), lang: f.gm_lang || "ms" };
      keep(); renderEd(); $("#gm_ans").value = ""; simpan().catch(() => {});
      const n = [[g.pairs, "pasangan kad", "card pairs"], [g.qs, "soalan", "questions"], [g.bf, "pernyataan", "statements"], [g.seq, "set urutan", "ordering sets"], [g.sort, "set kumpulan", "sorting sets"], [g.kata, "perkataan", "words"]].filter((x) => x[0].length);
      setMsg("#gm_msg3", say(`Dimasukkan: ${n.map((x) => `${x[0].length} ${x[1]}`).join(", ")}.${g.drop ? ` ${g.drop} soalan ditinggalkan kerana jawapannya tidak jelas.` : ""}`,
        `Added: ${n.map((x) => `${x[0].length} ${x[2]}`).join(", ")}.${g.drop ? ` ${g.drop} question(s) left out because the answer was unclear.` : ""}`));
      $("#gm_step4").scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (e) { setMsg("#gm_msg3", e.message, "err"); }
  };
  $("#gm_play").onclick = () => { if (!modes().length) return setMsg("#gm_msg4", "Pilih sekurang-kurangnya satu jenis game.", "err"); setMsg("#gm_msg4", ""); if (dirty) simpan().catch(() => {}); const n = classNames(), data = toPlayer(withModes(), n.length ? { names: n } : {}); play(data); if (data.modes.length) warnLack(data); };
  $("#gm_save").onclick = async () => {
    try {
      const r = await simpan();
      if (r.full) setMsg("#gm_msg4", "Game disimpan dalam peranti ini sahaja kerana ruang simpanan akaun penuh. Padam beberapa gambar, fail atau game lama dahulu.", "err");
      else setMsg("#gm_msg4", "Game disimpan dalam Game saya.");
    } catch { setMsg("#gm_msg4", "Game tidak dapat disimpan. Storan pelayar mungkin penuh.", "err"); }
  };
  $("#gm_dl").onclick = async () => {
    const data = toPlayer(withModes(), masa()); if (!data.modes.length) return setMsg("#gm_msg4", "Belum cukup kad untuk jenis game yang dipilih.", "err");
    if (!GB.bg.kebun) { setMsg("#gm_msg4", "Menyediakan fail game…"); await waitGB(); }
    // Pupil names are left out on purpose: the file may be shared.
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([html(data)], { type: "text/html" })); a.download = `Game_${data.title.replace(/[^\p{L}\p{N}]+/gu, "_").replace(/^_|_$/g, "")}.html`;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); setMsg("#gm_msg4", "Game dimuat turun. Buka fail itu dalam Chrome atau Edge.");
  };
  $("#gm_addP").onclick = () => { D.pairs.push({ a: { t: "", e: "" }, b: { t: "", e: "" }, f: "" }); keep(); renderEd(); };
  $("#gm_addQ").onclick = () => { D.qs.push({ q: "", e: "", opt: [0, 1, 2, 3].map(() => ({ t: "", e: "" })), ok: 0, say: "" }); keep(); renderEd(); };
  $("#gm_addB").onclick = () => { (D.bf ||= []).push({ s: "", e: "", ok: true, say: "" }); keep(); renderEd(); };
  $("#gm_addK").onclick = () => { (D.kata ||= []).push({ w: "", h: "", e: "" }); keep(); renderEd(); };
  $("#gm_addU").onclick = () => { (D.seq ||= []).push({ t: "", o: [0, 1, 2, 3].map(() => ({ t: "", e: "" })), say: "" }); keep(); renderEd(); };
  $("#gm_addS").onclick = () => { (D.sort ||= []).push({ t: "", g: ["A", "B"], items: [0, 1, 0, 1].map((g) => ({ t: "", e: "", g })) }); keep(); renderEd(); };
  // picture chooser
  const dlg = $("#gm_dlg"); let cur = null;
  const done = () => { keep(); renderEd(); };
  initCollage(done);
  v.addEventListener("click", (e) => {
    const p = e.target.closest("[data-pic]"), x = e.target.closest("[data-x]");
    if (p) { cur = at(p.dataset.pic); $("#gm_emo").value = cur.e || ""; $("#gm_noimg").hidden = !cur.i; setMsg("#gm_dmsg", ""); dlg.showModal(); }
    if (x) { const [k, i] = x.dataset.x.split("."); const j = x.dataset.x.split(".")[2];
      if (k === "u" || k === "s") { const L = k === "u" ? D.seq : D.sort, c = k === "u" ? L[i].o : L[i].items; c.splice(+j, 1); if (!c.length) L.splice(+i, 1); }
      else ({ p: D.pairs, q: D.qs, b: D.bf, k: D.kata })[k].splice(+i, 1);
      done(); }
    const ad = e.target.closest("[data-add]");
    if (ad) { const [k, i] = ad.dataset.add.split("."); k === "u" ? D.seq[i].o.push({ t: "", e: "" }) : D.sort[i].items.push({ t: "", e: "", g: 0 }); done(); }
  });
  $("#gm_file").onchange = async (e) => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; try { cur.i = await shrink(f); dlg.close(); done(); } catch { setMsg("#gm_dmsg", "Fail ini bukan gambar yang boleh dibaca.", "err"); } };
  $("#gm_noimg").onclick = () => { delete cur.i; dlg.close(); done(); };
  $("#gm_emoOk").onclick = () => { const v2 = $("#gm_emo").value.trim(), g = emo(v2); if (v2 && !g) return setMsg("#gm_dmsg", "Taip atau tampal satu emoji", "err"); if (g !== (cur.e || "")) { cur.e = g; cur.m = 1; delete cur.i; } dlg.close(); done(); };
  $("#gm_list").onclick = async (e) => {
    const b = e.target.closest("[data-act]"); if (!b) return;
    const id = b.closest("[data-id]").dataset.id; let g = null;
    if (b.dataset.act !== "padam") {
      setMsg("#gm_msgL", "Memuatkan game…"); g = await gameGet(id);
      if (!g) { setMsg("#gm_msgL", "Game ini tidak dapat dimuatkan. Semak sambungan internet dan cuba lagi.", "err"); return renderSaved(); }
      setMsg("#gm_msgL", "");
    }
    if (b.dataset.act === "main") { const n = classNames(); play(toPlayer(g, n.length ? { names: n } : {})); }
    else if (b.dataset.act === "buka") { D = { ...g, gid: id }; if (g.modes) save({ modes: g.modes }); if (g.theme) save({ theme: g.theme }); keep(); dirty = false; renderModes(); renderMasa(); renderEd(); $("#gm_step4").scrollIntoView({ behavior: "smooth", block: "start" }); }
    else if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Padam?"; setTimeout(() => { delete b.dataset.sure; b.textContent = "Padam"; }, 3000); }
    else { await gameDrop(id); if (D?.gid === id) delete D.gid; renderSaved(); }
  };
}
