import { LuEraser as Eraser, LuRotateCcw as RotateCcw } from 'react-icons/lu';
import { Dialog, IconButton } from './ui.jsx';
import { useAiSettings } from '../ai/useAiSettings.js';
import { CONTRACT_PROMPT } from '../ai/prompt.js';
import { useCraftPrompt } from '../ai/craftPrompt.js';

/** Product-level AI settings (top bar): one key / base URL / model shared by
 *  every AI feature. Storage and the memory-only-key rule live in ai/settings.js.
 *  Below the connection fields: the read-only chat contract and the editable
 *  style layer (ai/craftPrompt.js) that buildMessages composes into the system
 *  prompt — palette generation stays independent of both. */
export default function AiSettingsDialog({ onClose }) {
  const { apiKey, baseUrl, model, remember, updateSettings, changeKey, wipeKey } = useAiSettings();
  const { text: craftText, setText: setCraft, reset: resetCraft } = useCraftPrompt();
  return (
    <Dialog title="AI settings" onClose={onClose}>
      <div className="ai-chat-settings ai-settings-dialog">
        <label>
          <span>API key</span>
          <span className="ai-key-row">
            <input
              type="password" value={apiKey} spellCheck="false" autoComplete="off"
              placeholder="sk-…" aria-label="API key"
              onChange={(e) => changeKey(e.target.value)}
            />
            <IconButton Icon={Eraser} label="Clear API key" className="tiny" onClick={() => changeKey('')} />
          </span>
        </label>
        <label className="ai-check">
          <input
            type="checkbox" checked={remember}
            onChange={(e) => updateSettings({ remember: e.target.checked })}
          />
          <span>记住这台设备 <small>(otherwise the key is forgotten on reload)</small></span>
        </label>
        <label>
          <span>Base URL</span>
          <input
            type="text" value={baseUrl} spellCheck="false"
            aria-label="Base URL"
            onChange={(e) => updateSettings({ baseUrl: e.target.value })}
          />
        </label>
        <label>
          <span>Model</span>
          <input
            type="text" value={model} spellCheck="false"
            aria-label="Model"
            onChange={(e) => updateSettings({ model: e.target.value })}
          />
        </label>
        <button type="button" className="btn ai-clear-key-btn" onClick={wipeKey}>
          Clear key
        </button>
        <div className="ai-prompt-field">
          <span>System contract <small>(read-only, shared by every chat send)</small></span>
          <pre className="ai-contract-text" aria-label="System contract (read-only)">{CONTRACT_PROMPT}</pre>
        </div>
        <div className="ai-prompt-field">
          <span className="ai-prompt-head">
            Drawing rules 画图规则 <small>(style layer of the chat prompt)</small>
            <button
              type="button" className="btn ai-craft-reset-btn"
              aria-label="Restore default drawing rules" onClick={resetCraft}
            >
              <RotateCcw size={12} aria-hidden="true" /> 恢复默认
            </button>
          </span>
          <textarea
            className="ai-craft-text" aria-label="Drawing rules prompt"
            value={craftText} spellCheck="false"
            onChange={(e) => setCraft(e.target.value)}
          />
        </div>
        <p className="ai-chat-note">
          This app has no backend: your key is sent only to the base URL above,
          straight from this browser, and is forgotten on reload unless remembered.
        </p>
      </div>
    </Dialog>
  );
}
