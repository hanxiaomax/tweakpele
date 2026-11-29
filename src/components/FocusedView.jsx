import { useEffect, useRef, useState } from 'react';
import {
  LuPencil as Pencil, LuCopy as Copy, LuTrash2 as Trash2,
  LuChevronLeft as ChevronLeft, LuChevronRight as ChevronRight,
  LuMinimize2 as Minimize2, LuMaximize as Maximize,
  LuEllipsisVertical as EllipsisVertical,
  LuDownload as Download, LuLink as Link, LuRotateCcw as RotateCcw,
  LuClipboardCopy as ClipboardCopy, LuSparkles as Sparkles,
} from 'react-icons/lu';
import PeleHost from './PeleHost.jsx';
import AiChatPanel from './AiChatPanel.jsx';
import BoardView from '../board/BoardView.jsx';
import C4StylePanel from './C4StylePanel.jsx';
import CommentPins from './CommentPins.jsx';
import DiagramTypePanel from './DiagramTypePanel.jsx';
import { DiagramAltBody, DiagramViewSwitch, useDiagramViews } from './DiagramViews.jsx';
import EditorSidebar from './EditorSidebar.jsx';
import { IconButton, MenuButton } from './ui.jsx';
import { exportDiagram, parseSvgMarkup, peleStyleVars, slugify } from '../export.js';
import { loadComments, saveComments } from '../ai/comments.js';
import { attachBoardSelection } from '../board/service.js';
import { clamp, detectDiagramType } from '../lib.js';
import { hasTypeSpecificFields, mergeDiagramVars } from '../diagramOverrides.js';
import { isC4Source, parseC4Model, selectionFromSvgTarget, applySelectionHighlight } from '../c4.js';

const WHEEL_STEP = 90;
const SIDEBAR_MIN = 260;

/**
 * Expand a diagram inside the current view (same UI for click-focus and gallery 1×1).
 * With `sidebarOpen`, an EditorSidebar sits to the left of the body (resizable splitter).
 */
