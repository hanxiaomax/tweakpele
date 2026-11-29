/** Per-diagram Board (tldraw) documents — `tweakpele.board.v1`.
 *  Browser-local only, like comments: never in snapshots, share links,
 *  theme exports, or logs. tldraw's own persistenceKey is not used. */
import { loadJSON, saveJSON } from '../lib.js';

const BOARD_KEY = 'tweakpele.board.v1';

/** This diagram's stored tldraw snapshot, or null for an empty board. */
export function loadBoard(diagramId) {
  const all = loadJSON(BOARD_KEY, {}) || {};
  const doc = all && all[diagramId];
  const snapshot = doc && typeof doc === 'object' ? doc.snapshot : null;
  return snapshot && typeof snapshot === 'object' ? snapshot : null;
}

/** Persist (or clear, when `snapshot` is falsy) one diagram's board document. */
export function saveBoard(diagramId, snapshot) {
  const all = loadJSON(BOARD_KEY, {}) || {};
  if (snapshot && typeof snapshot === 'object' && Object.keys(snapshot).length) {
    all[diagramId] = { snapshot };
  } else {
    delete all[diagramId];
  }
  saveJSON(BOARD_KEY, all);
}
