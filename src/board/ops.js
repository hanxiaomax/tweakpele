/** ```tweakpele-board fence parsing, validation, and apply. Pure module —
 *  no tldraw / React imports (the library stays code-split), duck-types the
 *  editor so Node tests can drive it with a stub. Any violation drops the
 *  whole fence; apply re-checks shape existence so a bad op rejects the batch
 *  instead of partially applying. */
import { newId } from '../lib.js';

export const RESERVED_SHAPE_ID = 'shape:tweakpele-diagram';
export const RESERVED_ASSET_ID = 'asset:tweakpele-diagram';
export const MAX_BOARD_OPS = 20;
export const MAX_BOARD_TEXT = 500;

const OP_FIELDS = {
  addNote: ['op', 'x', 'y', 'text'],
  addText: ['op', 'x', 'y', 'text'],
  addArrow: ['op', 'from', 'to'],
  updateText: ['op', 'shapeId', 'text'],
  delete: ['op', 'shapeId'],
};

const finite = (n) => typeof n === 'number' && Number.isFinite(n);
const isText = (t) => typeof t === 'string' && t.length <= MAX_BOARD_TEXT;
const isFilledText = (t) => isText(t) && t.trim().length > 0;

/** `from` / `to` is a finite {x,y} point or an existing shape id string. */
function isEndpoint(v) {
  if (typeof v === 'string') return v.length > 0;
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  const keys = Object.keys(v);
  return keys.length === 2 && 'x' in v && 'y' in v && finite(v.x) && finite(v.y);
}

function validOp(op) {
  if (!op || typeof op !== 'object' || Array.isArray(op)) return false;
  const fields = OP_FIELDS[op.op];
  if (!fields) return false;
  const keys = Object.keys(op);
  if (keys.length !== fields.length || !fields.every((f) => f in op)) return false;
  switch (op.op) {
    case 'addNote':
    case 'addText':
      return finite(op.x) && finite(op.y) && isFilledText(op.text);
    case 'addArrow':
      return isEndpoint(op.from) && isEndpoint(op.to);
    case 'updateText':
      return typeof op.shapeId === 'string' && op.shapeId.length > 0 && isText(op.text);
    case 'delete':
      return typeof op.shapeId === 'string' && op.shapeId.length > 0;
    default:
      return false;
  }
}

/** Parsed ops from the last (or only) ```tweakpele-board fence, or null when
 *  the fence is missing, the JSON is invalid, or anything is off-spec. */
export function extractBoardOps(text) {
  const re = /```tweakpele-board[ \t]*\r?\n([\s\S]*?)```/gi;
  let m;
  let last = null;
  while ((m = re.exec(String(text)))) last = m[1];
  if (last === null) return null;
  let data;
  try { data = JSON.parse(last); } catch (_) { return null; }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  if (Object.keys(data).length !== 1 || !Array.isArray(data.ops)) return null;
  if (!data.ops.length || data.ops.length > MAX_BOARD_OPS) return null;
  if (!data.ops.every(validOp)) return null;
  return data.ops.map((op) => ({ ...op }));
}

/** Same tiptap doc shape as tldraw's toRichText, built without importing it. */
export function richTextFromText(text) {
  return {
    type: 'doc',
    content: String(text ?? '')
      .split('\n')
      .map((line) => (line
        ? { type: 'paragraph', content: [{ type: 'text', text: line }] }
        : { type: 'paragraph' })),
  };
}

/** Plain text out of a shape's richText (or legacy text) props. */
export function shapePlainText(shape) {
  const rt = shape?.props?.richText;
  if (!rt || typeof rt !== 'object' || !Array.isArray(rt.content)) return '';
  return rt.content
    .map((block) => (Array.isArray(block?.content)
      ? block.content.map((n) => (typeof n?.text === 'string' ? n.text : '')).join('')
      : ''))
    .join('\n');
}

function shapeCenter(editor, id) {
  const bounds = editor.getShapePageBounds(id);
  if (bounds) return { x: bounds.x + bounds.w / 2, y: bounds.y + bounds.h / 2 };
  const shape = editor.getShape(id);
  return shape ? { x: shape.x, y: shape.y } : { x: 0, y: 0 };
}

function applyOne(editor, op) {
  switch (op.op) {
    case 'addNote':
    case 'addText':
      editor.createShape({
        id: `shape:tweakpele-${newId()}`,
        type: op.op === 'addNote' ? 'note' : 'text',
        x: op.x,
        y: op.y,
        props: { richText: richTextFromText(op.text) },
      });
      return;
    case 'updateText': {
      const shape = editor.getShape(op.shapeId);
      editor.updateShape({ id: op.shapeId, type: shape.type, props: { richText: richTextFromText(op.text) } });
      return;
    }
    case 'delete':
      editor.deleteShape(op.shapeId);
      return;
    case 'addArrow': {
      const start = typeof op.from === 'string' ? shapeCenter(editor, op.from) : op.from;
      const end = typeof op.to === 'string' ? shapeCenter(editor, op.to) : op.to;
      const id = `shape:tweakpele-${newId()}`;
      const x = Math.min(start.x, end.x);
      const y = Math.min(start.y, end.y);
      editor.createShape({
        id,
        type: 'arrow',
        x,
        y,
        props: {
          start: { x: start.x - x, y: start.y - y },
          end: { x: end.x - x, y: end.y - y },
        },
      });
      for (const [terminal, endpoint] of [['start', op.from], ['end', op.to]]) {
        if (typeof endpoint !== 'string') continue;
        editor.createBinding({
          type: 'arrow',
          fromId: id,
          toId: endpoint,
          props: {
            terminal,
            normalizedAnchor: { x: 0.5, y: 0.5 },
            isExact: false,
            isPrecise: false,
            snap: 'none',
          },
        });
      }
      return;
    }
    default:
      throw new Error(`Unknown op: ${op.op}`);
  }
}

/**
 * Apply validated ops to a live editor. Existence (and reserved-layer
 * protection) is re-checked up front so a bad batch rejects as a whole;
 * returns { ok, count } or { ok: false, error } — never throws.
 */
export function applyBoardOps(editor, ops) {
  if (!editor || typeof editor.getShape !== 'function') {
    return { ok: false, error: '画布未挂载 — switch to the Board view first' };
  }
  if (!Array.isArray(ops) || !ops.length || !ops.every(validOp)) {
    return { ok: false, error: 'Invalid board ops' };
  }
  for (const op of ops) {
    if (op.op === 'updateText' || op.op === 'delete') {
      if (!editor.getShape(op.shapeId)) return { ok: false, error: `Shape not found: ${op.shapeId}` };
      if (op.shapeId === RESERVED_SHAPE_ID) {
        return { ok: false, error: 'The reserved diagram layer cannot be modified by AI ops' };
      }
    }
    if (op.op === 'addArrow') {
      for (const endpoint of [op.from, op.to]) {
        if (typeof endpoint === 'string' && !editor.getShape(endpoint)) {
          return { ok: false, error: `Shape not found: ${endpoint}` };
        }
      }
    }
  }
  try {
    editor.run(() => {
      for (const op of ops) applyOne(editor, op);
    });
    return { ok: true, count: ops.length };
  } catch (e) {
    return { ok: false, error: String(e && e.message ? e.message : e) };
  }
}
