// Video Animasi: (1) prompt for an ElevenLabs-ready narration script, (2) paste the script back,
// (3) choose an animation style and build a prompt so Claude makes an animated HTML video synced to the MP3.
import DSKP from "./dskp.json";
import { addDict } from "./i18n.js";
import { videos, dates, newId } from "./saved-store.js";

const KEY = "rph_video";
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const titleCase = (s) => s.toLowerCase().replace(/(^|[\s(\-/])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());

// ---------- animation styles (from the user's list; Claymation, 3D and Toy Bricks dropped: a web page can't render them well) ----------
// Each preview is the same scene (a teacher in a hijab, a plant and a board) drawn in that style, so the styles are easy to compare.
// SVG ids are prefixed per style because all previews share one document.
const girl = (o) => {
  const k = o.k || "#2b2b2b", w = o.sw ?? 2, st = w ? ` stroke="${k}" stroke-width="${w}" stroke-linejoin="round"` : "";
  const eyes = o.eyes === "anime"
    ? `<ellipse cx="-5" cy="1" rx="3" ry="4.2" fill="${o.iris || "#5b3a8c"}"/><ellipse cx="5" cy="1" rx="3" ry="4.2" fill="${o.iris || "#5b3a8c"}"/><circle cx="-4" cy="-0.6" r="1.3" fill="#fff"/><circle cx="6" cy="-0.6" r="1.3" fill="#fff"/><path d="M-9 -4l4-1.4M9 -4l-4-1.4" stroke="${k}" stroke-width="1.2"/>`
    : o.eyes === "line" ? `<path d="M-7 1q2-2 4 0M3 1q2-2 4 0" stroke="${k}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`
    : `<circle cx="-4.5" cy="1" r="${o.er || 1.8}" fill="${k}"/><circle cx="4.5" cy="1" r="${o.er || 1.8}" fill="${k}"/>`;
  return `<g transform="translate(${o.x} ${o.y}) scale(${o.s || 1})">
<path d="M-26 62Q-25 31 0 29Q25 31 26 62Z" fill="${o.shirt}"${st}/>
<path d="M-17 3Q-19-22 0-22Q19-22 17 3Q21 24 0 32Q-21 24-17 3Z" fill="${o.hijab}"${st}/>
<ellipse cx="0" cy="1" rx="11" ry="13" fill="${o.skin}"${st}/>
<path d="M-12-5Q0-17 12-5Q12-15 0-16Q-12-15-12-5Z" fill="${o.hijab}"${st}/>
${eyes}${o.blush ? `<ellipse cx="-7" cy="6" rx="2.6" ry="1.4" fill="#f59ab0" opacity=".7"/><ellipse cx="7" cy="6" rx="2.6" ry="1.4" fill="#f59ab0" opacity=".7"/>` : ""}
<path d="M-4 7.5Q0 ${o.smile ? 12 : 10} 4 7.5" stroke="${k}" stroke-width="1.5" fill="${o.smile ? "#fff" : "none"}" stroke-linecap="round"/>
${o.extra || ""}</g>`;
};
const svg = (body) => `<svg viewBox="0 0 160 100" xmlns="http://www.w3.org/2000/svg" role="img">${body}</svg>`;
const pix = (rows, pal, x0, y0, s) => rows.map((r, y) => [...r].map((c, x) => pal[c] ? `<rect x="${x0 + x * s}" y="${y0 + y * s}" width="${s}" height="${s}" fill="${pal[c]}"/>` : "").join("")).join("");
const PIX_GIRL = ["....HHHHHH....", "..HHHHHHHHHH..", ".HHHHHHHHHHHH.", ".HHSSSSSSSSHH.", ".HHSESSSSESHH.", ".HHSSSSSSSSHH.", ".HHSSSMMSSSHH.", ".HHHSSSSSSHHH.", "..HHHHHHHHHH..", ".BBBBBBBBBBBB.", "BBBBBBBBBBBBBB", "BBSBBBBBBBBSBB", "BBSBBBBBBBBSBB"];
const PIX_PLANT = ["..LL..", ".LLLL.", "LL.LLL", ".LLL..", "..T...", "PPPPPP", ".PPPP."];

export const STYLES = [
  { id: "anime", py: "Pillow: cel-shading dua tona (warna asas + bayang tajam), garis luar nipis, mata besar dengan pantulan cahaya, langit gradien (lukis baris demi baris), awan, garis laju dan kilauan bintang untuk penekanan.", n: "Anime", e: "🌸",
    d: "Gaya anime Jepun: mata besar bersinar, cel-shading, langit gradien, garis laju dan kilauan.",
    de: "Japanese anime look: big shiny eyes, cel shading, gradient skies, speed lines and sparkles.",
    tech: "SVG/CSS gaya anime: cel-shading dua tona (warna asas + bayang tajam tanpa gradien pada kulit/baju), garis luar nipis, mata besar dengan pantulan cahaya, latar langit gradien dengan awan, garis laju (speed lines) dan kilauan bintang untuk penekanan. Peralihan babak: sapuan cahaya atau zoom laju.",
    th: svg(`<defs><linearGradient id="an-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5aa9ff"/><stop offset="1" stop-color="#ffd6e8"/></linearGradient></defs><rect width="160" height="100" fill="url(#an-sky)"/><g fill="#fff" opacity=".9"><ellipse cx="120" cy="22" rx="22" ry="8"/><ellipse cx="134" cy="17" rx="12" ry="7"/></g><g stroke="#fff" stroke-width="1.2" opacity=".7"><path d="M0 40h34M0 52h22M0 64h30"/></g><path d="M0 84h160v16H0z" fill="#7fc98f"/>${girl({ x: 62, y: 44, s: 1.25, skin: "#ffe3d3", hijab: "#ff8fb8", shirt: "#8fd3c9", k: "#3a2340", sw: 1.2, eyes: "anime", blush: 1, extra: `<path d="M-17 3Q-15 20 0 26" stroke="#d86b95" stroke-width="3" fill="none" opacity=".6"/>` })}<g fill="#fff"><path d="M118 52l2.5 6 6 2.5-6 2.5-2.5 6-2.5-6-6-2.5 6-2.5z"/><path d="M136 70l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6z"/></g>`) },
  { id: "pixel", py: "Lukis setiap bingkai pada imej kecil (320×180, 180×320 atau 240×240) dengan Pillow, kemudian besarkan dengan Image.NEAREST supaya piksel tajam. Palet terhad 16 warna, sprite daripada tatasusunan piksel, animasi 2–4 bingkai, fon piksel (lukis sendiri).", n: "Pixel Art", e: "👾",
    d: "Gaya permainan video 8-bit: piksel besar, warna terhad, gerak berlangkah.",
    de: "8-bit video game look: chunky pixels, limited palette, stepped movement.",
    tech: "Lukis pada <canvas> beresolusi rendah (cth. 320×180, atau 180×320 untuk menegak) dan besarkan dengan CSS image-rendering: pixelated (jika video MP4: lukis pada kanvas kecil luar skrin, kemudian drawImage ke kanvas besar dengan imageSmoothingEnabled = false). Palet terhad 16 warna, sprite watak dibina daripada tatasusunan piksel, animasi 2–4 bingkai, teks guna fon piksel (lukis sendiri atau monospace tebal). Peralihan babak: kesan 'tirai piksel'.",
    th: svg(`<rect width="160" height="100" fill="#3b5dc9"/>${pix(["....W.......W.....W....", "..W.....W.......W....W."], { W: "#a7f0ff" }, 6, 6, 6)}<rect y="80" width="160" height="20" fill="#38b764"/><rect y="80" width="160" height="5" fill="#a7f070"/>${pix(PIX_GIRL, { H: "#ff77a8", S: "#ffcd75", E: "#1a1c2c", M: "#b13e53", B: "#41a6f6" }, 44, 28, 4)}${pix(PIX_PLANT, { L: "#a7f070", T: "#257179", P: "#b13e53" }, 108, 52, 4)}<rect x="96" y="12" width="52" height="22" fill="#1a1c2c"/><rect x="99" y="15" width="46" height="16" fill="#333c57"/><text x="122" y="29" font-family="Courier New,monospace" font-weight="900" font-size="13" fill="#f4f4f4" text-anchor="middle">ABC</text>`) },
  { id: "flat", py: "Pillow: bentuk geometri rata tanpa garis luar dan tanpa tekstur, palet 4–5 warna harmoni, ikon dan infografik ringkas, gerakan licin dengan fungsi easing, elemen masuk satu demi satu.", n: "Flat Vector", e: "🔷",
    d: "Grafik rata moden (motion graphics): bentuk geometri bersih, ikon, tiada garis luar.",
    de: "Modern flat motion graphics: clean geometric shapes, icons, no outlines.",
    tech: "SVG rata (flat design): bentuk geometri bersih tanpa garis luar dan tanpa tekstur, palet 4–5 warna harmoni, ikon ringkas, infografik (anak panah, carta, label). Animasi licin dengan easing (cubic-bezier), elemen masuk satu demi satu (stagger), skala dan gelongsor.",
    th: svg(`<rect width="160" height="100" fill="#eaf4f4"/><circle cx="130" cy="20" r="34" fill="#cde8e5"/><rect x="92" y="18" width="56" height="44" rx="6" fill="#264653"/><rect x="100" y="44" width="8" height="12" fill="#e9c46a"/><rect x="112" y="36" width="8" height="20" fill="#f4a261"/><rect x="124" y="28" width="8" height="28" fill="#2a9d8f"/><rect x="136" y="40" width="6" height="16" fill="#e76f51"/>${girl({ x: 52, y: 40, s: 1.2, skin: "#f2c7a5", hijab: "#e76f51", shirt: "#2a9d8f", k: "#264653", sw: 0, er: 1.6 })}<rect x="0" y="88" width="160" height="12" fill="#264653"/><circle cx="20" cy="76" r="9" fill="#e9c46a"/><path d="M20 70v12M14 76h12" stroke="#fff" stroke-width="2.4"/>`) },
  { id: "comic", py: "Pillow: garis luar hitam tebal, corak titik halftone pada latar, panel bersempadan, belon kata untuk teks skrin, kesan bunyi (cth. WAH!) dalam bintang letupan, sedikit goncang ketika panel masuk.", n: "Comic Book", e: "💥",
    d: "Gaya buku komik: garis hitam tebal, titik halftone, panel, belon kata dan 'POW!'.",
    de: "Comic book look: thick black lines, halftone dots, panels, speech bubbles and 'POW!'.",
    tech: "SVG gaya komik: garis luar hitam tebal, corak titik halftone (SVG pattern) pada latar, babak dalam panel bersempadan, belon kata untuk teks skrin, kesan bunyi bergaya (cth. 'WAH!', 'TAHUKAH?') dengan bintang letupan. Peralihan: panel baharu 'dihempas' masuk dengan sedikit goncang.",
    th: svg(`<defs><pattern id="cm-ht" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="3.5" cy="3.5" r="1.7" fill="#f6b8b8"/></pattern><pattern id="cm-ht2" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="3.5" cy="3.5" r="1.6" fill="#9fd3f5"/></pattern></defs><rect width="160" height="100" fill="#111"/><rect x="4" y="4" width="92" height="92" fill="url(#cm-ht)"/><rect x="4" y="4" width="92" height="92" fill="none" stroke="#111" stroke-width="4"/><rect x="100" y="4" width="56" height="92" fill="#fff3a6"/><rect x="100" y="4" width="56" height="92" fill="url(#cm-ht2)" opacity=".5"/>${girl({ x: 50, y: 48, s: 1.25, skin: "#ffd9b8", hijab: "#2f6fd8", shirt: "#ffd23f", k: "#111", sw: 3, smile: 1 })}<path d="M10 10h56v20H30l-8 8 2-8H10z" fill="#fff" stroke="#111" stroke-width="2.5"/><text x="38" y="24" font-family="Impact,Arial Black,sans-serif" font-size="9" text-anchor="middle">TAHUKAH?</text><path d="M128 30l6 12 13-3-8 11 8 10-13-2-4 13-5-12-13 3 8-11-8-10 13 2z" fill="#ef233c" stroke="#111" stroke-width="2.5"/><text x="128" y="55" font-family="Impact,Arial Black,sans-serif" font-size="9" fill="#fff" stroke="#111" stroke-width=".6" text-anchor="middle">WAH!</text>`) },
  { id: "cartoon", py: "Pillow: kartun 2D dengan garis luar tebal, warna terang tepu, watak ekspresif (mata dan mulut berubah ikut emosi), gerak melantun dan squash-and-stretch, latar awan/bukit ringkas.", n: "Cartoon", e: "🎨",
    d: "Kartun 2D ceria: garis luar tebal, warna terang, watak melantun dan ekspresif.",
    de: "Cheerful 2D cartoon: bold outlines, bright colours, bouncy expressive characters.",
    tech: "SVG kartun 2D: garis luar tebal, warna terang tepu, watak ekspresif (mata, mulut berubah ikut emosi), gerak melantun (bounce), squash-and-stretch, prop yang muncul dengan 'pop'. Latar ringkas berwarna dengan bentuk awan/bukit.",
    th: svg(`<rect width="160" height="100" fill="#7fd1f7"/><circle cx="136" cy="18" r="11" fill="#ffd23f" stroke="#222" stroke-width="2.5"/><g stroke="#222" stroke-width="2.5" fill="#fff"><path d="M20 22q4-10 14-6q8-6 14 2q8 0 6 8H20q-6-2 0-4z"/></g><path d="M0 80q40-18 80 0t80 0v20H0z" fill="#8bd17c" stroke="#222" stroke-width="2.5"/>${girl({ x: 66, y: 42, s: 1.25, skin: "#ffd6b5", hijab: "#ff6fa1", shirt: "#ffcf3f", k: "#222", sw: 2.6, er: 2.3, smile: 1, blush: 1 })}<g stroke="#222" stroke-width="2.5"><path d="M118 82V62" fill="none"/><circle cx="118" cy="56" r="9" fill="#ff8c42"/><circle cx="118" cy="56" r="4" fill="#ffd23f"/></g><path d="M100 36l4 4M104 30l6 2" stroke="#222" stroke-width="2.4" stroke-linecap="round"/>`) },
  { id: "lowpoly", py: "Pillow: dunia poligon rendah 2.5D: bukit, pokok dan watak daripada segi tiga berwarna rata, setiap muka sedikit lebih terang/gelap mengikut arah cahaya, palet retro, kabus gradien, kamera menggelongsor perlahan (parallax berlapis).", n: "Retro Low Poly", e: "🔺",
    d: "3D poligon rendah gaya konsol lama: permukaan bersegi, warna rata, rasa nostalgia.",
    de: "Low-poly 3D like old consoles: faceted surfaces, flat colours, nostalgic feel.",
    tech: "three.js (r128 dari https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js): geometri poligon rendah (bilangan segmen kecil), MeshLambertMaterial atau MeshStandardMaterial dengan flatShading: true, palet retro terhad, kabus (fog) berwarna, sedikit jitter piksel pada kamera untuk rasa konsol lama. Pokok, bukit dan objek bersegi; watak dibina daripada bentuk bersegi ringkas. Teks skrin sebagai lapisan HTML.",
    th: svg(`<defs><linearGradient id="lp-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9e6d"/><stop offset="1" stop-color="#ffd7a8"/></linearGradient></defs><rect width="160" height="100" fill="url(#lp-sky)"/><path d="M0 74L34 30l26 26 30-40 40 36 30-22v44H0z" fill="#6b5ca5"/><path d="M34 30l26 26-30 18zM90 16l40 36-28 22zM130 52l30-22v24z" fill="#4b3f80"/><path d="M0 100V78l50-10 60 8 50-8v32z" fill="#3fa37a"/><path d="M50 68l60 8-40 24zM110 76l50-8v32z" fill="#2e7f5f"/><g><path d="M124 80l12-34 12 34z" fill="#2d8f5f"/><path d="M136 46l12 34h-12z" fill="#1f6b47"/><path d="M134 80h4v8h-4z" fill="#6b3f2a"/></g><g><path d="M40 88l14-30 14 30z" fill="#4fa3c7"/><path d="M54 58l14 30H54z" fill="#3a7fa0"/><path d="M42 50l12-16 12 16-12 12z" fill="#ff7aa8"/><path d="M54 34l12 16-12 12z" fill="#d95b88"/><path d="M47 49l7-7 7 7-7 7z" fill="#f2c7a5"/><path d="M54 42l7 7-7 7z" fill="#d9a884"/></g>`) },
  { id: "story", py: "Pillow + numpy: kertas krim bertekstur (hingar halus), bentuk pastel lembut dengan tepi kabur (GaussianBlur) dan lapisan lut sinar seperti cat air, garis pensel halus, fon serif (DejaVuSerif). Gerak perlahan dan tenang, peralihan seperti selak halaman.", n: "Storybook", e: "📖",
    d: "Ilustrasi buku cerita: tekstur cat air, warna pastel lembut, teks bergaya buku.",
    de: "Storybook illustration: watercolour texture, soft pastels, book-style text.",
    tech: "SVG ilustrasi buku cerita: warna pastel lembut dengan tekstur cat air (penapis feTurbulence + feDisplacementMap + kelegapan berlapis, tepi bertompok), latar kertas krim bertekstur, garis luar pensel halus, teks skrin fon serif (Georgia). Animasi perlahan dan tenang: daun bergoyang, awan bergerak, peralihan babak seperti selak halaman.",
    th: svg(`<defs><filter id="sb-wc" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".06" numOctaves="3" seed="4"/><feDisplacementMap in="SourceGraphic" scale="6"/></filter><filter id="sb-paper"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2"/><feColorMatrix values="0 0 0 0 .55 0 0 0 0 .45 0 0 0 0 .3 0 0 0 .08 0"/></filter></defs><rect width="160" height="100" fill="#fbf3e2"/><rect width="160" height="100" filter="url(#sb-paper)"/><g filter="url(#sb-wc)" opacity=".85"><circle cx="128" cy="22" r="13" fill="#f9d77e"/><path d="M0 72q40-22 80-6t80-8v42H0z" fill="#b9dcae"/><path d="M110 74V50q10-16 20 0v24z" fill="#9cc79a"/><ellipse cx="120" cy="44" rx="16" ry="14" fill="#a8d5a2"/></g><g filter="url(#sb-wc)">${girl({ x: 58, y: 44, s: 1.2, skin: "#f6d5bf", hijab: "#e9a6b8", shirt: "#a9c6e8", k: "#7a6458", sw: 1, eyes: "line", blush: 1 })}</g><g opacity=".9"><path d="M38 84q10-6 20 0q10-6 20 0v4q-10-5-20 0q-10-5-20 0z" fill="#fff" stroke="#7a6458" stroke-width="1"/></g><text x="80" y="96" font-family="Georgia,serif" font-style="italic" font-size="7" fill="#7a6458" text-anchor="middle">Pada suatu hari…</text>`) },
];

const RATIOS = [["16:9", "16:9 Melintang (YouTube, kelas)"], ["9:16", "9:16 Menegak (TikTok, Reels, Shorts)"], ["1:1", "1:1 Segi empat"]];

const DICT = {
  "Video Animasi": "Animated Video", "🎬 Video Animasi": "🎬 Animated Video",
  "Bina video animasi PdP dalam 3 langkah: skrip suara (ElevenLabs), kemudian animasi oleh Claude yang ikut masa audio.": "Make a lesson animation in 3 steps: a voice script (ElevenLabs), then an animation by Claude that follows the audio timing.",
  "Skrip suara": "Voice script", "Tampal skrip": "Paste the script", "Gaya & prompt video": "Style & video prompt",
  "Pilih dari DSKP (pilihan)": "Pick from the DSKP (optional)", "Masukkan ke borang": "Fill the form",
  "Mata Pelajaran": "Subject", "Tahun / Tingkatan": "Year / Form", "Topik": "Topic", "Standard Kandungan": "Content standard",
  "SK / SP (pilihan)": "Content / learning standards (optional)", "Objektif / mesej utama (pilihan)": "Objective / key message (optional)",
  "Bahasa narasi": "Narration language", "Tempoh video": "Video length", "Tujuan video": "Purpose of the video",
  "Gaya suara narator": "Narrator voice style", "Model ElevenLabs": "ElevenLabs model", "Maklumat tambahan (pilihan)": "Extra details (optional)",
  "Salin prompt skrip": "Copy script prompt", "Tampal skrip daripada Claude di sini": "Paste Claude's script here",
  "Semak babak": "Check scenes", "Salin teks untuk ElevenLabs": "Copy text for ElevenLabs",
  "Tempoh audio sebenar (pilihan)": "Actual audio length (optional)", "Gaya animasi": "Animation style",
  "Nisbah skrin": "Aspect ratio", "Watak utama (pilihan)": "Main character (optional)", "Sari kata di skrin": "On-screen subtitles",
  "Salin prompt video": "Copy video prompt", "versi ringkas": "simplified", "Mula semula": "Start over",
  "💾 Simpan": "💾 Save", "Video saya": "My videos", "▶ Tonton": "▶ Watch", "Buka": "Open", "Padam": "Delete", "Padam?": "Delete?", "Belum ada video disimpan.": "No videos saved yet.",
  "Pautan video siap (pilihan)": "Link to the finished video (optional)", "Tampal pautan Artifact Claude atau Google Drive supaya video boleh ditonton dari senarai Video saya di semua peranti.": "Paste the Claude Artifact or Google Drive link, so the video can be watched from My videos on any device.",
  "Setiap projek video disenaraikan di sini, di laptop dan telefon yang log masuk akaun yang sama: maklumat, skrip, gaya dan gambar. Fail MP4 tidak disimpan di sini; simpan di Google Drive dan tampal pautannya.": "Every video project is listed here, on any laptop or phone signed in to the same account: details, script, style and pictures. The MP4 file is not kept here; put it in Google Drive and paste its link.",
  "Video disimpan dalam Video saya.": "Video saved in My videos.", "Video disimpan dalam peranti ini sahaja kerana ruang simpanan akaun penuh. Padam beberapa gambar, fail atau game lama dahulu.": "Video saved on this device only because your account storage is full. Delete some old photos, files or games first.",
  "Memuatkan video…": "Loading video…", "Video ini tidak dapat dimuatkan. Semak sambungan internet dan cuba lagi.": "This video could not be loaded. Check your internet connection and try again.",
  "Pautan mesti bermula dengan https://": "The link must start with https://", "Isi Topik dahulu sebelum menyimpan.": "Fill in the Topic before saving.",
};
addDict(DICT);

const S = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; } };
const save = (o) => localStorage.setItem(KEY, JSON.stringify({ ...S(), ...o }));
const FIELDS = ["vd_mp", "vd_tahun", "vd_topik", "vd_sksp", "vd_obj", "vd_lang", "vd_len", "vd_lenC", "vd_buku", "vd_purpose", "vd_voice", "vd_extra", "vd_script", "vd_dur", "vd_ratio", "vd_char", "vd_sub", "vd_url"];

