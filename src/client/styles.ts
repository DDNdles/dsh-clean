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
  outline: 2px solid var(--dsw-alias-state-business-primary, #3a7be0);
  outline-offset: 1px;
}

/* Modal overlay & backdrop (portaled to document.body above window drag regions) */
.dcl-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(15, 23, 42, 0.45);
  backdrop-filter: blur(4px);
  animation: dcl-fade-in 0.14s ease-out;
  font-family: inherit;
  color: var(--dsw-alias-label-primary);
}
@keyframes dcl-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes dcl-spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
.dcl-spin {
  animation: dcl-spin 0.9s linear infinite;
}

.dcl-dialog {
  position: relative;
  display: flex;
  flex-direction: column;
  width: min(820px, calc(100vw - 32px));
  max-height: min(84vh, 780px);
  border-radius: var(--dsw-radius-xl, 16px);
  border: 0.5px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-base));
  box-shadow: var(--dsw-elevation-prominent, 0 24px 60px rgba(0, 0, 0, 0.34));
  overflow: hidden;
  color: var(--dsw-alias-label-primary);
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
  opacity: 0.52;
  cursor: not-allowed;
}

/* Modal top bar */
.dcl-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 18px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l2);
  flex: none;
}
.dcl-topbar-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.dcl-topbar-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
  color: var(--dsw-alias-label-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dcl-topbar-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #3a7be0) 12%, transparent);
  color: var(--dsw-alias-state-business-primary, #3a7be0);
  flex: none;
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
  width: 30px;
  height: 30px;
  padding: 0;
  border: 0;
  border-radius: var(--dsw-radius-sm, 7px);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
}
.dcl-close-btn:hover {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}

/* Scrollable body */
.dcl-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 18px 20px 22px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* Banners */
.dcl-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 13px;
  border-radius: 10px;
  font-size: 12.5px;
  line-height: 18px;
}
.dcl-banner-error {
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-danger-primary, #dc2626) 40%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-danger-primary, #dc2626) 8%, transparent);
  color: var(--dsw-alias-state-danger-primary, #dc2626);
}
.dcl-banner-success {
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-success-primary, #16a34a) 38%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary, #16a34a) 9%, transparent);
  color: var(--dsw-alias-state-success-primary, #16a34a);
}
.dcl-banner-close {
  border: 0;
  background: transparent;
  padding: 2px;
  display: inline-flex;
  opacity: 0.75;
}
.dcl-banner-close:hover { opacity: 1; }

/* Summary Hero Row (ZCode Resource Manager style) */
.dcl-hero-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
.dcl-hero-left {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.dcl-hero-label {
  font-size: 12.5px;
  color: var(--dsw-alias-label-secondary);
}
.dcl-hero-value-line {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.dcl-hero-total {
  font-size: 26px;
  font-weight: 700;
  line-height: 32px;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
  color: var(--dsw-alias-label-primary);
}
.dcl-hero-status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  color: var(--dsw-alias-label-secondary);
}
.dcl-reclaim-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 22px;
  padding: 0 8px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 500;
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary, #16a34a) 12%, transparent);
  color: var(--dsw-alias-state-success-primary, #16a34a);
}
.dcl-hero-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* Buttons */
.dcl-btn {
  height: 32px;
  padding: 0 12px;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md, 8px);
  background: var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-base));
  color: var(--dsw-alias-label-primary);
  font-size: 12.5px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
  transition: background-color 0.14s ease, border-color 0.14s ease;
}
.dcl-btn:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover);
  border-color: var(--dsw-alias-border-l3, var(--dsw-alias-border-l2));
}
.dcl-btn-sm {
  height: 27px;
  padding: 0 10px;
  font-size: 12px;
  border-radius: 7px;
}
.dcl-btn-primary {
  border-color: var(--dsw-alias-state-business-primary, #3a7be0);
  background: var(--dsw-alias-state-business-primary, #3a7be0);
  color: #fff;
}
.dcl-btn-primary:hover:not(:disabled) {
  filter: brightness(1.06);
  background: var(--dsw-alias-state-business-primary, #3a7be0);
}
.dcl-btn-danger {
  border-color: color-mix(in srgb, var(--dsw-alias-state-danger-primary, #dc2626) 45%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-danger-primary, #dc2626) 10%, transparent);
  color: var(--dsw-alias-state-danger-primary, #dc2626);
}
.dcl-btn-danger:hover:not(:disabled) {
  background: color-mix(in srgb, var(--dsw-alias-state-danger-primary, #dc2626) 16%, transparent);
}
.dcl-btn-danger-solid {
  border-color: var(--dsw-alias-state-danger-primary, #dc2626);
  background: var(--dsw-alias-state-danger-primary, #dc2626);
  color: #fff;
}
.dcl-btn-danger-solid:hover:not(:disabled) {
  filter: brightness(1.06);
  background: var(--dsw-alias-state-danger-primary, #dc2626);
}

/* Main Drive Breakdown Card (exact ZCode Screenshot 1 structure) */
.dcl-card {
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-lg, 12px);
  background: var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-base));
  overflow: hidden;
}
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
  font-size: 13.5px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}
.dcl-drive-tabs {
  display: flex;
  gap: 6px;
}
.dcl-drive-tab {
  height: 24px;
  padding: 0 8px;
  border-radius: 6px;
  border: 0.5px solid var(--dsw-alias-border-l2);
  background: transparent;
  font-size: 11.5px;
  color: var(--dsw-alias-label-secondary);
}
.dcl-drive-tab.is-active {
  border-color: var(--dsw-alias-state-business-primary, #3a7be0);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #3a7be0) 12%, transparent);
  color: var(--dsw-alias-state-business-primary, #3a7be0);
  font-weight: 600;
}

/* Segmented progress bar */
.dcl-bar-track {
  width: 100%;
  height: 10px;
  border-radius: 999px;
  background: var(--dsw-alias-fill-tsp-secondary, rgba(128, 128, 128, 0.16));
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
  opacity: 0.82;
}
.dcl-drive-sub {
  font-size: 12.5px;
  color: var(--dsw-alias-label-secondary);
  font-variant-numeric: tabular-nums;
}

/* Category Legend list */
.dcl-legend {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-top: 2px;
}
.dcl-legend-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 5px 8px;
  margin: 0 -8px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  text-align: left;
  width: calc(100% + 16px);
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
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex: none;
}
.dcl-legend-name {
  font-size: 13px;
  color: var(--dsw-alias-label-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dcl-legend-size {
  font-size: 13px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: var(--dsw-alias-label-primary);
  flex: none;
}

/* Data Directories section inside the drive card */
.dcl-roots-block {
  margin-top: 4px;
  padding-top: 12px;
  border-top: 0.5px solid var(--dsw-alias-border-l2);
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
  border-radius: 5px;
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
  margin: -4px 2px 0;
  font-size: 11.5px;
  color: var(--dsw-alias-label-tertiary);
}

/* Category Rows Card (exact ZCode Screenshot 2 structure) */
.dcl-cat-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 13px 16px;
  border-top: 0.5px solid var(--dsw-alias-border-l2);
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
  gap: 13px;
  min-width: 0;
  flex: 1;
}
.dcl-cat-icon {
  width: 36px;
  height: 36px;
  border-radius: 9px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  background: var(--dsw-alias-fill-tsp-secondary, rgba(128, 128, 128, 0.12));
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
  font-size: 13.5px;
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
  color: var(--dsw-alias-label-secondary);
  font-variant-numeric: tabular-nums;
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

/* Badges */
.dcl-badge {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 18px;
  padding: 0 6px;
  border-radius: 4px;
  font-size: 10.5px;
  font-weight: 500;
  white-space: nowrap;
  flex: none;
}
.dcl-badge-safe {
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary, #16a34a) 12%, transparent);
  color: var(--dsw-alias-state-success-primary, #16a34a);
}
.dcl-badge-orphan {
  background: color-mix(in srgb, #f97316 14%, transparent);
  color: #ea580c;
}
.dcl-badge-inUse {
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #3a7be0) 12%, transparent);
  color: var(--dsw-alias-state-business-primary, #3a7be0);
}
.dcl-badge-caution {
  background: color-mix(in srgb, #eab308 16%, transparent);
  color: #b45309;
}
.dcl-badge-protected {
  background: var(--dsw-alias-fill-tsp-secondary, rgba(128, 128, 128, 0.14));
  color: var(--dsw-alias-label-secondary);
}

/* Drill-down Header & Controls */
.dcl-drill-head {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.dcl-breadcrumbs {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  font-size: 12.5px;
  color: var(--dsw-alias-label-secondary);
}
.dcl-crumb-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 0;
  padding: 3px 6px;
  margin-left: -6px;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font-size: 12.5px;
  font-weight: 500;
}
.dcl-crumb-btn:hover {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
.dcl-drill-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.dcl-drill-title-wrap {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.dcl-drill-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.dcl-drill-title {
  font-size: 18px;
  font-weight: 700;
  color: var(--dsw-alias-label-primary);
}
.dcl-drill-desc {
  font-size: 12.5px;
  color: var(--dsw-alias-label-secondary);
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
  left: 10px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--dsw-alias-label-tertiary);
  pointer-events: none;
  display: inline-flex;
}
.dcl-search-input {
  width: 100%;
  height: 32px;
  padding: 0 10px 0 30px;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: 8px;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12.5px;
}
.dcl-search-input:focus {
  outline: none;
  border-color: var(--dsw-alias-state-business-primary, #3a7be0);
}
.dcl-sort-group {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.dcl-pill-btn {
  height: 26px;
  padding: 0 9px;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: transparent;
  font-size: 11.5px;
  color: var(--dsw-alias-label-secondary);
}
.dcl-pill-btn.is-active {
  border-color: var(--dsw-alias-state-business-primary, #3a7be0);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #3a7be0) 12%, transparent);
  color: var(--dsw-alias-state-business-primary, #3a7be0);
  font-weight: 500;
}

/* Selection Bar */
.dcl-select-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 14px;
  border-radius: 10px;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-business-primary, #3a7be0) 35%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #3a7be0) 7%, transparent);
  font-size: 12.5px;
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
  padding: 9px 14px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l2);
  font-size: 11.5px;
  color: var(--dsw-alias-label-tertiary);
}
.dcl-item-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  border-top: 0.5px solid var(--dsw-alias-border-l2);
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
  accent-color: var(--dsw-alias-state-business-primary, #3a7be0);
  cursor: pointer;
  flex: none;
}
.dcl-checkbox:disabled {
  opacity: 0.35;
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
  font-size: 13px;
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
  font-size: 13px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 100%;
}
.dcl-item-name-link:hover {
  color: var(--dsw-alias-state-business-primary, #3a7be0);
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
  font-size: 12.5px;
  font-weight: 600;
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
  border-radius: 7px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
}
.dcl-icon-action:hover:not(:disabled) {
  background: color-mix(in srgb, var(--dsw-alias-state-danger-primary, #dc2626) 12%, transparent);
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
  opacity: 0.7;
}

.dcl-empty {
  padding: 28px 16px;
  text-align: center;
  font-size: 13px;
  color: var(--dsw-alias-label-tertiary);
}

/* Confirmation dialog layered inside backdrop */
.dcl-confirm-overlay {
  position: absolute;
  inset: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(15, 23, 42, 0.42);
  backdrop-filter: blur(2px);
}
.dcl-confirm-card {
  width: min(460px, 100%);
  border-radius: 14px;
  border: 0.5px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-base));
  box-shadow: var(--dsw-elevation-prominent, 0 18px 42px rgba(0, 0, 0, 0.32));
  padding: 18px 20px;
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
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}
.dcl-confirm-desc {
  margin: 0;
  font-size: 13px;
  line-height: 19px;
  color: var(--dsw-alias-label-secondary);
}
.dcl-confirm-paths {
  max-height: 150px;
  overflow-y: auto;
  padding: 8px 10px;
  border-radius: 8px;
  border: 0.5px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-base));
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11.5px;
  color: var(--dsw-alias-label-secondary);
}
.dcl-confirm-path {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dcl-confirm-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 4px;
}

@media (max-width: 640px) {
  .dcl-backdrop { padding: 8px; }
  .dcl-dialog { width: calc(100vw - 16px); max-height: 92vh; }
  .dcl-body { padding: 14px; }
  .dcl-hero-total { font-size: 22px; }
}
`;
