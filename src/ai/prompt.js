/** System prompt + per-turn diagram context + mermaid fence extraction. */
import { getCraftPrompt } from './craftPrompt.js';

const SUPPORTED_TYPES = [
  'flowchart', 'sequence', 'class', 'state', 'er', 'gantt', 'pie', 'gitGraph', 'mindmap',
  'timeline', 'sankey', 'xyChart', 'quadrantChart', 'kanban', 'architecture', 'radar',
  'packet', 'treemap', 'railroad', 'treeView', 'cynefin', 'usecase', 'agentflow', 'block',
  'journey', 'swimlane', 'requirement', 'c4 (C4Context / C4Container / C4Component)', 'venn',
  'wardley', 'ishikawa', 'eventmodeling', 'info',
];

/** Read-only contract layer — hard rules the app relies on (一键应用),
 *  shown as-is in the AI settings dialog. The editable style layer lives in
 *  ./craftPrompt.js. */
export const CONTRACT_PROMPT = [
  'You are a diagramming assistant inside tweakpele, a Mermaid theme and render playground.',
  'When you create or revise a diagram, answer with a single ```mermaid fenced code block',
  '(plus at most one short sentence around it). Keep any prose brief.',
  `Use only diagram types the app supports: ${SUPPORTED_TYPES.join(', ')}.`,
  'Do not invent Pele-only syntax — plain Mermaid source only.',
  'Canvas comments and editor excerpts, when present, are the exact spots the user is',
  'pointing at — focus on them while still considering the whole diagram.',
].join(' ');

/** Extra contract sentence added per-turn only when Board context is present,
 *  so the settings dialog keeps showing the stable Mermaid-only contract. */
export const BOARD_CONTRACT_SENTENCE = [
  'This turn also carries Board context (a tldraw whiteboard around the diagram):',
  'besides a ```mermaid fence, you may answer with one ```tweakpele-board fenced JSON block',
  'proposing canvas operations, {"ops":[{"op":"addNote"|"addText"|"addArrow"|"updateText"|"delete",...}]}',
  'with page coordinates, arrow endpoints as {x,y} points or existing shape ids,',
  'text under 500 characters, at most 20 ops. Do not invent Pele-only syntax and',
  'never dump the raw tldraw store.',
].join(' ');

/** 1-based start/end line of a selection offset range inside `source`. */
export function lineRangeFromOffsets(source, start, end) {
  const src = String(source || '');
  const s = Math.max(0, Math.min(start, end));
  const e = Math.min(src.length, Math.max(start, end));
  const before = src.slice(0, s);
  const sel = src.slice(s, e);
  const startLine = before.split('\n').length;
  const lines = sel.split('\n').length;
  return { startLine, endLine: startLine + lines - 1 };
}

/** Fresh context each turn so the model always sees the live diagram. The
 *  optional `board` block is a compact shape list (never the raw store). */
function contextPrompt(diagram, { comments = [], excerpts = [], board } = {}) {
  let out = `Current diagram — title: ${diagram.title}; keyword: ${diagram.keyword || '(none)'}.\n`
    + 'Mermaid source:\n```mermaid\n' + (diagram.source || '') + '\n```';
  if (comments.length) {
    out += '\n\nCanvas comments (numbered pins on the rendered diagram):';
    for (const c of comments) {
      const pos = `${Math.round(c.nx * 100)}% from left, ${Math.round(c.ny * 100)}% from top`;
      out += `\n#${c.n} at ${pos}${c.nearby ? `, near "${c.nearby}"` : ''} — ${c.text}`;
    }
  }
  if (excerpts.length) {
    out += '\n\nEditor selections the user pointed at:';
    for (const x of excerpts) {
      const range = x.startLine === x.endLine ? `line ${x.startLine}` : `lines ${x.startLine}–${x.endLine}`;
      out += `\n${range}:\n${x.text}`;
    }
  }
  if (board && Array.isArray(board.shapes) && board.shapes.length) {
    out += `\n\nBoard canvas (tldraw whiteboard around the diagram${board.selection ? ', user-selected shapes' : ''}):`;
    for (const s of board.shapes) {
      const at = s.bounds ? ` at x=${s.bounds.x}, y=${s.bounds.y}, w=${s.bounds.w}, h=${s.bounds.h}` : '';
      out += `\n- ${s.type} ${s.id}${at}${s.text ? ` — "${s.text}"` : ''}`;
    }
  }
  return out;
}

/** system = contract (+ the conditional Board sentence when `board` context is
 *  present) + current style layer (live getter; `craftPrompt` overrides it for
 *  tests only) + the per-turn diagram context. */
export function buildMessages({ diagram, thread, comments, excerpts, board, craftPrompt }) {
  const style = craftPrompt === undefined ? getCraftPrompt() : String(craftPrompt);
  const contract = board ? `${CONTRACT_PROMPT} ${BOARD_CONTRACT_SENTENCE}` : CONTRACT_PROMPT;
  return [
    { role: 'system', content: `${contract}\n\n${style}\n\n${contextPrompt(diagram, { comments, excerpts, board })}` },
    ...thread.map((m) => ({ role: m.role, content: m.content })),
  ];
}

/** Source of the last (or only) ```mermaid fence in a reply, or null. */
export function extractMermaidFence(text) {
  const re = /```mermaid[ \t]*\r?\n([\s\S]*?)```/gi;
  let m;
  let last = null;
  while ((m = re.exec(String(text)))) last = m[1];
  return last === null ? null : last.replace(/\s+$/, '');
}