// Video length: preset seconds or typed ("50", "50 saat", "1:20", "2 minit", "1.5 min").
export function parseLen(t) {
  const v = String(t || "").trim().toLowerCase().replace(",", ".");
  let m = v.match(/^(\d+):(\d{1,2})$/); if (m) return +m[1] * 60 + +m[2];
  m = v.match(/^([\d.]+)\s*(m|min|minit|minute|minutes|mnt)\b/); if (m) return Math.round(+m[1] * 60);
  m = v.match(/^([\d.]+)\s*(s|saat|sec|secs|second|seconds)?$/); if (m) return Math.round(+m[1]);
  return 0;
}
const lenSecs = (f) => (f.vd_len === "custom" ? parseLen(f.vd_lenC) : Number(f.vd_len));

// Reference pictures (optional): shrunk JPEG data URLs in localStorage, only used to write instructions;
// the teacher attaches the same pictures in Claude.
const REFKEY = "rph_video_refs";
const ROLES = [["watak", "Watak"], ["gaya", "Gaya & warna"], ["latar", "Latar / tempat"], ["objek", "Objek / prop"]];
const refs = () => { try { return JSON.parse(localStorage.getItem(REFKEY) || "[]"); } catch { return []; } };
const saveRefs = (a) => { try { localStorage.setItem(REFKEY, JSON.stringify(a)); save({ chg: 1 }); return true; } catch { return false; } };
function shrink(file, max = 640) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); res(c.toDataURL("image/jpeg", 0.8)); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("bad image")); };
    img.src = url;
  });
}
function refPrompt() {
  const a = refs(); if (!a.length) return "";
  const what = { watak: "tiru rupa watak (bentuk badan, wajah, pakaian, tudung/rambut, warna) dan kekalkan rupa ini dalam semua babak", gaya: "tiru gaya lukisan, palet warna, ketebalan garis dan tekstur", latar: "jadikan latar/tempat dalam video seperti gambar ini", objek: "lukis objek/prop ini dengan bentuk dan warna yang sama" };
  return `\nGAMBAR RUJUKAN (saya lampirkan ${a.length} gambar bersama prompt ini, ikut urutan)
${a.map((r, i) => `- Gambar ${i + 1} (${(ROLES.find((x) => x[0] === r.role) || ROLES[0])[1]}${r.name ? `: ${r.name}` : ""}): ${what[r.role] || what.watak}.${r.note ? ` Catatan: ${r.note}` : ""}`).join("\n")}
- Lukis semula dengan kod (SVG/CSS/canvas) dalam gaya yang dipilih; jangan benamkan gambar itu sendiri ke dalam HTML. Jika gambar tidak dilampirkan, abaikan bahagian ini.
`;
}
function renderRefs() {
  const box = $("#vd_refs"); if (!box) return;
  box.innerHTML = refs().map((r, i) => `<div class="vd-rf" data-i="${i}"><img src="${r.src}" alt=""><b>Gambar ${i + 1}</b>
    <select data-k="role">${ROLES.map(([v, l]) => `<option value="${v}"${v === r.role ? " selected" : ""}>${l}</option>`).join("")}</select>
    <input data-k="note" placeholder="Catatan (pilihan)" value="${esc(r.note || "")}"><button type="button" class="pink" data-del>Buang</button></div>`).join("");
  const sum = $(".vd-ref summary b"); if (sum) sum.textContent = refs().length ? `🖼 Gambar rujukan (${refs().length})` : "🖼 Gambar rujukan (pilihan)";
}
function initRefs() {
  const inp = $("#vd_refIn"); if (!inp) return;
  inp.onchange = async () => {
    const a = refs();
    for (const f of [...inp.files]) {
      if (a.length >= 3) { setMsg("#vd_msg3", "Maksimum 3 gambar rujukan.", "err"); break; }
      try { a.push({ src: await shrink(f), name: f.name.replace(/\.[^.]+$/, "").slice(0, 40), role: a.length ? "gaya" : "watak", note: "" }); } catch { setMsg("#vd_msg3", "Fail ini bukan gambar yang boleh dibaca.", "err"); }
    }
    if (!saveRefs(a)) setMsg("#vd_msg3", "Ruang storan penuh. Buang satu gambar dahulu.", "err");
    inp.value = ""; renderRefs();
  };
  $("#vd_refs").addEventListener("change", (e) => { const c = e.target.closest(".vd-rf"); if (!c) return; const a = refs(); a[+c.dataset.i][e.target.dataset.k] = e.target.value; saveRefs(a); });
  $("#vd_refs").addEventListener("input", (e) => { if (e.target.dataset.k !== "note") return; const c = e.target.closest(".vd-rf"); const a = refs(); a[+c.dataset.i].note = e.target.value; saveRefs(a); });
  $("#vd_refs").addEventListener("click", (e) => { if (!e.target.closest("[data-del]")) return; const a = refs(); a.splice(+e.target.closest(".vd-rf").dataset.i, 1); saveRefs(a); renderRefs(); });
  renderRefs();
}

