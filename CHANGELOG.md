# Changelog

## 0.1.4 - 2026-12-10

### Security

- Restrict deletion to cleanable entries recorded by the server scan or an authorized drill-down listing.
- Resolve native filesystem paths before validating deletion targets, including Windows short-name aliases.
- Protect installed plugin data, unknown DSH directories, browser state, and active sessions.
- Require owner and answer permissions for all storage RPC endpoints.

### Fixed

- Narrow backup detection so plugin data directories cannot be mistaken for safe backups.
- Preserve ambiguous session directory names instead of guessing their workspace paths.
- Avoid displaying incomplete directory scans as complete measurements.
- Keep deletion results when the follow-up storage scan fails.
- Paginate large directory listings and keep the load-more control connected to the server.
- Handle unavailable clipboard access and distinguish drives by their stable identifiers.

### Maintenance

- Update Vitest, Vite, and the Typert registry dependency.
- Add the Lucide ISC license notice and rebuild the package automatically before `npm pack`.
