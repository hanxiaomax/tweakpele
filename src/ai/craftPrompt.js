/** Editable style/craft layer of the AI chat prompt
 *  (`tweakpele.ai.craft-prompt.v1`). One module-level store so the settings
 *  dialog and buildMessages (./prompt.js) never drift; empty or unset falls
 *  back to the default draft. Like the key and settings, this stays
 *  browser-local — never in snapshots or share URLs. */
import { useCallback, useSyncExternalStore } from 'react';

const CRAFT_KEY = 'tweakpele.ai.craft-prompt.v1';

export const DEFAULT_CRAFT_PROMPT = [
  'Prefer deletion: one idea per node. Merge nodes that always travel together. Drop an edge when the layout already makes the relationship obvious.',
  '',
  'Aim for modest density. If the diagram needs more than about 9 nodes, propose splitting it into an overview and a detail diagram instead of crowding one figure.',
  '',
  'Choose the Mermaid type by meaning from the supported list — for example flowchart for decisions, sequence for messages between actors, state for transitions, ER for entities. Do not pick a type just because it looks busier.',
  '',
  'Keep labels short. Do not give every node equal emphasis; at most one or two elements should be focal.',
  '',
  'Do not try to control renderer layout, themes, CSS classes, or Pele-only syntax. Write clear structure — direction, subgraphs, short labels — and leave layout to Mermaid and Pele.',
].join('\n');

let state = null;
const listeners = new Set();

function readStored() {
  try {
    const v = localStorage.getItem(CRAFT_KEY);
    return typeof v === 'string' ? v : '';
  } catch (_) { return ''; }
}

function snapshot() {
  if (state === null) state = readStored() || DEFAULT_CRAFT_PROMPT;
  return state;
}

function commit(next) {
  state = next;
  for (const l of listeners) l();
}

function subscribe(l) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Current style layer as sent to the model — plain getter so every send
 *  reads the live value, never a snapshot captured at mount. */
export function getCraftPrompt() {
  const t = snapshot();
  return t.trim() ? t : DEFAULT_CRAFT_PROMPT;
}

/** Persist on edit, same immediacy as Base URL / Model. */
export function setCraftPrompt(text) {
  const next = String(text ?? '');
  try { localStorage.setItem(CRAFT_KEY, next); } catch (_) { /* private mode */ }
  commit(next);
}

/** 「恢复默认」: reset the editor to the default draft and persist that. */
export function resetCraftPrompt() {
  setCraftPrompt(DEFAULT_CRAFT_PROMPT);
}

/** Live style layer for the settings dialog. */
export function useCraftPrompt() {
  const text = useSyncExternalStore(subscribe, snapshot);
  const setText = useCallback((t) => setCraftPrompt(t), []);
  const reset = useCallback(() => resetCraftPrompt(), []);
  return { text, setText, reset };
}