// Textbook pages (optional): pictures the teacher also attaches to the script prompt in Claude.
const BKEY = "rph_video_buku";
const bpages = () => { try { return JSON.parse(localStorage.getItem(BKEY) || "[]"); } catch { return []; } };
function renderBuku() {
  const box = $("#vd_bukuImgs"); if (!box) return;
  const a = bpages();
  box.innerHTML = a.map((r, i) => `<div class="vd-rf" data-i="${i}"><img src="${r.src}" alt=""><b>Halaman ${i + 1}</b><button type="button" class="pink" data-del>Buang</button></div>`).join("");
  const sum = $("#vd_bukuBox summary b"); if (sum) sum.textContent = a.length ? `📖 Buku teks (${a.length} halaman)` : "📖 Buku teks (pilihan)";
}
function initBuku() {
  const inp = $("#vd_bukuIn"); if (!inp) return;
  inp.onchange = async () => {
    const a = bpages();
    for (const f of [...inp.files]) {
      if (a.length >= 4) { setMsg("#vd_msg1", "Maksimum 4 halaman buku teks.", "err"); break; }
      try { a.push({ src: await shrink(f, 1200) }); } catch { setMsg("#vd_msg1", "Fail ini bukan gambar yang boleh dibaca.", "err"); }
    }
    try { localStorage.setItem(BKEY, JSON.stringify(a)); } catch { setMsg("#vd_msg1", "Ruang storan penuh. Buang satu gambar dahulu.", "err"); }
    inp.value = ""; renderBuku();
  };
  $("#vd_bukuImgs").addEventListener("click", (e) => { if (!e.target.closest("[data-del]")) return; const a = bpages(); a.splice(+e.target.closest(".vd-rf").dataset.i, 1); localStorage.setItem(BKEY, JSON.stringify(a)); save({ chg: 1 }); renderBuku(); });
  renderBuku();
}
function bukuPrompt(f) {
  const n = bpages().length;
  if (!n && !f.vd_buku) return "";
  return `
BUKU TEKS (ikut kandungan ini)
${f.vd_buku ? `- Rujukan: ${f.vd_buku}\n` : ""}${n ? `- Saya lampirkan ${n} gambar halaman buku teks bersama prompt ini. Baca gambar itu dan ikut isi, fakta, istilah, contoh dan rajah di dalamnya. Gunakan istilah yang sama seperti buku teks.\n` : ""}- Jangan tambah fakta yang bercanggah dengan buku teks. Jika ada maklumat yang tidak jelas dalam gambar, jangan teka; gunakan isi yang jelas sahaja.
- Dalam VISUAL setiap babak, cadangkan visual yang menyerupai rajah/contoh buku teks (dilukis semula, bukan disalin), dan sebut "(buku teks m/s …)" jika babak itu berdasarkan halaman tertentu.
`;
}

