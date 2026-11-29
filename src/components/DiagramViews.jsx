/** The Pele playground's output switch (Pele / Mermaid / SVG / Compare) for a single diagram. */
import { useEffect, useState } from 'react';
import {
  LuSwatchBook as SwatchBook, LuNetwork as Network, LuGitFork as GitFork,
} from 'react-icons/lu';
import PeleHost from './PeleHost.jsx';
import { copyText } from '../lib.js';
import { renderStockMermaid } from '../stockMermaid.js';
import { isDarkBackground, isDarkComposite, mermaidConfig } from '../mermaidConfig.js';

// The view names are unrecognizable as pictograms, so the words are the icons.
const VIEWS = [
  ['pele', 'Pele', 'Pele view'],
  ['mermaid', 'Mermaid', 'Mermaid view'],
  ['svg', 'SVG', 'SVG source view'],
  ['compare', 'Compare', 'Compare Pele and Mermaid'],
  ['board', 'Board', 'Board view'],
];
const LAYOUTS = [
  ['elk', Network, 'ELK layout (ignores curve, nodeSpacing and rankSpacing)'],
  ['dagre', GitFork, 'dagre layout (applies curve, nodeSpacing and rankSpacing)'],
];

/** View + Pele SVG state for one diagram; resets when the diagram (resetKey) changes. */
export function useDiagramViews({ source, bg, surface, notify, resetKey, themeVars, options, layout }) {
  const [view, setView] = useState('pele');
  const [peleSvg, setPeleSvg] = useState('');
  const [stock, setStock] = useState({ svg: '', error: '' });
  const [compat, setCompat] = useState(false);
  const needsStock = view === 'mermaid' || view === 'compare';
  // Switch ink follows the focused title bar (surface 92% over bg), not the diagram bg.
  const tone = isDarkComposite(surface || bg, bg) ? 'dark' : 'light';
  // Compare captions / compat toggle sit on the focused body (per-diagram bg when set).
  const bodyBg = themeVars?.['--pele-bg'] || bg;
  const bodyTone = isDarkBackground(bodyBg) ? 'dark' : 'light';

  useEffect(() => {
    setView('pele');
    setPeleSvg('');
    setCompat(false);
  }, [resetKey]);

  // The compatible theme applies in Compare only; the Mermaid-only view stays stock.
  // Stock calls pass only { theme } so leftover themeVariables/themeCSS never leak;
  // the compat config also carries Pele render options Mermaid understands.
  const stockConfig = view === 'compare' && compat
    ? mermaidConfig(themeVars || {}, options, layout || 'elk')
    : { theme: isDarkBackground(bodyBg) ? 'dark' : 'default' };
  const stockConfigKey = JSON.stringify(stockConfig);

  // Stock Mermaid is only loaded on first switch away from Pele.
  useEffect(() => {
    if (!needsStock) return;
    let cancelled = false;
    setStock({ svg: '', error: '' });
    renderStockMermaid(source, JSON.parse(stockConfigKey))
      .then((svg) => { if (!cancelled) setStock({ svg, error: '' }); })
      .catch((err) => { if (!cancelled) setStock({ svg: '', error: err?.message || String(err) }); });
    return () => { cancelled = true; };
  }, [needsStock, source, stockConfigKey]);

  const copySvg = async () => {
    const ok = await copyText(peleSvg);
    notify(ok ? 'Copied SVG' : 'Copy failed');
  };

  return { view, setView, peleSvg, setPeleSvg, stock, tone, copySvg, compat, setCompat, bodyTone };
}

/** Typographic segmented view buttons (Copy SVG lives in the focused-title overflow menu). */
export function DiagramViewSwitch({ view, onChange, tone }) {
  return (
    <div className="diagram-views-bar" data-tone={tone}>
      <div className="diagram-views" role="group" aria-label="Output view">
        {VIEWS.map(([v, text, label]) => (
          <button key={v} type="button" aria-pressed={view === v} title={label} aria-label={label}
            onClick={() => onChange(v)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

/** The non-Pele panes; the Pele pane stays in the host view so its interactions are untouched. */
export function DiagramAltBody({ view, source, options, peleSvg, onPeleSvg, stock, compat, onToggleCompat, layout, onLayoutChange, bodyTone }) {
  if (view === 'pele' || view === 'board') return null;

  const mermaidBody = stock.error
    ? <div className="diagram-view-error">{stock.error}</div>
    : stock.svg
      ? <div className="diagram-mermaid" dangerouslySetInnerHTML={{ __html: stock.svg }} />
      : <div>Loading Mermaid…</div>;

  if (view === 'mermaid') return mermaidBody;
  if (view === 'svg') return <pre className="diagram-svg"><code>{peleSvg}</code></pre>;

  return (
    <div className="diagram-compare" data-tone={bodyTone}>
      <figure>
        <figcaption>Pele</figcaption>
        <PeleHost source={source} options={options} onResult={(r) => onPeleSvg(r.svg)} />
      </figure>
      <figure>
        <figcaption>
          <span>Mermaid</span>
          <button
            type="button"
            className="diagram-compat-toggle"
            aria-pressed={compat}
            aria-label="Apply tweakpele's Mermaid-compatible theme"
            title="Apply tweakpele's Mermaid-compatible theme"
            onClick={onToggleCompat}
          ><SwatchBook aria-hidden="true" focusable="false" /></button>
          {compat && (
            <div className="diagram-layout-toggle" role="group" aria-label="Mermaid layout engine">
              {LAYOUTS.map(([v, Icon, label]) => (
                <button key={v} type="button" aria-pressed={layout === v} title={label} aria-label={label}
                  onClick={() => onLayoutChange?.(v)}>
                  <Icon aria-hidden="true" focusable="false" />
                </button>
              ))}
            </div>
          )}
        </figcaption>
        {mermaidBody}
      </figure>
    </div>
  );
}
