/** Module store for the live Board editor, so the AI chat panel can read
 *  Board context and apply ops without importing tldraw (the library stays
 *  code-split inside the Board chunk) and without prop-drilling through the
 *  view tree. Holds no secrets. */
import {
  applyBoardOps, extractBoardOps, shapePlainText,
} from './ops.js';

const MAX_CONTEXT_SHAPES = 40;
const MAX_CONTEXT_TEXT = 200;

let editor = null;

/** Called by BoardEditor on mount; `e` is a duck-typed tldraw Editor. */
export function bindBoardEditor(e) {
  editor = e;
}

export function unbindBoardEditor(e) {
  if (editor === e) editor = null;
}

const round = (n) => (Number.isFinite(n) ? Math.round(n) : 0);

function compactShape(id) {
  const shape = editor?.getShape(id);
  if (!shape) return null;
  const b = editor.getShapePageBounds(id);
  const text = shapePlainText(shape).slice(0, MAX_CONTEXT_TEXT);
  return {
    id,
    type: shape.type,
    ...(text ? { text } : {}),
    bounds: b ? { x: round(b.x), y: round(b.y), w: round(b.w), h: round(b.h) } : null,
  };
}

function compactIds(ids) {
  return ids.slice(0, MAX_CONTEXT_SHAPES).map(compactShape).filter(Boolean);
}

/** Live Board context for a chat turn: the selection when one exists, else the
 *  current page, capped — never the raw tldraw store. Null when unmounted. */
export function getBoardContext() {
  if (!editor) return null;
  const selected = editor.getSelectedShapeIds?.() || [];
  if (selected.length) return { selection: true, shapes: compactIds(selected) };
  return { selection: false, shapes: compactIds([...(editor.getCurrentPageShapeIds?.() || [])]) };
}

/** Snapshot of the current selection for a 「加入对话」 chip (null when empty). */
export function attachBoardSelection() {
  if (!editor) return null;
  const selected = editor.getSelectedShapeIds?.() || [];
  if (!selected.length) return null;
  return { selection: true, shapes: compactIds(selected) };
}

/** Apply already-validated ops (or a reply containing a fence) to the live
 *  Board; never auto-applied — callers own the button. */
export function applyBoardOpsToEditor(opsOrText) {
  const ops = typeof opsOrText === 'string' ? extractBoardOps(opsOrText) : opsOrText;
  if (!ops) return { ok: false, error: 'No valid ```tweakpele-board fence found' };
  if (!editor) return { ok: false, error: '画布未挂载 — switch to the Board view first' };
  return applyBoardOps(editor, ops);
}
