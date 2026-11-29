/** The actual tldraw editor — only loaded via BoardView's dynamic import, so
 *  the tldraw runtime lives in its own chunk and its stylesheet is injected
 *  as a <link> only while this component is mounted. Local/offline only: no
 *  sync store, no persistenceKey, no tldraw.com services. */
import { useEffect, useRef, useState } from 'react';
import { Tldraw } from 'tldraw';
import { RESERVED_ASSET_ID, RESERVED_SHAPE_ID } from './ops.js';
import { applyBoardOpsToEditor, bindBoardEditor, unbindBoardEditor } from './service.js';
import { loadBoard, saveBoard } from './store.js';
import { standaloneSvg } from './svg.js';

const TLDRAW_CSS_HREF = process.env.TLDRAW_CSS_HREF;
const SAVE_DEBOUNCE = 400;

/** Snapshot minus the reserved asset's data URL — the layer is refreshed from
 *  the live Pele render on mount, so boards stay small in localStorage. */
function slimSnapshot(editor) {
  const snap = editor.getSnapshot();
  const asset = snap?.document?.store?.[RESERVED_ASSET_ID];
  if (!asset) return snap;
  return {
    ...snap,
    document: {
      ...snap.document,
      store: {
        ...snap.document.store,
        [RESERVED_ASSET_ID]: { ...asset, props: { ...asset.props, src: null } },
      },
    },
  };
}

function upsertAsset(editor, src, { width, height }) {
  const props = {
    src, w: width, h: height, name: 'diagram.svg',
    mimeType: 'image/svg+xml', isAnimated: false,
  };
  if (editor.getAsset(RESERVED_ASSET_ID)) {
    editor.updateAssets([{ id: RESERVED_ASSET_ID, type: 'image', props }]);
  } else {
    editor.createAssets([{ id: RESERVED_ASSET_ID, typeName: 'asset', type: 'image', props, meta: {} }]);
  }
}

/** Center the reserved layer in the current viewport, capped to 80% of it. */
function placeReserved(editor, stand) {
  const vp = editor.getViewportPageBounds();
  const scale = Math.min(1, (vp.width * 0.8) / stand.width, (vp.height * 0.8) / stand.height);
  const w = Math.max(1, Math.round(stand.width * scale));
  const h = Math.max(1, Math.round(stand.height * scale));
  editor.createShape({
    id: RESERVED_SHAPE_ID,
    type: 'image',
    x: Math.round(vp.x + (vp.width - w) / 2),
    y: Math.round(vp.y + (vp.height - h) / 2),
    isLocked: true,
    props: { assetId: RESERVED_ASSET_ID, w, h, altText: 'Current diagram (Pele render)' },
  });
}