export default function FocusedView({
  diagram, options, index, total, slideDir = 0,
  onClose, onPrev, onNext, onDuplicate, onDelete, onMenu,
  onChangeSource, onChangeTitle, onResetSource, onCopySource, onCopyMermaidSource,
  notify, onRenderFeedback,
  onCopyShareLink, onDownloadSnapshot,
  vars, styleApi,
  mermaidLayout, onMermaidLayoutChange,
  sidebarOpen = false, onToggleSidebar,
  split, onSplitChange,
  /** When set, Ctrl+wheel adjusts gallery column density (1×1 ↔ grid). */
  onCtrlWheelCols,
  /** Plain wheel steps prev/next only in gallery 1×1 (Pele keeps wheel zoom otherwise). */
  enableSlideWheel = false,
}) {
  const ctlRef = useRef(null);
  const bodyRef = useRef(null);
  const rootRef = useRef(null);
  const mainRef = useRef(null);
  const slideAcc = useRef(0);
  const colsAcc = useRef(0);
  const [c4Sel, setC4Sel] = useState(null);
  const [status, setStatus] = useState(null);   // { info } | { error }
  const [aiOpen, setAiOpen] = useState(false);
  // AI context: canvas comment pins + pending editor selections (lifted so they
  // survive the panel unmounting; comments are browser-local per diagram id).
  const [pinTool, setPinTool] = useState(false);
  const [comments, setComments] = useState(() => loadComments(diagram.id));
  const [excerpts, setExcerpts] = useState([]);
  // Board 「加入对话」 chip: a snapshot of the Board selection at attach time
  const [boardSel, setBoardSel] = useState(null);
  const c4 = isC4Source(diagram.source);
  // Same vars as the copy/download paths: global toolbox + per-diagram overrides.
  const themeVars = mergeDiagramVars(vars, styleApi?.overrides?.[diagram.id]?.vars);
  // Pele / Mermaid / SVG / Compare switch; only the Pele view keeps the full interactions below.
  const { view, setView, peleSvg, setPeleSvg, stock, tone, copySvg, compat, setCompat, bodyTone } =
    useDiagramViews({ source: diagram.source, bg: vars?.['--pele-bg'], surface: vars?.['--pele-surface'], notify, resetKey: diagram.id, themeVars, options, layout: mermaidLayout });

  useEffect(() => { setC4Sel(null); }, [diagram.id]);

  // switching diagrams: load that diagram's comments, drop stale editor excerpts
  useEffect(() => {
    setComments(loadComments(diagram.id));
    setExcerpts([]);
    setBoardSel(null);
  }, [diagram.id]);

  // The pin tool only places pins while the panel is open on the Pele view.
  useEffect(() => {
    if (!aiOpen || view !== 'pele') setPinTool(false);
  }, [aiOpen, view]);

  useEffect(() => {
    if (!c4) return;
    const root = bodyRef.current;
    if (!root) return;
    const t = requestAnimationFrame(() => applySelectionHighlight(root, c4Sel));
    return () => cancelAnimationFrame(t);
  }, [c4, c4Sel, diagram.source]);

  // Plain wheel → prev/next slide; Ctrl+wheel → gallery density (when provided).
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      if (e.ctrlKey && e.target.closest?.('.editor-sidebar, .ai-chat-panel')) { e.preventDefault(); return; }
      if (e.target.closest && e.target.closest('input, textarea, select, button, a, .editor-sidebar, .ai-chat-panel, .diagram-style-panel, .c4-style-panel, .pele-zoom, .board-root, .tl-container')) {
        // Still allow Ctrl+wheel density over chrome except form fields / sidebar / AI panel / Board (tldraw owns its wheel)
        if (!(e.ctrlKey && onCtrlWheelCols) || e.target.closest('input, textarea, select, .editor-sidebar, .ai-chat-panel, .board-root, .tl-container')) return;
      }
      const dy = e.deltaY;
      if (!dy) return;

      if (e.ctrlKey && onCtrlWheelCols) {
        e.preventDefault();
        e.stopPropagation();
        colsAcc.current += dy;
        while (colsAcc.current <= -WHEEL_STEP) {
          colsAcc.current += WHEEL_STEP;
          onCtrlWheelCols(-1);
        }
        while (colsAcc.current >= WHEEL_STEP) {
          colsAcc.current -= WHEEL_STEP;
          onCtrlWheelCols(1);
        }
        return;
      }

      // Plain wheel → slides only in gallery 1×1; otherwise leave wheel to Pele zoom.
      if (!enableSlideWheel) return;
      if (Math.abs(dy) < 8) return;
      e.preventDefault();
      e.stopPropagation();
      slideAcc.current += dy;
      while (slideAcc.current <= -WHEEL_STEP) {
        slideAcc.current += WHEEL_STEP;
        onPrev();
      }
      while (slideAcc.current >= WHEEL_STEP) {
        slideAcc.current -= WHEEL_STEP;
        onNext();
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false, capture: true });
    return () => el.removeEventListener('wheel', onWheel, { capture: true });
  }, [onPrev, onNext, onCtrlWheelCols, enableSlideWheel]);

  // Sidebar width splitter (wide screens only — narrow screens stack via CSS).
  const startSidebarDrag = (e) => {
    if (!window.matchMedia('(min-width: 761px)').matches) return;
    e.preventDefault();
    const el = mainRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    document.body.classList.add('dragging-split');
    const move = (ev) => {
      onSplitChange(Math.round(clamp(ev.clientX - rect.left, SIDEBAR_MIN, rect.width * 0.6)));
    };
    const up = () => {
      document.body.classList.remove('dragging-split');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  // Comment persistence: renumber on save; stays in tweakpele.ai.comments.v1 only.
  const updateComments = (next) => {
    const clean = saveComments(diagram.id, next);
    setComments(clean);
  };
  const addComment = (nx, ny, nearby, text) =>
    updateComments([...comments, { nx, ny, nearby, text }]);
  const updateComment = (id, text) =>
    updateComments(comments.map((c) => (c.id === id ? { ...c, text } : c)));
  const deleteComment = (id) =>
    updateComments(comments.filter((c) => c.id !== id));

  // 「加入对话」 from the editor: attach the excerpt and make sure the panel is open.
  const attachExcerpt = (x) => {
    setExcerpts((prev) => (prev.some((p) => p.start === x.start && p.end === x.end) ? prev : [...prev, x]));
    setAiOpen(true);
  };

  // 「加入对话」 from the Board: snapshot the current selection as a chip.
  const attachBoard = () => {
    const ctx = attachBoardSelection();
    if (!ctx) { notify('Select shapes on the Board first'); return; }
    setBoardSel(ctx);
    setAiOpen(true);
  };

  const onBodyClick = (e) => {
    if (pinTool && aiOpen && view === 'pele') return; // pin placement owns clicks while the tool is on
    if (!c4 || !onChangeSource) return;
    if (e.target.closest && e.target.closest('.pele-zoom, button, a, .c4-style-panel, .diagram-style-panel')) return;
    const model = parseC4Model(diagram.source);
    const sel = selectionFromSvgTarget(e.target, model);
    if (sel) {
      e.preventDefault();
      e.stopPropagation();
      setC4Sel(sel);
    }
  };

  // Always export the stored Pele markup (works in every view); vars come from the themed body.
  const runExport = (format, background) => {
    const svg = parseSvgMarkup(peleSvg);
    if (!svg) { notify('Nothing to export'); return; }
    exportDiagram(svg, {
      format, background, filename: slugify(diagram.title),
      vars: peleStyleVars(peleSvg, bodyRef.current),
    })
      .then((name) => notify(`Exported ${name}`))
      .catch(() => notify('Export failed'));
  };

  const slideClass = slideDir > 0 ? ' slide-next' : slideDir < 0 ? ' slide-prev' : '';

  return (
    <article
      ref={rootRef}
      className={'focused-view' + slideClass}
      aria-label={`Focused diagram: ${diagram.title}`}
      data-card={diagram.id}
      onContextMenu={(e) => {
        if (!onMenu) return;
        e.preventDefault();
        e.stopPropagation();
        onMenu(e, diagram);
      }}
    >
      <header className="focused-view-title">
        <b>{diagram.title}</b>
        <code>{diagram.keyword || ''}</code>
        <DiagramViewSwitch view={view} onChange={setView} tone={tone} />
        <span className="tool-sep" aria-hidden="true" />
        <span className="focused-view-actions">
          <IconButton Icon={ChevronLeft} label="Previous diagram" onClick={onPrev} disabled={total <= 1} />
          <IconButton Icon={ChevronRight} label="Next diagram" onClick={onNext} disabled={total <= 1} />
          <span className="focused-view-count">{index + 1} / {total}</span>
          <IconButton Icon={Pencil} label={`Edit ${diagram.title} (toggle sidebar)`} pressed={sidebarOpen}
            onClick={onToggleSidebar} />
          <IconButton Icon={Sparkles} label="AI chat (toggle panel)" pressed={aiOpen}
            onClick={() => setAiOpen((v) => !v)} />
          <MenuButton Icon={EllipsisVertical} label="Copy, export, and diagram actions" items={() => [
            { label: 'Copy Mermaid source', Icon: Copy, onClick: () => onCopySource(diagram) },
            { label: 'Copy source with Mermaid theme', Icon: ClipboardCopy, onClick: () => onCopyMermaidSource?.(diagram) },
            { label: 'Copy SVG', Icon: Copy, disabled: !peleSvg, onClick: copySvg },
            { sep: true },
            { label: 'Download PNG', Icon: Download, onClick: () => runExport('png', true) },
            { label: 'Download PNG (transparent)', Icon: Download, onClick: () => runExport('png', false) },
            { label: 'Download SVG', Icon: Download, onClick: () => runExport('svg', true) },
            { label: 'Download SVG (transparent)', Icon: Download, onClick: () => runExport('svg', false) },
            { sep: true },
            { label: 'Copy share link', Icon: Link, onClick: () => onCopyShareLink?.() },
            { label: 'Download snapshot', Icon: Download, onClick: () => onDownloadSnapshot?.() },
            { sep: true },
            { label: 'Reset source to original', Icon: RotateCcw, disabled: diagram.source === diagram.original,
              onClick: () => { onResetSource(diagram.id); notify('Source reset'); } },
            { label: 'Reset Pele zoom', Icon: Maximize, disabled: view !== 'pele',
              onClick: () => { try { ctlRef.current?.zoom?.reset(); } catch (_) { /* ignore */ } } },
            { label: `Duplicate ${diagram.title}`, Icon: Copy, onClick: () => onDuplicate(diagram.id) },
            { label: `Delete ${diagram.title}`, Icon: Trash2, danger: true, onClick: () => onDelete(diagram.id) },
          ]} />
          <IconButton Icon={Minimize2} label="Exit focus (Esc / F)" onClick={onClose} />
        </span>
      </header>
      <div
        ref={mainRef}
        className={'focused-view-main' + (sidebarOpen ? ' with-sidebar' : '') + (aiOpen ? ' with-ai' : '')}
        style={sidebarOpen && split ? { '--sidebar-w': `${split}px` } : undefined}
      >
        {sidebarOpen && (
          <>
            <EditorSidebar
              diagram={diagram}
              status={status}
              onClose={onToggleSidebar}
              onChangeTitle={onChangeTitle}
              onChangeSource={onChangeSource}
              onAttachSelection={attachExcerpt}
            />
            <div
              className="splitter sidebar-splitter" role="separator" aria-orientation="vertical"
              title="Drag to resize · double-click to reset"
              onPointerDown={startSidebarDrag}
              onDoubleClick={() => onSplitChange(380)}
            />
          </>
        )}
        <div
          className={'focused-view-body' + (c4 && view === 'pele' ? ' c4-interactive' : '')
            + (pinTool && aiOpen && view === 'pele' ? ' pin-tool' : '')}
          ref={bodyRef}
          data-view={view}
          title={c4
            ? 'Click a C4 shape or arrow to edit style · wheel: prev/next · Ctrl+wheel: grid density · Pele pinch / +/− zoom'
            : 'Wheel: prev/next slide · Ctrl+wheel: grid density · Pele pinch / +/− overlay to zoom'}
          onClick={onBodyClick}
          style={styleApi?.varsStyleFor?.(diagram.id)}
        >
          {view === 'pele' && (
            <>
              <PeleHost
                source={diagram.source}
                options={options}
                bindController={(c) => { ctlRef.current = c; }}
                onResult={(r) => {
                  const info = `${r.mermaidType} · ${Math.round(r.width)}×${Math.round(r.height)} px`;
                  setStatus({ info });
                  onRenderFeedback?.({
                    ok: true, diagramId: diagram.id, info,
                    mermaidType: r.mermaidType, width: r.width, height: r.height,
                  });
                  setPeleSvg(r.svg);
                  // re-apply highlight after Pele redraw
                  requestAnimationFrame(() => applySelectionHighlight(bodyRef.current, c4Sel));
                }}
                onError={(e) => {
                  const error = String(e && e.message ? e.message : e);
                  setStatus({ error });
                  onRenderFeedback?.({ ok: false, diagramId: diagram.id, error });
                }}
              />
              {c4 && onChangeSource && (
                <C4StylePanel
                  compact
                  source={diagram.source}
                  selection={c4Sel}
                  onSelect={setC4Sel}
                  onChangeSource={(next) => onChangeSource(diagram.id, next)}
                  vars={vars}
                />
              )}
              {!c4 && styleApi && (() => {
                const type = detectDiagramType(diagram.source, diagram.keyword);
                if (!type || !hasTypeSpecificFields(type)) return null;
                return (
                  <DiagramTypePanel
                    compact
                    diagramType={type}
                    globalVars={styleApi.globalVars}
                    globalOptVals={styleApi.globalOptVals}
                    override={styleApi.overrides[diagram.id]}
                    onChangeOpt={(optId, v) => styleApi.setOpt(diagram.id, optId, v)}
                    onChangeVar={(name, v) => styleApi.setVar(diagram.id, name, v)}
                    onResetAll={() => styleApi.resetAll(diagram.id)}
                  />
                );
              })()}
            </>
          )}
          {aiOpen && view === 'pele' && (
            <CommentPins
              key={diagram.id}
              bodyRef={bodyRef}
              comments={comments}
              pinTool={pinTool}
              onAdd={addComment}
              onUpdate={updateComment}
              onDelete={deleteComment}
            />
          )}
          {view === 'board' && (
            <>
              {/* Off-screen host with a real layout size keeps `peleSvg` fresh
                  (source/theme edits while on Board) without capturing input. */}
              <div className="board-pele-hidden" aria-hidden="true">
                <PeleHost source={diagram.source} options={options} onResult={(r) => setPeleSvg(r.svg)} />
              </div>
              <BoardView
                diagram={diagram}
                peleSvg={peleSvg}
                themeScopeRef={bodyRef}
                notify={notify}
                onAttachSelection={attachBoard}
              />
            </>
          )}
          {view !== 'pele' && view !== 'board' && (
            <DiagramAltBody
              view={view}
              source={diagram.source}
              options={options}
              peleSvg={peleSvg}
              onPeleSvg={setPeleSvg}
              stock={stock}
              compat={compat}
              onToggleCompat={() => {
                if (compat) onMermaidLayoutChange?.('elk'); // no hidden dagre choice in exports
                setCompat(!compat);
              }}
              layout={mermaidLayout}
              onLayoutChange={onMermaidLayoutChange}
              bodyTone={bodyTone}
            />
          )}
        </div>
        {aiOpen && (
          <AiChatPanel
            diagram={diagram}
            notify={notify}
            onChangeSource={onChangeSource}
            onClose={() => setAiOpen(false)}
            pinTool={pinTool}
            onPinToolChange={setPinTool}
            pinToolEnabled={view === 'pele'}
            comments={comments}
            onUpdateComment={updateComment}
            onDeleteComment={deleteComment}
            excerpts={excerpts}
            onExcerptsChange={setExcerpts}
            view={view}
            boardSelection={boardSel}
            onBoardSelectionChange={setBoardSel}
          />
        )}
      </div>
    </article>
  );
}