// ---------- step 1: script prompt ----------
function scriptPrompt(f) {
  const en = f.vd_lang === "en";
  const v3 = false; // one model only (user decision): Eleven Multilingual v2
  const secs = lenSecs(f) || 90;
  const words = Math.round(secs * (en ? 2.4 : 2.2));
  const scenes = Math.max(2, Math.min(30, Math.round(secs / (secs <= 40 ? 8 : 12))));
  const tagRule = v3
    ? `- Model ElevenLabs: Eleven v3 atau lebih baharu. Gunakan "audio tags" dalam kurungan siku (dalam Bahasa Inggeris) untuk emosi dan jeda, contohnya [cheerfully], [curious], [excited], [whispers], [short pause], [pause]. Jangan guna tag SSML <break>. Gunakan elipsis (...) untuk jeda semula jadi. Jangan berlebihan: 1–2 tag setiap babak.`
    : `- Model ElevenLabs: Eleven Multilingual v2. Gunakan tag jeda <break time="0.6s" /> (maksimum 3s) di antara idea dan selepas soalan kepada murid. Jangan guna tag lain selain <break>.`;
  return `Anda penulis skrip video pendidikan dan guru berpengalaman di Malaysia. Tulis skrip narasi untuk video animasi PdP yang akan disuarakan dengan ElevenLabs (text-to-speech).

MAKLUMAT PdP
- Mata pelajaran: ${f.vd_mp || "-"}
- Tahun / Tingkatan: ${f.vd_tahun || "-"}
- Topik: ${f.vd_topik || "-"}
${f.vd_sksp ? `- Standard Kandungan / Standard Pembelajaran (ikut tepat, jangan reka isi di luar SP ini):\n${f.vd_sksp.split("\n").map((l) => "  " + l).join("\n")}\n` : ""}${f.vd_obj ? `- Objektif / mesej utama: ${f.vd_obj}\n` : ""}- Tujuan video: ${f.vd_purpose || "Penerangan konsep"}
- Bahasa narasi: ${en ? "English (British/Malaysian English, simple words suited to the pupils' level)" : "Bahasa Melayu baku, mesra murid, sesuai dengan tahap umur murid"}
- Tempoh sasaran: kira-kira ${secs >= 60 ? `${fmt(secs)} minit (${secs} saat)` : `${secs} saat`} (lebih kurang ${words} patah perkataan narasi), ${scenes} babak
- Gaya suara narator: ${f.vd_voice || "Guru yang mesra dan bersemangat"}
${f.vd_extra ? `- Maklumat tambahan: ${f.vd_extra}\n` : ""}${bukuPrompt(f)}
PERATURAN NARASI (supaya ElevenLabs menyebut dengan betul)
- Ayat pendek (maksimum 15–18 patah perkataan), satu idea setiap ayat.
- Tulis nombor, simbol, unit dan singkatan dalam perkataan seperti yang patut disebut (cth. "dua puluh lima peratus", "sentimeter padu", "K-P-M"), kecuali dalam TEKS SKRIN.
- Elakkan perkataan yang mudah tersalah sebut; jika perlu, tulis ejaan sebutan dalam kurungan selepas perkataan itu hanya dalam bahagian SKRIP VIDEO, dan gunakan ejaan sebutan itu dalam TEKS UNTUK ELEVENLABS.
${tagRule}
- Mulakan dengan cangkuk yang menarik (soalan atau situasi harian murid), akhiri dengan rumusan dan satu soalan refleksi.
- Isi mesti tepat dari segi fakta dan sesuai dengan DSKP. Jangan reka fakta.

FORMAT JAWAPAN (ikut tepat, tanpa penerangan lain, jangan guna Canvas/Artifact)

=== SKRIP VIDEO ===
Tajuk: <tajuk video>

[BABAK 1] <tajuk babak> | <anggaran mula>–<anggaran tamat> (cth. 0:00–0:12)
VISUAL: <apa yang dipaparkan dan bergerak di skrin, cukup terperinci untuk animator>
TEKS SKRIN: <teks pendek di skrin, maksimum 8 patah perkataan, atau "-">
NARASI: <narasi babak ini, sama tepat dengan teks ElevenLabs termasuk tag>

[BABAK 2] ...
(teruskan hingga babak terakhir)

=== TEKS UNTUK ELEVENLABS ===
<semua NARASI babak 1 hingga akhir disambung mengikut urutan, satu perenggan setiap babak, tanpa label BABAK/VISUAL, sedia untuk ditampal terus ke ElevenLabs>`;
}

// ---------- step 2: parse script ----------
const clean = (t) => String(t || "").replace(/<break[^>]*>/gi, " ").replace(/\[[^\]]{1,30}\]/g, " ").replace(/\s+/g, " ").trim();
const pauseSecs = (t) => [...String(t || "").matchAll(/<break\s+time="([\d.]+)\s*(m?s)"/gi)].reduce((a, m) => a + (m[2].toLowerCase() === "ms" ? m[1] / 1000 : +m[1]), 0)
  + (String(t || "").match(/\[(short )?pause\]/gi) || []).length * 0.6 + (String(t || "").match(/\.\.\./g) || []).length * 0.3;
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
const parseTime = (v) => { const m = String(v || "").trim().match(/^(\d+)(?::(\d{1,2}))?$/); return m ? (m[2] != null ? +m[1] * 60 + +m[2] : +m[1]) : 0; };

