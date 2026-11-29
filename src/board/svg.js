/** Standalone Pele markup for the Board's reserved image layer: the themed
 *  render inlined against the focused body (a data-URL <img> gets no cascade),
 *  with fixed pixel size and no C4 highlight — same treatment as exports. */
import { parseSvgMarkup, peleStyleVars } from '../export.js';

export function standaloneSvg(markup, scopeEl) {
  const svg = parseSvgMarkup(markup);
  if (!svg) return null;
  const viewBox = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
  const [, , w, h] = viewBox.length === 4 && viewBox.every(Number.isFinite)
    ? viewBox
    : [0, 0, parseFloat(svg.getAttribute('width')) || 0, parseFloat(svg.getAttribute('height')) || 0];
  for (const [name, value] of Object.entries(peleStyleVars(markup, scopeEl))) {
    svg.style.setProperty(name, value);
  }
  svg.style.removeProperty('max-width');
  svg.style.removeProperty('height');
  svg.setAttribute('width', w);
  svg.setAttribute('height', h);
  svg.querySelectorAll('.c4-selected').forEach((el) => el.classList.remove('c4-selected'));
  svg.classList.remove('c4-selected');
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  return {
    markup: new XMLSerializer().serializeToString(svg),
    width: w || 800,
    height: h || 600,
  };
}
