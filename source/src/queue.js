// Sends locally saved photos/files to the cloud, one after another, from a "pending" list in localStorage.
import * as cloud from "./cloud.js";

export const readPending = (key) => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } };
export const writePending = (key, p) => { try { localStorage.setItem(key, JSON.stringify(p)); } catch {} };

// send(id, what) uploads or deletes one item. Calls made while it runs make it go round again.
export function makeFlush(key, label, send) {
  let running = null, again = false;
  const work = async () => {
    do {
      again = false;
      for (const [id, what] of Object.entries(readPending(key))) {
        try {
          await send(id, what);
          cloud.setRefused(id, false);
          const q = readPending(key); if (q[id] === what) { delete q[id]; writePending(key, q); }
        } catch (e) {
          // No space left: keep the item on this device and go on, a later deletion may make room.
          if (e?.code === "app/quota") { cloud.setRefused(id, true); continue; }
          console.warn(label, e);
          return;
        }
      }
    } while (again);
  };
  return () => {
    if (!cloud.evOnline()) return Promise.resolve();
    if (running) { again = true; return running; }
    return (running = work().finally(() => { running = null; }));
  };
}
