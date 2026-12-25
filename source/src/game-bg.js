// Pictures for the moving backdrops, made by the app owner in ChatGPT. The player falls back to its own drawings
// for any backdrop that is not listed under `bg`. New backdrop: 1600x900 webp here + a line in `bg`.
// Only THUMB goes into the app. The build writes the default export to game-latar.json, which game.js fetches when needed.
import kereta from "./game-bg/kereta.webp";
import kecilKereta from "./game-bg/kecil-kereta.webp";
import angkasa from "./game-bg/angkasa.webp";
import kecilAngkasa from "./game-bg/kecil-angkasa.webp";
import dino from "./game-bg/dino.webp";
import trex from "./game-bg/trex.webp";
import kebun from "./game-bg/kebun.webp";
import kecilKebun from "./game-bg/kecil-kebun.webp";
import laut from "./game-bg/laut.webp";
import pesta from "./game-bg/pesta.webp";
import malam from "./game-bg/malam.webp";
import pantai from "./game-bg/pantai.webp";
import belon from "./game-bg/belon.webp";
import hutan from "./game-bg/hutan.webp";
import bandar from "./game-bg/bandar.webp";
import gurun from "./game-bg/gurun.webp";
import trenKanan from "./game-bg/tren-kanan.webp";
import trenKiri from "./game-bg/tren-kiri.webp";
import roket from "./game-bg/roket.webp";
import angkasawan from "./game-bg/angkasawan.webp";
import angkasawan2 from "./game-bg/angkasawan2.webp";
import rama1 from "./game-bg/rama1.webp";
import rama2 from "./game-bg/rama2.webp";
export const THUMB = { kereta: kecilKereta, angkasa: kecilAngkasa, kebun: kecilKebun };
export default { bg: { kereta, angkasa, dino, kebun, laut, pesta, malam, pantai, belon, hutan, bandar, gurun }, ob: { trex, trenKanan, trenKiri, roket, angkasawan, angkasawan2, rama1, rama2 } };