export function parseScript(raw, en) {
  const txt = String(raw || "").replace(/\r/g, "").replace(/\*\*/g, "");
  const elIdx = txt.search(/===\s*(TEKS UNTUK ELEVENLABS|TEXT FOR ELEVENLABS)/i);
  const body = elIdx >= 0 ? txt.slice(0, elIdx) : txt;
  const el = elIdx >= 0 ? txt.slice(elIdx).replace(/^.*\n/, "").trim() : "";
  const title = (body.match(/^\s*(?:Tajuk|Title)\s*:\s*(.+)$/im) || [])[1]?.trim() || "";
  const parts = body.split(/^\s*#*\s*\[?\s*(?:BABAK|SCENE)\s*(\d+)\s*\]?\s*[:.\-–]?/im);
  const scenes = [];
  const grab = (block, re) => { const m = block.match(re); return m ? m[1].trim() : ""; };
  const LBL = "(?:VISUAL|TEKS SKRIN|ON-SCREEN TEXT|TEKS DI SKRIN|NARASI|NARRATION|NARATOR)";
  if (parts.length > 2) {
    for (let i = 1; i < parts.length; i += 2) {
      const block = parts[i + 1] || "";
      const head = block.split("\n")[0].trim();
      const name = head.split("|")[0].replace(/^[\s:–-]+/, "").trim();
      const re = (l) => new RegExp(`^\\s*(?:${l})\\s*:\\s*([\\s\\S]*?)(?=^\\s*${LBL}\\s*:|$(?![\\s\\S]))`, "im");
      scenes.push({ no: +parts[i], name, visual: grab(block, re("VISUAL")), text: grab(block, re("TEKS SKRIN|ON-SCREEN TEXT|TEKS DI SKRIN")).replace(/^["“]|["”]$/g, ""),
        narr: grab(block, re("NARASI|NARRATION|NARATOR")) });
    }
  } else {
    // no scene labels: one scene per paragraph of narration
    (el || body).split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).forEach((p, i) => scenes.push({ no: i + 1, name: "", visual: "", text: "", narr: p }));
  }
  const rate = en ? 2.5 : 2.3; // words per second, typical ElevenLabs narration
  let t = 0;
  for (const s of scenes) {
    const w = clean(s.narr).split(" ").filter(Boolean).length;
    s.dur = Math.max(2, w / rate + pauseSecs(s.narr) + 0.4);
    s.start = t; t += s.dur;
  }
  const elText = el || scenes.map((s) => s.narr).join("\n\n");
  return { title, scenes, total: t, elText };
}

// ---------- step 3: video prompt ----------
function videoPrompt(f, p) {
  const st = STYLES.find((s) => s.id === f.vd_style) || STYLES[4];
  const en = f.vd_lang === "en";
  const actual = parseTime(f.vd_dur);
  const k = actual && p.total ? actual / p.total : 1;
  const ratio = f.vd_ratio || "16:9";
  const [W, H] = ratio === "9:16" ? [1080, 1920] : ratio === "1:1" ? [1080, 1080] : [1920, 1080];
  const rec = true;
  const scenes = p.scenes.map((s) => {
    const a = s.start * k, b = (s.start + s.dur) * k;
    return `BABAK ${s.no}${s.name ? ` – ${s.name}` : ""} | ${a.toFixed(1)}s – ${b.toFixed(1)}s
  Visual: ${s.visual || "(cadangkan visual yang sesuai dengan narasi)"}
  Teks skrin: ${s.text || "-"}
  Narasi: ${clean(s.narr)}`;
  }).join("\n\n");
  return `HASIL: SATU Artifact HTML sahaja. Jangan jalankan kod (code execution) dan jangan hasilkan fail video MP4/WebM sendiri; fail MP4 akan saya muat turun melalui butang dalam Artifact.

Bina SATU fail HTML lengkap (HTML + CSS + JavaScript dalam satu fail, sebagai Artifact) yang memainkan video animasi PdP, disegerakkan dengan fail audio narasi MP3 daripada ElevenLabs.

MAKLUMAT VIDEO
- Tajuk: ${p.title || f.vd_topik || "-"}
- Mata pelajaran / tahap: ${f.vd_mp || "-"}, ${f.vd_tahun || "-"}
- Bahasa teks di skrin: ${en ? "English" : "Bahasa Melayu"}
- Jumlah tempoh: ${(p.total * k).toFixed(1)} saat${actual ? " (ikut tempoh sebenar audio)" : " (anggaran; skala semula ikut tempoh sebenar audio, lihat di bawah)"}
- Nisbah skrin: ${ratio} (pentas ${W}×${H} piksel, diskala supaya muat tetingkap tanpa herot, latar hitam di luar pentas)

GAYA ANIMASI: ${st.n}
${st.tech}
${st.simple ? `(Ini versi ringkas yang boleh dibina dalam pelayar web; tidak perlu sama seperti render 3D/foto sebenar, tetapi pastikan rupa ${st.n} jelas dan kemas.)\n` : ""}Kekalkan gaya, palet warna dan rupa watak yang SAMA dalam semua babak.
${refPrompt()}${f.vd_char ? `\nWATAK UTAMA (muncul dalam kebanyakan babak, rupa konsisten): ${f.vd_char}\n` : ""}
BABAK (masa dalam saat dari mula audio)
${scenes}

AUDIO DAN PENYEGERAKAN
- Sediakan butang "🎵 Pilih audio MP3" (input fail, terima .mp3/.wav/.m4a) dan sokong seret-dan-lepas fail ke pentas. Saya akan memilih fail MP3 ElevenLabs saya sendiri. Jangan cuba membaca atau memproses fail audio dengan alat kod; audio dimuatkan oleh saya dalam Artifact sahaja.
- Selepas audio dimuatkan, baca audio.duration dan SKALA semua masa babak secara berkadar (masa_baharu = masa × tempoh_audio / ${(p.total * k).toFixed(1)}), supaya babak terakhir tamat bersama audio.
- Semua animasi mesti dipacu oleh audio.currentTime (gelung requestAnimationFrame), bukan setTimeout, supaya kekal segerak semasa jeda, main semula atau anjak (seek).
- Tanpa audio, video masih boleh dimainkan dengan jam dalaman mengikut masa di atas.

KAWALAN
- Butang Main/Jeda, Mula semula, bar kemajuan boleh diklik untuk anjak, paparan masa, butang Skrin Penuh.
- Butang "🎥 Mod Rakam": sembunyikan semua kawalan dan kursor, kira detik 3-2-1 di skrin, kemudian mainkan dari mula; selepas tamat, kawalan muncul semula. Ini pilihan sandaran jika muat turun MP4 tidak berfungsi.
${f.vd_sub === "no" ? "- Tiada sari kata narasi di skrin (hanya TEKS SKRIN setiap babak)." : "- Sari kata: paparkan narasi babak semasa sebagai sari kata di bahagian bawah (2 baris maksimum, ayat demi ayat ikut masa anggaran dalam babak), mudah dibaca, boleh dihidupkan/dimatikan dengan butang CC."}
${rec ? `
FAIL VIDEO MP4 (WAJIB)
- Lukis SEMUA visual, teks skrin dan sari kata pada satu <canvas> ${W}×${H} (Canvas 2D; untuk gaya three.js guna kanvas WebGL renderer itu dan lukis teks pada kanvas 2D yang menggabungkan kedua-duanya). Jangan guna elemen SVG/HTML untuk kandungan video, kerana hanya kanvas boleh dirakam. (Laluan SVG boleh dilukis dengan new Path2D("M…"), tekstur dengan corak/hingar yang dijana sekali.) Kanvas diskala dengan CSS supaya muat skrin.
- Butang "⬇ Muat turun MP4": stream = canvas.captureStream(30); audio melalui AudioContext.createMediaElementSource(audio) → createMediaStreamDestination() (dan juga ke destination supaya boleh didengar); gabungkan trek video + audio dalam satu MediaStream.
- Pilih format dengan MediaRecorder.isTypeSupported, ikut urutan: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4;codecs=avc1,mp4a.40.2", "video/mp4;codecs=avc1.42E01E,opus", "video/mp4;codecs=avc1,opus", "video/mp4", kemudian "video/webm;codecs=vp9,opus", "video/webm". Gunakan videoBitsPerSecond 8000000. Nama fail ikut tajuk video, sambungan .mp4 (atau .webm jika MP4 tidak disokong, dan beritahu saya dengan mesej jelas supaya guna Chrome/Edge terkini atau Safari).
- Semasa merakam: main dari 0 hingga tamat audio dalam masa sebenar, tunjukkan "Merakam… n%" di luar kanvas, lumpuhkan butang lain, kemudian hentikan perakam 0.3 saat selepas tamat.
- Selepas siap: muat turun automatik melalui <a download> dengan URL.createObjectURL(blob), DAN paparkan elemen <video controls> hasil rakaman di bawah kanvas bersama pautan "⬇ Simpan video" (sebagai cadangan jika muat turun disekat: tekan kanan → Save video as).
- Jika tiada audio dimuatkan, rakam video senyap ikut jam dalaman.
` : ""}
KUALITI
- Setiap babak ada pergerakan berterusan (bukan gambar pegun): elemen masuk satu demi satu, objek bergerak, penekanan pada kata kunci ketika ia disebut.
- Peralihan antara babak yang licin (0.4–0.8 saat) dan sesuai dengan gaya ${st.n}.
- Teks skrin besar dan jelas (sekurang-kurangnya 48px pada pentas ${W}×${H}), kontras tinggi, tidak bertindih dengan sari kata.
- Semua grafik dilukis dengan kod (SVG/CSS/canvas${/three\.js/.test(st.tech) ? "/three.js" : ""}); jangan guna gambar luar atau fon luar. Tiada logo atau jenama sebenar.
- Kandungan mesti tepat dan sesuai untuk murid ${f.vd_tahun || "sekolah"}; ikut maksud narasi setiap babak.
- Jika kod terlalu panjang dan jawapan terhenti, saya akan taip "teruskan"; sambung tepat dari baris terakhir.`;
}

