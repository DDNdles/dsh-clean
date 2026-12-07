export const CLEAN_CSS = `
/* Top-right header utility icon button matching DSH native controls */
.dcl-header-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: var(--dsw-radius-sm, 6px);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
  transition: background-color 0.14s ease, color 0.14s ease;
  -webkit-app-region: no-drag;
}
.dcl-header-btn:hover {
  background-color: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
.dcl-header-btn:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #3a7be0));
  outline-offset: 1px;
}

/* Modal overlay & backdrop (matches DSH SettingsRoot.module.css) */
.dcl-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: max(24px, var(--dsh-frame-overlay-top, 24px)) 24px;
  font-family: inherit;
  color: var(--dsw-alias-label-primary);
  -webkit-app-region: no-drag;
}
.dcl-mask {
  position: absolute;
  inset: var(--dsh-frame-chrome-top, 0px) 0 0;
  z-index: 0;
  background: var(--dsw-alias-bg-mask-1, rgba(0, 0, 0, 0.24));
  backdrop-filter: var(--dsw-mask-blur, none);
}
@keyframes dcl-spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
.dcl-spin {
  animation: dcl-spin 0.9s linear infinite;
}

/* Main panel: grid layout with minmax(0, 1fr) body track so inner scroll always works */
.dcl-dialog {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto minmax(0, 1fr);
  width: min(760px, calc(100vw - 48px));
  height: min(740px, calc(100vh - 2 * max(24px, var(--dsh-frame-overlay-top, 24px))));
  border-radius: var(--dsw-radius-panel, 20px);
  border: 0.5px solid var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.08));
  background: var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-base, #ffffff));
  box-shadow: var(--dsw-elevation-prominent, 0 20px 56px rgba(0, 0, 0, 0.16));
  overflow: hidden;
  color: var(--dsw-alias-label-primary);
  --dsh-scrollbar-thumb: var(--dsw-alias-scrollbar-bg-l2);
  --dsh-scrollbar-thumb-hover: var(--dsw-alias-scrollbar-hover-l2);
}
.dcl-dialog *, .dcl-dialog *::before, .dcl-dialog *::after {
  box-sizing: border-box;
}
:where(.dcl-dialog button) {
  font: inherit;
  color: inherit;
  cursor: pointer;
}
:where(.dcl-dialog button:disabled) {
  opacity: 0.45;
  cursor: not-allowed;
}

/* Modal header (matches DSH SettingsRoot top header) */
.dcl-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 20px 20px 12px 24px;
  min-width: 0;
}
.dcl-topbar-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.dcl-topbar-title {
  margin: 0;
  font-size: 16px;
  font-weight: 500;
  line-height: 24px;
  color: var(--dsw-alias-label-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dcl-topbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
}
.dcl-close-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-primary);
  transition: background-color 0.12s ease;
}
.dcl-close-btn:hover {
  background: var(--dsw-alias-interactive-bg-hover);
}

/* Scrollable body: block container inside minmax(0, 1fr) grid row -> never shrinks cards */
.dcl-body {
  display: block;
  min-width: 0;
  min-height: 0;
  height: 100%;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding: 4px 24px 24px;
}
.dcl-body-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

/* Banners */
.dcl-banner {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 14px;
  border-radius: var(--dsw-radius-lg, 12px);
  font-size: 13px;
  line-height: 20px;
}
.dcl-banner-error {
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-danger-primary, #dc2626) 32%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-danger-primary, #dc2626) 6%, transparent);
  color: var(--dsw-alias-state-danger-primary, #dc2626);
}
.dcl-banner-success {
  border: 0.5px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l2));
  background: var(--dsw-alias-bg-layer-1, rgba(0, 0, 0, 0.03));
  color: var(--dsw-alias-label-primary);
}
.dcl-banner-close {
  border: 0;
  background: transparent;
  padding: 2px;
  display: inline-flex;
  color: var(--dsw-alias-label-tertiary);
}
.dcl-banner-close:hover {
  color: var(--dsw-alias-label-primary);
}

/* Buttons (matches DSH AccountSection .linkButton & .primary) */
.dcl-btn {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 34px;
  padding: 0 14px;
  border: 0.5px solid var(--dsw-alias-border-l3, var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.14)));
  border-radius: var(--dsw-radius-md, 10px);
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  font-weight: 400;
  line-height: 20px;
  white-space: nowrap;
  transition: background-color 0.12s ease, border-color 0.12s ease, opacity 0.12s ease;
}
.dcl-btn:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover, rgba(0, 0, 0, 0.04));
}
.dcl-btn:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #3a7be0));
  outline-offset: 2px;
}
.dcl-btn-sm {
  height: 30px;
  padding: 0 12px;
  font-size: 12.5px;
  border-radius: var(--dsw-radius-sm, 8px);
}
.dcl-btn-primary {
  border-color: transparent;
  background: var(--dsw-alias-button-primary-fill, #171717);
  color: var(--dsw-alias-label-primary-foreground, #ffffff);
  font-weight: 500;
}
.dcl-btn-primary:hover:not(:disabled) {
  background: var(--dsw-alias-button-primary-hover, #2c2c2c);
}
.dcl-btn-danger {
  border-color: color-mix(in srgb, var(--dsw-alias-state-danger-primary, #dc2626) 40%, transparent);
  background: transparent;
  color: var(--dsw-alias-state-danger-primary, #dc2626);
}
.dcl-btn-danger:hover:not(:disabled) {
  background: color-mix(in srgb, var(--dsw-alias-state-danger-primary, #dc2626) 8%, transparent);
}
.dcl-btn-danger-solid {
  border-color: transparent;
  background: var(--dsw-alias-state-danger-primary, #dc2626);
  color: #ffffff;
  font-weight: 500;
}
.dcl-btn-danger-solid:hover:not(:disabled) {
  filter: brightness(1.06);
  background: var(--dsw-alias-state-danger-primary, #dc2626);
}

/* DSH Settings Card (matches AccountSection .card / .balanceCard) */
.dcl-card {
  flex: none;
  border: 0.5px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.1)));
  border-radius: var(--dsw-radius-xl, 16px);
  background: var(--dsw-alias-settings-card-fill, var(--dsw-alias-bg-layer-2, #ffffff));
  overflow: hidden;
}

/* Summary Card (DSH balanceCard style: top label/value row + divider + action row) */
.dcl-summary-card {
  padding: 12px 18px;
  display: flex;
  flex-direction: column;
}
.dcl-summary-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 44px;
  padding: 4px 0;
}
.dcl-summary-row + .dcl-summary-row {
  margin-top: 6px;
  padding-top: 12px;
  border-top: 0.5px solid var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.08));
}
.dcl-summary-label-group {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dcl-summary-title {
  font-size: 14px;
  font-weight: 400;
  line-height: 22px;
  color: var(--dsw-alias-label-primary);
}
.dcl-summary-sub {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-tertiary);
  font-variant-numeric: tabular-nums;
}
.dcl-summary-amount {
  font-size: 20px;
  font-weight: 600;
  line-height: 28px;
  letter-spacing: -0.015em;
  font-variant-numeric: tabular-nums;
  color: var(--dsw-alias-label-primary);
  flex: none;
}
.dcl-summary-muted {
  font-size: 13px;
  line-height: 20px;
  color: var(--dsw-alias-label-tertiary);
  font-variant-numeric: tabular-nums;
}
.dcl-summary-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  flex-wrap: wrap;
}

/* Drive Breakdown Card */
.dcl-drive-card {
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.dcl-drive-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.dcl-drive-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
}
.dcl-drive-tabs {
  display: flex;
  gap: 6px;
}
.dcl-drive-tab {
  height: 26px;
  padding: 0 10px;
  border-radius: var(--dsw-radius-sm, 8px);
  border: 0.5px solid var(--dsw-alias-border-l3, var(--dsw-alias-border-l2));
  background: transparent;
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
}
.dcl-drive-tab.is-active {
  border-color: transparent;
  background: var(--dsw-alias-button-primary-fill, #171717);
  color: var(--dsw-alias-label-primary-foreground, #ffffff);
  font-weight: 500;
}

/* Segmented progress bar */
.dcl-bar-track {
  width: 100%;
  height: 8px;
  border-radius: 999px;
  background: var(--dsw-alias-fill-tsp-secondary, rgba(128, 128, 128, 0.14));
  overflow: hidden;
  display: flex;
  gap: 1.5px;
}
.dcl-bar-seg {
  height: 100%;
  min-width: 4px;
  transition: width 0.35s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.15s ease;
  cursor: pointer;
}
.dcl-bar-seg:hover {
  opacity: 0.8;
}
.dcl-drive-sub {
  font-size: 12.5px;
  line-height: 18px;
  color: var(--dsw-alias-label-tertiary);
  font-variant-numeric: tabular-nums;
}

/* Category Legend list */
.dcl-legend {
  display: flex;
  flex-direction: column;
  gap: 1px;
  margin-top: 2px;
}
.dcl-legend-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 6px 10px;
  margin: 0 -10px;
  border: 0;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  text-align: left;
  width: calc(100% + 20px);
  transition: background-color 0.12s ease;
}
.dcl-legend-row:hover {
  background: var(--dsw-alias-interactive-bg-hover);
}
.dcl-legend-row.is-static {
  cursor: default;
}
.dcl-legend-row.is-static:hover {
  background: transparent;
}
.dcl-legend-left {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}
.dcl-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex: none;
}
.dcl-legend-name {
  font-size: 13px;
  line-height: 20px;
  color: var(--dsw-alias-label-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dcl-legend-size {
  font-size: 13px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: var(--dsw-alias-label-secondary);
  flex: none;
}

/* Data Directories section inside the drive card */
.dcl-roots-block {
  margin-top: 2px;
  padding-top: 12px;
  border-top: 0.5px solid var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.08));
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.dcl-roots-heading {
  font-size: 12px;
  font-weight: 500;
  color: var(--dsw-alias-label-tertiary);
}
.dcl-root-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12.5px;
  min-height: 24px;
}
.dcl-root-path-wrap {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex: 1;
}
.dcl-root-path {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dcl-copy-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  flex: none;
}
.dcl-copy-btn:hover {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
.dcl-root-size {
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: var(--dsw-alias-label-primary);
  flex: none;
}

.dcl-footnote {
  margin: -4px 4px 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-tertiary);
}

/* Category Rows Card (DSH native clean rows inside white bordered card) */
.dcl-cat-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 13px 18px;
  border-top: 0.5px solid var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.08));
  cursor: pointer;
  transition: background-color 0.12s ease;
}
.dcl-cat-row:first-child {
  border-top: 0;
}
.dcl-cat-row:hover {
  background: var(--dsw-alias-interactive-bg-hover);
}
.dcl-cat-left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  flex: 1;
}
.dcl-cat-icon {
  position: relative;
  width: 34px;
  height: 34px;
  border-radius: var(--dsw-radius-md, 10px);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  background: var(--dsw-alias-fill-tsp-secondary, rgba(0, 0, 0, 0.04));
  color: var(--dsw-alias-label-secondary);
}
.dcl-cat-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dcl-cat-name-line {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.dcl-cat-name {
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
  color: var(--dsw-alias-label-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dcl-cat-size-line {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-tertiary);
  font-variant-numeric: tabular-nums;
}
.dcl-cat-reclaim-note {
  color: var(--dsw-alias-label-secondary);
}
.dcl-cat-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: none;
}
.dcl-chevron {
  color: var(--dsw-alias-label-tertiary);
  display: inline-flex;
}

/* Badges: understated neutral DSH style */
.dcl-badge {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 20px;
  padding: 0 7px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
  flex: none;
}
.dcl-badge-safe {
  border: 0.5px solid var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.1));
  background: var(--dsw-alias-fill-tsp-secondary, rgba(0, 0, 0, 0.04));
  color: var(--dsw-alias-label-secondary);
}
.dcl-badge-orphan {
  border: 0.5px solid color-mix(in srgb, #ea580c 28%, transparent);
  background: color-mix(in srgb, #f97316 8%, transparent);
  color: #c2410c;
}
.dcl-badge-inUse {
  border: 0.5px solid var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.1));
  background: var(--dsw-alias-fill-tsp-secondary, rgba(0, 0, 0, 0.04));
  color: var(--dsw-alias-label-secondary);
}
.dcl-badge-caution {
  border: 0.5px solid color-mix(in srgb, #ca8a04 30%, transparent);
  background: color-mix(in srgb, #eab308 10%, transparent);
  color: #a16207;
}
.dcl-badge-protected {
  border: 0.5px solid var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.08));
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
}

/* Drill-down Header & Controls */
.dcl-drill-head {
  flex: none;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.dcl-breadcrumbs {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  font-size: 13px;
  color: var(--dsw-alias-label-tertiary);
}
.dcl-crumb-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: 0;
  padding: 4px 8px;
  margin-left: -8px;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  font-weight: 500;
}
.dcl-crumb-btn:hover {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
.dcl-drill-card-head {
  padding: 14px 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}
.dcl-drill-title-wrap {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}
.dcl-drill-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.dcl-drill-title {
  font-size: 15px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
}
.dcl-drill-desc {
  font-size: 12.5px;
  line-height: 18px;
  color: var(--dsw-alias-label-tertiary);
  word-break: break-all;
}

.dcl-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.dcl-search-wrap {
  position: relative;
  flex: 1;
  min-width: 180px;
  max-width: 320px;
}
.dcl-search-icon {
  position: absolute;
  left: 11px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--dsw-alias-label-tertiary);
  pointer-events: none;
  display: inline-flex;
}
.dcl-search-input {
  width: 100%;
  height: 34px;
  padding: 0 12px 0 32px;
  border: 0.5px solid var(--dsw-alias-border-l3, var(--dsw-alias-border-l2));
  border-radius: var(--dsw-radius-md, 10px);
  background: var(--dsw-alias-settings-card-fill, var(--dsw-alias-bg-layer-2));
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 13px;
}
.dcl-search-input:focus {
  outline: none;
  border-color: var(--dsw-alias-border-l4, var(--dsw-alias-label-secondary));
}
.dcl-sort-group {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.dcl-pill-btn {
  height: 28px;
  padding: 0 11px;
  border: 0.5px solid var(--dsw-alias-border-l3, var(--dsw-alias-border-l2));
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
  transition: background-color 0.12s ease, color 0.12s ease, border-color 0.12s ease;
}
.dcl-pill-btn:hover {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
.dcl-pill-btn.is-active {
  border-color: transparent;
  background: var(--dsw-alias-button-primary-fill, #171717);
  color: var(--dsw-alias-label-primary-foreground, #ffffff);
  font-weight: 500;
}
.dcl-pill-btn.is-active:hover {
  background: var(--dsw-alias-button-primary-hover, #2c2c2c);
  color: var(--dsw-alias-label-primary-foreground, #ffffff);
}

/* Selection Bar */
.dcl-select-bar {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 16px;
  border-radius: var(--dsw-radius-lg, 12px);
  border: 0.5px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l2));
  background: var(--dsw-alias-bg-layer-1, rgba(0, 0, 0, 0.03));
  font-size: 13px;
}
.dcl-select-bar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* Item rows inside drill-down */
.dcl-item-list-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 18px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.08));
  font-size: 12px;
  color: var(--dsw-alias-label-tertiary);
}
.dcl-item-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 11px 18px;
  border-top: 0.5px solid var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.08));
  transition: background-color 0.1s ease;
}
.dcl-item-row:first-child {
  border-top: 0;
}
.dcl-item-row:hover {
  background: var(--dsw-alias-interactive-bg-hover);
}
.dcl-item-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  flex: 1;
}
.dcl-checkbox {
  width: 15px;
  height: 15px;
  accent-color: var(--dsw-alias-button-primary-fill, #171717);
  cursor: pointer;
  flex: none;
}
.dcl-checkbox:disabled {
  opacity: 0.32;
  cursor: not-allowed;
}
.dcl-item-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}
.dcl-item-top {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}
.dcl-item-name {
  font-size: 13.5px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dcl-item-name-link {
  border: 0;
  padding: 0;
  background: transparent;
  font-size: 13.5px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
}
.dcl-item-name-link:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.dcl-item-sub {
  font-size: 11.5px;
  color: var(--dsw-alias-label-tertiary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
.dcl-item-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: none;
}
.dcl-item-size {
  font-size: 13px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: var(--dsw-alias-label-primary);
  min-width: 64px;
  text-align: right;
}
.dcl-icon-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
}
.dcl-icon-action:hover:not(:disabled) {
  background: color-mix(in srgb, var(--dsw-alias-state-danger-primary, #dc2626) 10%, transparent);
  color: var(--dsw-alias-state-danger-primary, #dc2626);
}
.dcl-icon-action.is-explore:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
.dcl-icon-locked {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  color: var(--dsw-alias-label-tertiary);
  opacity: 0.65;
}

.dcl-empty {
  padding: 28px 18px;
  text-align: center;
  font-size: 13px;
  color: var(--dsw-alias-label-tertiary);
}

/* Confirmation dialog layered inside dialog */
.dcl-confirm-overlay {
  position: absolute;
  inset: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: var(--dsw-alias-bg-mask-1, rgba(0, 0, 0, 0.24));
  backdrop-filter: var(--dsw-mask-blur, none);
}
.dcl-confirm-card {
  width: min(440px, 100%);
  border-radius: var(--dsw-radius-panel, 20px);
  border: 0.5px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l2));
  background: var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-base, #ffffff));
  box-shadow: var(--dsw-elevation-prominent, 0 18px 42px rgba(0, 0, 0, 0.22));
  padding: 20px 22px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.dcl-confirm-head {
  display: flex;
  align-items: center;
  gap: 9px;
}
.dcl-confirm-title {
  margin: 0;
  font-size: 15px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
}
.dcl-confirm-desc {
  margin: 0;
  font-size: 13px;
  line-height: 20px;
  color: var(--dsw-alias-label-secondary);
}
.dcl-confirm-paths {
  display: block;
  max-height: 160px;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 10px 12px;
  border-radius: var(--dsw-radius-lg, 12px);
  border: 0.5px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l2));
  background: var(--dsw-alias-settings-card-fill, var(--dsw-alias-bg-layer-1));
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11.5px;
  line-height: 19px;
  color: var(--dsw-alias-label-secondary);
}
.dcl-confirm-path {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dcl-confirm-path + .dcl-confirm-path {
  margin-top: 3px;
}
.dcl-confirm-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 4px;
}

@media (max-width: 640px) {
  .dcl-backdrop { padding: 8px; }
  .dcl-dialog {
    width: calc(100vw - 16px);
    height: calc(100vh - 16px);
    border-radius: var(--dsw-radius-xl, 16px);
  }
  .dcl-topbar { padding: 16px 14px 10px 16px; }
  .dcl-body { padding: 4px 16px 16px; }
}
`;
