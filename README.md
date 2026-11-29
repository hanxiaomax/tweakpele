# tweakpele

Pele theme & render playground (React + esbuild).

## Focused diagram view

The **focused diagram view** (click a gallery card, or gallery 1×1) has the Pele playground's Pele / Mermaid / SVG / Compare / Board switch and **Copy SVG** (copies the Pele output). Compare has a **Compatible theme** toggle on the Mermaid side (off by default; uses the exported mermaid.config.json theme). The compatible theme and the Mermaid exports (mermaid.config.json, Mermaid frontmatter, Copy source with Mermaid theme) also carry Pele render options that Mermaid 12.1.0 has under the same name (flowchart curve / spacing / wrapping, per-diagram sizes, `fontSize`); options without a Mermaid equivalent (padding, maxWidth, responsive, autoDirection, directionBreakpoint, monospace, now, zoom, treemap) are skipped. With the compatible theme on, an **ELK / dagre** switch picks the Mermaid layout engine: ELK (Mermaid's default) ignores curve, nodeSpacing and rankSpacing; dagre applies them. The Mermaid exports add `layout: dagre` only while dagre is picked. Layouts are similar, not identical, because the layout engines differ. Mermaid and Compare load stock Mermaid 12.1.0 from jsDelivr on first use (needs network). Zoom, C4 selection, and the style panels stay on the Pele view; the other views are read-only.

The fifth view, **Board**, is a local whiteboard (tldraw) around the current diagram: the current Pele render is placed one-way as a locked layer (refreshed when the source or theme changes, never written back into Mermaid), with your annotations around it. Board is not a replacement for Pele/Mermaid — export, copy, and compare still work on the Pele markup. Board documents are stored per diagram in this browser (`tweakpele.board.v1`), like comments. The tldraw SDK is **not MIT-licensed** (see https://tldraw.dev/community/license): this repository stays MIT, but the tldraw dependency remains under its original license, and downstream self-hosters need their own production key. Development builds and localhost run without a key; production HTTPS on a public host shows a notice instead of the editor until a key is configured.

## Preview Markdown

The **Markdown preview** button in the top bar (or `#/md`) opens a local `.md` file by file picker or drag-and-drop. Prose renders as HTML; every ` ```mermaid ` block renders with the current tweakpele theme and follows the toolbox live. The image lines `tweakpele render` inserts are hidden, since the live diagram replaces them. The last opened file is kept in the browser across reloads.

## Render Markdown diagrams

Render the ` ```mermaid ` blocks of local Markdown files to standalone SVGs with your tweakpele theme, so docs viewed in VS Code or plain Markdown look exactly like tweakpele:

```
tweakpele render <files or dirs...> --theme <theme.tweakpele.json> [--out-dir diagrams] [--transparent] [--check] [--chrome <path>]
```

Without cloning: `npx github:hanxiaomax/tweakpele render docs --theme theme.tweakpele.json`. In a clone: `node cli/tweakpele.mjs render ...`.

- Get the theme file from the app: the **Download theme file** button in tweakpele's top bar.
- Each diagram is written to `<out-dir>/<hash>.svg` (relative to the Markdown file) and an image line `![](diagrams/<hash>.svg)` is inserted right after the block.
- Diagrams are rendered in your installed Chrome (or Edge) so text is measured with real fonts, exactly like tweakpele. Use `--chrome <path>` or `TWEAKPELE_CHROME` for another binary; with no browser it falls back to Pele in Node, where text widths are estimated.
- The code block stays in place, so GitHub and Mermaid viewers still see the source. Re-running only rewrites what changed; old SVGs are listed, never deleted.
- `--check` writes nothing and exits 1 when anything would change — handy for CI.

## Bring your own API key

AI settings live in the **top bar** (AI settings icon), not in the chat panel: one API key / base URL / model is shared by every AI feature. The focused diagram view has an **AI chat** panel (sparkles button in the title bar) — describe a diagram to create, or ask for a change to the current one; when a reply contains a Mermaid block, **一键应用** writes it into the editor like a normal edit. The chat system prompt has two layers, both visible in the AI settings dialog: a read-only system contract, and editable drawing rules (the style layer) persisted in this browser (`tweakpele.ai.craft-prompt.v1`); the default drawing rules borrow diagram-design's reduction and type-choice principles. Defaults are base URL `https://api.openai.com/v1` and model `gpt-4o`. The key is held in memory only and forgotten on reload unless **记住这台设备** is checked (then it lives in this browser's localStorage). tweakpele has no backend: the key is sent straight from your browser to the base URL you set and nowhere else. Official APIs often reject direct browser calls (CORS); if requests fail, point the base URL at a CORS-enabled endpoint you trust.

The theme presets grid ends with an **Add** card: create a palette manually from the current colors, or describe a style in one sentence and generate it with AI (same key). Custom palettes are stored in this browser (`tweakpele.custom-palettes.v1`); built-ins cannot be deleted, custom ones can be renamed or deleted. Applying a palette is a normal theme change, so undo works. Snapshots and share links never include the API key, AI settings, threads, the drawing-rules prompt, the custom-palette library, or the Board whiteboard documents — applied colors may appear as ordinary theme vars.

Besides the prompt, you can point the model at exact spots. The panel header has a comment-pin tool: with it on, click the focused **Pele** diagram (pins are Pele-view only, not Mermaid/SVG/Compare/Board) to drop a numbered pin with a short comment — pins stay on their diagram spot through zoom and pan, and can be edited or deleted from the canvas or from the panel's list. In the source editor, selecting Mermaid text shows a contextual **「加入对话」** button that attaches the excerpt (with its line numbers) to the composer as a removable chip; on the Board view, selecting shapes shows the same **「加入对话」** for that canvas selection. Board context is sent with a chat turn only while the Board view is active or a Board selection is attached, and a valid ` ```tweakpele-board ` JSON fence in a reply gets an explicit **「应用到画布」** button (never auto-applied; the reserved diagram layer cannot be deleted or rewritten by the model). Comments live per diagram in this browser's localStorage (`tweakpele.ai.comments.v1`), separate from the key; like the key, settings, threads, drawing-rules prompt, and Board documents, comments and selections are never included in share links, snapshots, or theme exports.

## Development

```
npm install
npm run build   # esbuild bundle
npm run check   # verify diagram overrides
```