// Main route: Claude (with "Code execution and file creation" on) renders the frames with Python and gives an MP4 file.
function mp4Prompt(f, p) {
  const st = STYLES.find((s) => s.id === f.vd_style) || STYLES[4];
  const en = f.vd_lang === "en";
  const actual = parseTime(f.vd_dur);
  const k = actual && p.total ? actual / p.total : 1;
  const ratio = f.vd_ratio || "16:9";
  const [W, H] = ratio === "9:16" ? [720, 1280] : ratio === "1:1" ? [1080, 1080] : [1280, 720];
  const total = (p.total * k).toFixed(1);
  const scenes = p.scenes.map((s) => {
    const a = s.start * k, b = (s.start + s.dur) * k;
    return `BABAK ${s.no}${s.name ? ` – ${s.name}` : ""} | ${a.toFixed(1)}s – ${b.toFixed(1)}s
  Visual: ${s.visual || "(cadangkan visual yang sesuai dengan narasi)"}
  Teks skrin: ${s.text || "-"}
  Narasi: ${clean(s.narr)}`;
  }).join("\n\n");
  const fname = (p.title || f.vd_topik || "video").replace(/[^\p{L}\p{N}]+/gu, "_").replace(/^_|_$/g, "").slice(0, 50) || "video";
  return `HASIL: SATU FAIL VIDEO MP4 sahaja untuk saya muat turun. Jangan cipta Artifact, halaman HTML atau pratonton interaktif. Gunakan alat kod (code execution / file creation) anda: lukis setiap bingkai animasi dengan Python, gabungkan dengan fail audio MP3 ElevenLabs yang saya lampirkan, dan berikan fail ${fname}.mp4.

MAKLUMAT VIDEO
- Tajuk: ${p.title || f.vd_topik || "-"}
- Mata pelajaran / tahap: ${f.vd_mp || "-"}, ${f.vd_tahun || "-"}
- Bahasa teks di skrin: ${en ? "English" : "Bahasa Melayu"}
- Saiz: ${W}×${H} piksel (${ratio}), 24 fps, H.264 (yuv420p) + audio AAC, -movflags +faststart
- Tempoh: ikut tempoh sebenar MP3 yang dilampirkan (anggaran ${total} saat). Baca tempoh audio dengan ffprobe, kemudian SKALA semua masa babak secara berkadar (masa_baharu = masa × tempoh_audio / ${total}) supaya babak terakhir tamat bersama audio. Jika tiada MP3 dilampirkan, hasilkan video senyap ${total} saat dan beritahu saya.

GAYA ANIMASI: ${st.n}
${st.py}
Kekalkan gaya, palet warna dan rupa watak yang SAMA dalam semua babak.
${refPrompt().replace("Lukis semula dengan kod (SVG/CSS/canvas) dalam gaya yang dipilih; jangan benamkan gambar itu sendiri ke dalam HTML.", "Lukis semula dengan Python dalam gaya yang dipilih; jangan tampal gambar itu sendiri ke dalam video.")}${f.vd_char ? `\nWATAK UTAMA (muncul dalam kebanyakan babak, rupa konsisten): ${f.vd_char}\n` : ""}
BABAK (masa dalam saat dari mula audio)
${scenes}

ANIMASI DAN TEKS
- Setiap babak mesti bergerak sepanjang masa (bukan gambar pegun): elemen masuk satu demi satu dengan easing, watak bergerak/berkelip/melambai, objek beranimasi, penekanan pada kata kunci ketika ia disebut.
- Peralihan antara babak 0.5 saat (pudar, gelongsor atau mengikut gaya ${st.n}).
- Teks skrin besar dan jelas (sekurang-kurangnya ${Math.round(Math.min(W, H) / 15)} px), kontras tinggi, dengan fon TrueType yang menyokong huruf Melayu (cth. DejaVuSans-Bold; cari dengan fc-list atau di /usr/share/fonts).
${f.vd_sub === "no" ? "- Tiada sari kata narasi (hanya teks skrin setiap babak)." : "- Sari kata di bahagian bawah: narasi babak semasa, dipecah ayat demi ayat mengikut masa anggaran (berkadar dengan panjang ayat), maksimum 2 baris, latar separa lut sinar, tidak bertindih dengan teks skrin."}
- Kandungan mesti tepat dan sesuai untuk murid ${f.vd_tahun || "sekolah"}. Tiada logo atau jenama sebenar.

CARA MENJANA (supaya tidak tamat masa)
1. Semak alat: \`ffmpeg -version\`. Jika tiada, \`pip install imageio-ffmpeg\` dan guna binari ffmpeg daripadanya.
2. Lukis latar statik setiap babak sekali sahaja, kemudian lukis elemen bergerak di atasnya untuk setiap bingkai.
3. Hantar bingkai terus ke ffmpeg melalui paip (stdin rawvideo rgb24) atau render babak demi babak ke fail MP4 berasingan, kemudian sambung (concat) dan gabungkan dengan audio. Jika satu panggilan kod hampir tamat masa, sambung babak seterusnya dalam panggilan berikutnya.
4. Sebelum memberikan fail, ekstrak 1 bingkai dari tengah setiap babak dan semak sendiri bahawa teks tidak terpotong dan visual sepadan dengan narasi. Betulkan jika perlu.
5. Berikan fail ${fname}.mp4 untuk dimuat turun, bersama ringkasan pendek setiap babak. Jangan tunjukkan semua kod dalam jawapan dan jangan buat Artifact.

Jika saya minta pembetulan selepas ini, ubah babak yang diminta sahaja dan jana semula fail MP4.`;
}

// ---------- UI ----------
function readForm() {
  const f = {};
  for (const id of FIELDS) { const e = $("#" + id); if (e) f[id] = e.value; }
  f.vd_style = S().vd_style || "cartoon";
  return f;
}
function setMsg(id, t, cls = "ok") { const e = $(id); if (!e) return; e.textContent = t; e.className = "status " + (t ? cls : ""); }
async function copy(text, msgId, okText) {
  const box = $(msgId.replace("_msg", "_promptBox"));
  if (box) box.value = text;
  try { await navigator.clipboard.writeText(text); setMsg(msgId, okText); }
  catch { setMsg(msgId, "Tidak dapat menyalin secara automatik. Salin teks dalam kotak di bawah.", "err"); if (box) { box.hidden = false; box.focus(); box.select(); } }
}

function renderScenes() {
  const out = $("#vd_scenes"); if (!out) return;
  const f = readForm();
  const raw = f.vd_script.trim();
  if (!raw) { out.innerHTML = ""; $("#vd_step3").classList.add("off"); return; }
  const p = parseScript(raw, f.vd_lang === "en");
  const actual = parseTime(f.vd_dur), k = actual && p.total ? actual / p.total : 1;
  out.innerHTML = p.scenes.length ? `<p class="note"><b>${p.scenes.length} babak</b> · anggaran ${fmt(p.total)}${actual ? ` → diskala ke ${fmt(actual)} (audio sebenar)` : ""}${p.title ? ` · ${esc(p.title)}` : ""}</p>` +
    `<div class="vd-sc">${p.scenes.map((s) => `<div><span class="vd-t">${fmt(s.start * k)}–${fmt((s.start + s.dur) * k)}</span><b>Babak ${s.no}${s.name ? `: ${esc(s.name)}` : ""}</b>${s.text && s.text !== "-" ? `<em>“${esc(s.text)}”</em>` : ""}<small>${esc(clean(s.narr)).slice(0, 160)}${clean(s.narr).length > 160 ? "…" : ""}</small></div>`).join("")}</div>`
    : `<p class="note">Tiada babak dikesan.</p>`;
  $("#vd_step3").classList.toggle("off", !p.scenes.length);
}

