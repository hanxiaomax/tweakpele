/** Board view shell — stays in the main bundle (license gate, notice, dynamic
 *  import); the <Tldraw> editor itself lives in the lazily imported
 *  BoardEditor chunk so Pele-first visits never download tldraw. */
import { Suspense, lazy, useEffect, useState } from 'react';
import { TLDRAW_LICENSE_KEY, shouldMountTldraw } from './license.js';

const BoardEditor = lazy(() => import('./BoardEditor.jsx'));

/**
 * Spatial whiteboard around the current diagram (fifth view). The Pele SVG is
 * placed one-way as a locked reserved layer; Mermaid source stays the only
 * source of truth and Board content is never written back into it.
 */
export default function BoardView(props) {
  // Test hook (non-secret): force the unlicensed-production notice anywhere.
  const [gateOverride, setGateOverride] = useState(false);
  useEffect(() => {
    const hook = window.__tweakpeleBoard || (window.__tweakpeleBoard = {});
    hook.setLicenseGateOverride = (v) => setGateOverride(!!v);
    return () => { hook.setLicenseGateOverride = undefined; };
  }, []);

  const allowed = !gateOverride && shouldMountTldraw({
    licenseKey: TLDRAW_LICENSE_KEY,
    protocol: typeof location !== 'undefined' ? location.protocol : 'https:',
    hostname: typeof location !== 'undefined' ? location.hostname : '',
    nodeEnv: process.env.NODE_ENV,
  });

  if (!allowed) {
    return (
      <div className="board-root board-gate" role="note" aria-label="tldraw license notice">
        <b>Board needs a tldraw production license for this domain</b>
        <p>
          The tldraw SDK is not MIT-licensed. Development builds and localhost run without a
          key, but a production HTTPS deployment (like this one) needs its own
          {' '}<a href="https://tldraw.dev/community/license" target="_blank" rel="noreferrer">Hobby license</a>.
          Until a key is configured, the Board editor stays unloaded — the Pele, Mermaid,
          SVG, and Compare views are unaffected, and this notice stays in place.
        </p>
        <p>
          Self-hosting tweakpele? Downstream deployments need their own tldraw key for their
          production domain.
        </p>
      </div>
    );
  }

  return (
    <div className="board-root">
      <Suspense fallback={<div className="board-loading">Loading Board…</div>}>
        <BoardEditor {...props} />
      </Suspense>
    </div>
  );
}
