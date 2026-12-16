/** Liquid Glass chrome for the top bar — used from App.jsx when siteTheme === 'liquid-glass'.
 *  The real components from bilalgursen/liquid-glass (copied verbatim into ./liquid-glass/):
 *  GlassButtonGroup holds the actions in one body of clear glass, GlassButton is the
 *  labelled action, and GlassDropdownMenu / GlassMenu grow that glass into the theme
 *  picker and the export & file menu. Icons come from react-icons via the icon prop /
 *  item children. Under light / dark the app keeps its plain IconButton chrome. */
import {
  LuPanelLeftClose as PanelLeftClose, LuPanelLeftOpen as PanelLeftOpen,
  LuFilePlus2 as FilePlus2, LuLayoutGrid as LayoutGrid, LuInfinity as InfinityIcon,
  LuSun as Sun, LuMoon as Moon, LuDroplets as Droplets,
  LuUndo2 as Undo2, LuRedo2 as Redo2, LuSettings2 as Settings2,
  LuEllipsisVertical as EllipsisVertical,
} from 'react-icons/lu';
import { GlassButton } from './liquid-glass/glass-button';
import {
  GlassButtonGroup, GlassButtonGroupItem, GlassButtonGroupSeparator,
} from './liquid-glass/glass-button-group';
import {
  GlassDropdownMenu, GlassDropdownMenuContent, GlassDropdownMenuTrigger,
} from './liquid-glass/glass-dropdown-menu';
import {
  GlassMenu, GlassMenuContent, GlassMenuItem, GlassMenuRadioGroup,
  GlassMenuRadioItem, GlassMenuSeparator, GlassMenuTrigger,
} from './liquid-glass/glass-menu';
import { GlassStyles } from './liquid-glass/glass-layer';

const THEME_ICONS = { light: Sun, dark: Moon, 'liquid-glass': Droplets };

/** One menu entry of the export & file menu (same shape as App's MenuButton items). */
function MenuEntry({ item }) {
  if (item.sep) return <GlassMenuSeparator />;
  const Icon = item.Icon;
  return (
    <GlassMenuItem destructive={item.danger} onSelect={item.onClick}>
      {Icon ? <Icon aria-hidden="true" focusable="false" /> : null}
      {item.label}
    </GlassMenuItem>
  );
}

/**
 * The top-actions area as liquid glass. Props mirror the actions of the plain
 * IconButton chrome in App.jsx so the two render the same behaviour:
 *  - toolboxCollapsed / onToggleToolbox, showViewToggle / viewMode / onViewModeChange
 *  - siteTheme / onSiteThemeChange ('light' | 'dark' | 'liquid-glass')
 *  - canUndo / canRedo / onUndo / onRedo, onNew,
 *    aiSettingsOpen / onToggleAiSettings, exportItems (array or () => array)
 */
export default function LiquidGlassChrome({
  siteTheme, onSiteThemeChange,
  toolboxCollapsed, onToggleToolbox,
  showViewToggle, viewMode, onViewModeChange,
  canUndo, canRedo, onUndo, onRedo,
  onNew, aiSettingsOpen, onToggleAiSettings,
  exportItems,
}) {
  const ThemeIcon = THEME_ICONS[siteTheme] || Sun;
  const items = typeof exportItems === 'function' ? exportItems() : exportItems;
  const viewIcon = viewMode === 'gallery' ? InfinityIcon : LayoutGrid;
  const ViewIcon = viewIcon;
  return (
    <span className="top-actions liquid-glass-actions">
      {/* GLASS_CSS once (the glass layers also hoist it; React 19 dedupes). */}
      <GlassStyles />
      <GlassDropdownMenu>
        <GlassButtonGroup material="clear" size="sm" aria-label="Top actions">
          <GlassButtonGroupItem
            aria-label={toolboxCollapsed ? 'Show toolbox (T)' : 'Hide toolbox (T)'}
            aria-expanded={!toolboxCollapsed}
            onClick={onToggleToolbox}
          >
            {toolboxCollapsed ? <PanelLeftOpen aria-hidden="true" /> : <PanelLeftClose aria-hidden="true" />}
          </GlassButtonGroupItem>
          {/* the group's glass grows into the theme picker */}
          <GlassDropdownMenuTrigger asChild>
            <GlassButtonGroupItem aria-label="Site theme">
              <ThemeIcon aria-hidden="true" />
            </GlassButtonGroupItem>
          </GlassDropdownMenuTrigger>
          {showViewToggle && (
            <GlassButtonGroupItem
              aria-label={viewMode === 'gallery' ? 'Switch to infinite canvas' : 'Switch to gallery'}
              onClick={onViewModeChange}
            >
              <ViewIcon aria-hidden="true" />
            </GlassButtonGroupItem>
          )}
          <GlassButtonGroupSeparator />
          <GlassButtonGroupItem aria-label="Undo" disabled={!canUndo} onClick={onUndo}>
            <Undo2 aria-hidden="true" />
          </GlassButtonGroupItem>
          <GlassButtonGroupItem aria-label="Redo" disabled={!canRedo} onClick={onRedo}>
            <Redo2 aria-hidden="true" />
          </GlassButtonGroupItem>
          <GlassButtonGroupItem
            aria-label="AI settings" aria-pressed={aiSettingsOpen} onClick={onToggleAiSettings}
          >
            <Settings2 aria-hidden="true" />
          </GlassButtonGroupItem>
        </GlassButtonGroup>
        <GlassDropdownMenuContent align="end">
          <GlassMenuRadioGroup value={siteTheme} onValueChange={onSiteThemeChange}>
            <GlassMenuRadioItem value="light">Light</GlassMenuRadioItem>
            <GlassMenuRadioItem value="dark">Dark</GlassMenuRadioItem>
            <GlassMenuRadioItem value="liquid-glass">Liquid Glass</GlassMenuRadioItem>
          </GlassMenuRadioGroup>
        </GlassDropdownMenuContent>
      </GlassDropdownMenu>
      <GlassButton size="sm" icon={<FilePlus2 aria-hidden="true" />} onClick={onNew}>New</GlassButton>
      <GlassMenu>
        <GlassButtonGroup material="clear" size="sm" aria-label="Export and file">
          <GlassMenuTrigger asChild>
            <GlassButtonGroupItem aria-label="Export and file">
              <EllipsisVertical aria-hidden="true" />
            </GlassButtonGroupItem>
          </GlassMenuTrigger>
        </GlassButtonGroup>
        <GlassMenuContent align="end">
          {(Array.isArray(items) ? items : []).map((item, i) => <MenuEntry key={i} item={item} />)}
        </GlassMenuContent>
      </GlassMenu>
    </span>
  );
}