function renderStyles() {
  const box = $("#vd_styles"); if (!box) return;
  const cur = S().vd_style || "cartoon";
  box.innerHTML = STYLES.map((s, i) => `<button type="button" class="vd-st${s.id === cur ? " on" : ""}" data-st="${s.id}" aria-pressed="${s.id === cur}">
    <span class="vd-th">${s.th}</span><span class="vd-n">${i + 1}. ${s.e} ${s.n}</span>${s.simple ? `<span class="vd-simple">versi ringkas</span>` : ""}<small>${esc(s.d)}</small></button>`).join("");
  const s = STYLES.find((x) => x.id === cur) || STYLES[4], big = $("#vd_stBig");
  if (big) big.innerHTML = `<div class="vd-bigimg">${s.th}</div><div><b>${s.e} ${s.n}</b><p>${esc(s.d)}</p><small>Contoh gaya. Video sebenar dilukis oleh Claude mengikut skrip anda.</small></div>`;
}

function initPicker() {
  const mp = $("#vdk_mp"), th = $("#vdk_th"), tp = $("#vdk_tp"), sk = $("#vdk_sk"), spBox = $("#vd_sp"), btn = $("#vdk_isi");
  const opt = (v, t) => `<option value="${esc(v)}">${esc(t)}</option>`;
  const doc = () => DSKP[mp.value]?.[th.value];
  const topic = () => (doc()?.t || [])[tp.value];
  const skObj = () => (topic()?.[2] || [])[sk.value];
  const reset = (...els) => els.forEach((e) => { e.innerHTML = ""; e.disabled = true; });
  mp.innerHTML = opt("", "— pilih —") + Object.keys(DSKP).map((s) => opt(s, s)).join("");
  const showSp = () => {
    const s = skObj(); spBox.innerHTML = ""; btn.disabled = !s; if (!s) return;
    spBox.classList.toggle("rtl", !!doc()?.rtl);
    spBox.innerHTML = s[2].map(([n, t, r], i) => `<label><input type="checkbox" value="${i}"${i === 0 ? " checked" : ""}><span><b>${esc(n)}</b> ${esc(t)}${r ? `<small class="dk-rumi" dir="ltr">${esc(r)}</small>` : ""}</span></label>`).join("");
  };
  mp.onchange = () => { reset(th, tp, sk); spBox.innerHTML = ""; btn.disabled = true; if (!DSKP[mp.value]) return; th.innerHTML = opt("", "— pilih —") + Object.keys(DSKP[mp.value]).map((l) => opt(l, l)).join(""); th.disabled = false; };
  th.onchange = () => { reset(tp, sk); spBox.innerHTML = ""; btn.disabled = true; const d = doc(); if (!d) return;
    tp.innerHTML = opt("", "— pilih —") + d.t.map((t, i) => opt(i, `${t[0]}.0 ${t[1] ? titleCase(t[1]) : "Tajuk " + t[0]}${t[3] ? ` (${t[3]})` : ""}`)).join(""); tp.disabled = false;
    [tp, sk].forEach((e) => (e.dir = d.rtl ? "rtl" : "")); };
  tp.onchange = () => { reset(sk); spBox.innerHTML = ""; btn.disabled = true; const t = topic(); if (!t) return; sk.innerHTML = t[2].map((s, i) => opt(i, `${s[0]} ${s[1]}`)).join(""); sk.disabled = false; showSp(); };
  sk.onchange = showSp;
  btn.onclick = () => {
    const t = topic(), s = skObj(); if (!t || !s) return;
    const picked = [...spBox.querySelectorAll("input:checked")].map((c) => s[2][+c.value]);
    const both = (j, r) => (r ? `${j} (${r})` : j);
    $("#vd_mp").value = mp.value; $("#vd_tahun").value = th.value;
    $("#vd_topik").value = t[1] ? both(titleCase(t[1]), t[3]) : both(s[1], s[3]);
    $("#vd_sksp").value = [`SK ${both(`${s[0]} ${s[1]}`, s[3])}`, ...picked.map(([n, x, r]) => `SP ${both(`${n} ${x}`, r)}`)].join("\n");
    if (mp.value === "Pendidikan Islam" && !$("#vd_lang").value) $("#vd_lang").value = "ms";
    persist(); setMsg("#vd_msg1", `SK ${s[0]} dan ${picked.length} SP dimasukkan.`);
  };
}

function persist() { const f = readForm(); delete f.vd_style; save({ ...f, chg: 1 }); }