export default function BoardEditor({ diagram, peleSvg, themeScopeRef, notify, onAttachSelection }) {
  const editorRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [hasReserved, setHasReserved] = useState(false);
  const [selCount, setSelCount] = useState(0);
  const peleRef = useRef(peleSvg);
  peleRef.current = peleSvg;
  const lastSrcRef = useRef(null);
  const userAdjustedRef = useRef(false);
  const internalRef = useRef(false);

  // tldraw.css loads only while a Board editor exists; removed on unmount.
  useEffect(() => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = TLDRAW_CSS_HREF;
    document.head.appendChild(link);
    return () => link.remove();
  }, []);

  useEffect(() => () => unbindBoardEditor(editorRef.current), []);

  const refresh = (svg, { force = false, allowPlace = true } = {}) => {
    const editor = editorRef.current;
    if (!editor || !svg) return;
    const stand = standaloneSvg(svg, themeScopeRef?.current);
    if (!stand) return;
    const src = `data:image/svg+xml;utf8,${encodeURIComponent(stand.markup)}`;
    if (!force && lastSrcRef.current === src) return;
    lastSrcRef.current = src;
    internalRef.current = true;
    try {
      upsertAsset(editor, src, stand);
      if (!editor.getShape(RESERVED_SHAPE_ID)) {
        if (allowPlace) {
          placeReserved(editor, stand);
          userAdjustedRef.current = false;
        }
      } else if (!userAdjustedRef.current) {
        // intrinsic size changed and the user never moved/resized it — refit
        editor.updateShape({ id: RESERVED_SHAPE_ID, type: 'image', props: { w: stand.width, h: stand.height } });
      }
    } catch (_) { /* fail soft: the old layer stays */ } finally {
      internalRef.current = false;
    }
  };

  const handleMount = (editor) => {
    editorRef.current = editor;

    // The reserved diagram layer can never be deleted from the UI.
    editor.sideEffects.registerBeforeDeleteHandler('shape', (shape) => (
      shape.id === RESERVED_SHAPE_ID ? false : undefined
    ));
    // If the user ever drags/resizes the reserved layer, keep their transform.
    editor.sideEffects.registerAfterChangeHandler('shape', (before, after) => {
      if (internalRef.current || after.id !== RESERVED_SHAPE_ID) return;
      if (before.x !== after.x || before.y !== after.y || before.rotation !== after.rotation
        || before.props?.w !== after.props?.w || before.props?.h !== after.props?.h) {
        userAdjustedRef.current = true;
      }
    });

    const stored = loadBoard(diagram.id);
    if (stored) {
      try { editor.loadSnapshot(stored); } catch (_) { /* start from an empty board */ }
    }

    const sync = () => {
      setHasReserved(!!editor.getShape(RESERVED_SHAPE_ID));
      setSelCount(editor.getSelectedShapeIds().filter((id) => id !== RESERVED_SHAPE_ID).length);
    };
    sync();
    const unlistenSync = editor.store.listen(() => sync());

    const save = () => {
      try { saveBoard(diagram.id, slimSnapshot(editor)); } catch (_) { /* private mode */ }
    };
    let saveTimer = null;
    const unlistenSave = editor.store.listen(() => {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(save, SAVE_DEBOUNCE);
    }, { scope: 'document' });

    // Fresh boards get the reserved layer right away; a stored document that
    // somehow lost it keeps its state — the 重新放置当前图 button re-places it.
    refresh(peleRef.current, { force: true, allowPlace: !stored });

    bindBoardEditor(editor);
    const hook = window.__tweakpeleBoard || (window.__tweakpeleBoard = {});
    hook.getSnapshot = () => slimSnapshot(editor);
    hook.applyOps = (opsOrText) => applyBoardOpsToEditor(opsOrText);
    hook.placeDiagram = () => refresh(peleRef.current, { force: true });
    setReady(true);

    return () => {
      if (saveTimer) {
        clearTimeout(saveTimer);
        save(); // flush a pending debounce so quick view switches never lose edits
      }
      unlistenSync();
      unlistenSave();
      unbindBoardEditor(editor);
      hook.getSnapshot = undefined;
      hook.applyOps = undefined;
      hook.placeDiagram = undefined;
    };
  };

  // Pele SVG / theme-driven re-renders refresh only the reserved layer's asset
  // (plus its size when intrinsic and untouched) — annotations are never wiped.
  useEffect(() => {
    if (ready) refresh(peleSvg);
  }, [peleSvg, ready]);

  // The button only shows while the reserved layer is missing, so this just
  // places it again (never auto-restores mid-gesture).
  const replaceDiagram = () => {
    refresh(peleRef.current, { force: true, allowPlace: true });
    notify?.('当前图已重新放置');
  };

  return (
    <div className="board-editor">
      <Tldraw onMount={handleMount} inferDarkMode={false} />
      {!hasReserved && (
        <button
          type="button" className="btn board-overlay-btn board-replace-btn"
          aria-label="重新放置当前图" title="Place the current diagram on the board again"
          onClick={replaceDiagram}
        >
          重新放置当前图
        </button>
      )}
      {selCount > 0 && onAttachSelection && (
        <button
          type="button" className="btn board-overlay-btn board-attach-btn"
          aria-label="加入对话" title="Attach this Board selection to the AI chat"
          onClick={() => onAttachSelection()}
        >
          加入对话 · {selCount}
        </button>
      )}
    </div>
  );
}