// ---------- "Video saya": each project (form, script, style, pictures) in the teacher's account ----------
// rph_video also holds vid = id of the project on screen, vt = its topic once it has a script, chg = changed since saved.
const link = (u) => (/^https:\/\/[^\s"'<>]+$/i.test(String(u || "").trim()) ? u.trim() : "");
async function simpan() {
  const st = S(), f = readForm(); if (!f.vd_topik?.trim()) return null;
  // Another topic typed over a project that already has a script is a new video: keep the old one.
  let id = st.vid;
  if (!id || (st.vt && st.vt !== f.vd_topik.trim())) {
    if (id) { f.vd_url = $("#vd_url").value = ""; save({ vd_url: "" }); } // that link is the old video's
    id = newId();
  }
  const sty = STYLES.find((s) => s.id === f.vd_style);
  save({ vid: id, vt: f.vd_script.trim() ? f.vd_topik.trim() : "", chg: 0 });
  const r = await videos.save({ id, at: Date.now(), title: f.vd_topik.trim(), sub: [f.vd_mp, f.vd_tahun, sty?.n].filter(Boolean).join(" · "), url: link(f.vd_url), f, refs: refs(), buku: bpages() });
  renderList();
  return r;
}
const auto = () => { simpan().catch((e) => console.warn("video", e)); };
let w0 = false;
async function renderList() {
  const box = $("#vd_list"); if (!box) return;
  let a = []; try { a = (await videos.all()).sort((x, y) => y.at - x.at); } catch {}
  // The project on screen was changed on another device: show that version, unless there are changes here too.
  const cur = a.find((x) => x.id === S().vid);
  if (cur?.need && !S().chg && !w0) { w0 = true; videos.load(cur.id).then((g) => { if (g && S().vid === g.id && !S().chg) fill(g); }).finally(() => setTimeout(() => { w0 = false; }, 3000)); }
  const w = videos.waiting(); $("#vd_go").hidden = !a.length; $("#vd_cnt").textContent = `(${a.length})`;
  box.innerHTML = a.length ? a.map((g) => `<div class="gm-s" data-id="${esc(g.id)}"><b>${esc(g.title)}</b><small>${esc(g.sub || "")}</small>${dates(g)}${w[g.id] ? `<small>⏳ Belum sampai ke akaun</small>` : ""}<span>${link(g.url) ? `<a class="btnlike" href="${esc(link(g.url))}" target="_blank" rel="noopener noreferrer">▶ Tonton</a>` : ""}<button type="button" data-act="buka">Buka</button><button type="button" class="pink" data-act="padam">Padam</button></span></div>`).join("") : `<p class="note">Belum ada video disimpan.</p>`;
}

export function renderVideo() { renderStyles(); renderScenes(); renderList(); if (S().vd_topik?.trim() && !S().vid) auto(); // the project from before there was a list
  window.dispatchEvent(new Event("resize")); }

let wipe = null, fill = null;
// Before logging out: the last changes go to the account, then the device is emptied.
export async function videoReady() { if (S().chg) await simpan().catch(() => {}); await videos.flush(); }
export function videoWipe() { wipe?.(); videos.clear().then(renderList).catch(() => {}); }

export function initVideo() {
  const v = $("#v-video"); if (!v) return;
  const st = S();
  $("#vd_ratio").innerHTML = RATIOS.map(([r, l]) => `<option value="${r}">${l}</option>`).join("");
  for (const id of FIELDS) { const e = $("#" + id); if (e && st[id] != null) e.value = st[id]; }
  initPicker();
  initRefs();
  document.addEventListener("click", (e) => { const g = $("#vd_guide"); if (!e.target.closest("[data-vdguide]") || !g) return;
    setTimeout(() => { g.open = true; g.scrollIntoView({ behavior: "smooth", block: "start" }); }, 80); });
  // Guide as a flow chart: boxes snake left-to-right, then right-to-left, with arrows between them.
  const flow = () => {
    const ol = $(".vd-steps"); if (!ol || !ol.offsetWidth) return;
    const w = ol.offsetWidth, cols = w >= 760 ? 3 : w >= 470 ? 2 : 1;
    ol.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
    const li = [...ol.children];
    li.forEach((el, i) => {
      const row = Math.floor(i / cols), pos = i % cols, col = row % 2 ? cols - 1 - pos : pos;
      el.style.gridRow = row + 1; el.style.gridColumn = col + 1;
      el.className = el.className.replace(/\s*ar-\w+/g, "") + " " + (i === li.length - 1 ? "ar-none" : pos === cols - 1 ? "ar-d" : row % 2 ? "ar-l" : "ar-r");
    });
  };
  window.addEventListener("resize", flow);
  $("#vd_guide")?.addEventListener("toggle", flow);
  new MutationObserver(flow).observe(v, { attributes: true, attributeFilter: ["hidden"] });
  // Guide open the first time; afterwards remember whether the teacher closed it.
  const g = $("#vd_guide"); if (g) { g.open = localStorage.getItem("rph_vd_guide") !== "0"; g.addEventListener("toggle", () => localStorage.setItem("rph_vd_guide", g.open ? "1" : "0")); }
  initBuku();
  const lenC = () => { $("#vd_lenC").hidden = $("#vd_len").value !== "custom"; };
  $("#vd_len").addEventListener("change", () => { lenC(); if (!$("#vd_lenC").hidden) $("#vd_lenC").focus(); });
  lenC();
  v.addEventListener("input", (e) => { if (e.target.id?.startsWith("vd_")) { persist(); if (e.target.id === "vd_script" || e.target.id === "vd_dur") renderScenes(); } });
  v.addEventListener("change", (e) => { if (e.target.id?.startsWith("vd_")) persist(); });
  $("#vd_copy1").onclick = () => {
    const f = readForm();
    if (f.vd_len === "custom" && !parseLen(f.vd_lenC)) { setMsg("#vd_msg1", "Taip tempoh video, contohnya 50 saat, 1:20 atau 2 minit.", "err"); $("#vd_lenC").focus(); return; }
    if (!f.vd_topik.trim()) { setMsg("#vd_msg1", "Isi sekurang-kurangnya Topik.", "err"); $("#vd_topik").focus(); return; }
    auto();
    copy(scriptPrompt(f), "#vd_msg1", `Prompt skrip disalin. Buka chat baharu di claude.ai, ${bpages().length ? `lampirkan ${bpages().length} gambar halaman buku teks, ` : ""}tampal dan hantar. Kemudian salin keseluruhan jawapan dan tampal di Langkah 2.`);
  };
  $("#vd_parse").onclick = () => { renderScenes(); setMsg("#vd_msg2", $("#vd_scenes .vd-sc") ? "" : "Tampal skrip dahulu.", "err"); };
  $("#vd_copyEl").onclick = () => {
    const f = readForm(); if (!f.vd_script.trim()) { setMsg("#vd_msg2", "Tampal skrip dahulu.", "err"); return; }
    copy(parseScript(f.vd_script, f.vd_lang === "en").elText, "#vd_msg2", "Teks narasi disalin. Tampal di ElevenLabs (Text to Speech), pilih suara, jana dan muat turun MP3.");
  };
  $("#vd_styles").addEventListener("click", (e) => { const b = e.target.closest("[data-st]"); if (!b) return; save({ vd_style: b.dataset.st, chg: 1 }); renderStyles(); });
  $("#vd_copy2").onclick = () => {
    const f = readForm();
    if (!f.vd_script.trim()) { setMsg("#vd_msg3", "Tampal skrip di Langkah 2 dahulu.", "err"); return; }
    const p = parseScript(f.vd_script, f.vd_lang === "en");
    if (!p.scenes.length) { setMsg("#vd_msg3", "Tiada babak dikesan dalam skrip.", "err"); return; }
    auto();
    copy(mp4Prompt(f, p), "#vd_msg3", `Prompt video MP4 disalin. Buka chat baharu di claude.ai, lampirkan ${refs().length ? `${refs().length} gambar rujukan (ikut urutan) dan ` : ""}fail MP3 ElevenLabs, tampal dan hantar. Claude akan memberikan fail MP4 untuk dimuat turun.`);
  };
  $("#vd_copyArt").onclick = () => {
    const f = readForm();
    if (!f.vd_script.trim()) { setMsg("#vd_msg3", "Tampal skrip di Langkah 2 dahulu.", "err"); return; }
    const p = parseScript(f.vd_script, f.vd_lang === "en");
    if (!p.scenes.length) { setMsg("#vd_msg3", "Tiada babak dikesan dalam skrip.", "err"); return; }
    auto();
    copy(videoPrompt(f, p), "#vd_msg3", `Prompt Artifact disalin. Buka chat baharu di claude.ai, ${refs().length ? `lampirkan ${refs().length} gambar rujukan (ikut urutan), ` : ""}tampal dan hantar. Jangan lampirkan MP3 di sini. Dalam Artifact, tekan 🎵 Pilih audio MP3 kemudian Main.`);
  };
  // Clear everything in Video Animasi (all 3 steps, pictures, DSKP picker, chosen style). Two taps to confirm.
  const clearAll = () => {
    if (S().chg && S().vid) auto(); // the finished project stays in "Video saya" with its last changes
    blank();
  };
  const blank = () => {
    [KEY, BKEY, REFKEY].forEach((k) => localStorage.removeItem(k));
    for (const id of FIELDS) { const el = $("#" + id); if (!el) continue;
      if (el.tagName === "SELECT") { const d = [...el.options].findIndex((o) => o.defaultSelected); el.selectedIndex = d >= 0 ? d : 0; } else el.value = ""; }
    $("#vdk_mp").value = ""; $("#vdk_mp").onchange();
    ["#vd_promptBox1", "#vd_promptBox2", "#vd_promptBox3"].forEach((x) => { const t = $(x); if (t) { t.hidden = true; t.value = ""; } });
    ["#vd_msg1", "#vd_msg2", "#vd_msg3"].forEach((x) => setMsg(x, ""));
    v.querySelectorAll("details:not(#vd_guide)").forEach((d) => (d.open = false));
    renderBuku(); renderRefs(); renderVideo(); lenC();
  };
  wipe = blank;
  videos.onChange(renderList);
  $("#vd_go").onclick = () => $("#vd_mine").scrollIntoView({ behavior: "smooth", block: "start" });
  v.addEventListener("change", (e) => {
    if (e.target.id === "vd_url") { const bad = e.target.value.trim() && !link(e.target.value); setMsg("#vd_msg4", bad ? "Pautan mesti bermula dengan https://" : "", "err"); if (!bad) auto(); }
    if (e.target.id === "vd_script" && e.target.value.trim()) auto();
  });
  $("#vd_save").onclick = async () => {
    try {
      const r = await simpan();
      if (!r) setMsg("#vd_msg4", "Isi Topik dahulu sebelum menyimpan.", "err");
      else if (r.full) setMsg("#vd_msg4", "Video disimpan dalam peranti ini sahaja kerana ruang simpanan akaun penuh. Padam beberapa gambar, fail atau game lama dahulu.", "err");
      else setMsg("#vd_msg4", "Video disimpan dalam Video saya.");
    } catch { setMsg("#vd_msg4", "Ruang storan penuh. Buang satu gambar dahulu.", "err"); }
  };
  fill = (g) => {
    blank();
    const f = g.f || {}, ok = saveRefs(g.refs || []);
    try { localStorage.setItem(BKEY, JSON.stringify(g.buku || [])); } catch { setMsg("#vd_msgL", "Ruang storan penuh. Buang satu gambar dahulu.", "err"); }
    if (!ok) setMsg("#vd_msgL", "Ruang storan penuh. Buang satu gambar dahulu.", "err");
    save({ ...f, vid: g.id, vt: f.vd_script?.trim() ? g.title : "", chg: 0 });
    for (const id of FIELDS) { const e = $("#" + id); if (e && f[id] != null) e.value = f[id]; }
    renderBuku(); renderRefs(); renderVideo(); lenC();
  };
  $("#vd_list").onclick = async (e) => {
    const b = e.target.closest("[data-act]"); if (!b) return;
    const id = b.closest("[data-id]").dataset.id;
    if (b.dataset.act === "buka") {
      setMsg("#vd_msgL", "Memuatkan video…");
      if (S().chg && S().vid) await simpan().catch(() => {});
      const g = await videos.load(id);
      if (!g) { setMsg("#vd_msgL", "Video ini tidak dapat dimuatkan. Semak sambungan internet dan cuba lagi.", "err"); return renderList(); }
      setMsg("#vd_msgL", ""); fill(g); v.querySelector("h3.vd-h").scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Padam?"; setTimeout(() => { delete b.dataset.sure; b.textContent = "Padam"; }, 3000); }
    else { await videos.drop(id); if (S().vid === id) { blank(); } renderList(); }
  };
  v.querySelectorAll("[data-vdclear]").forEach((btn) => {
    const label = btn.textContent;
    btn.onclick = () => {
      if (!btn.dataset.sure) { btn.dataset.sure = 1; btn.textContent = "Tekan lagi untuk kosongkan semua"; setTimeout(() => { delete btn.dataset.sure; btn.textContent = label; }, 3000); return; }
      delete btn.dataset.sure; btn.textContent = label; clearAll();
      setMsg("#vd_msg1", "Semua maklumat Video Animasi telah dikosongkan.");
      v.scrollIntoView({ behavior: "smooth", block: "start" });
    };
  });
  renderVideo();
}
