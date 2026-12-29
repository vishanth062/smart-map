# Repository Guidelines

## Project Structure

`src/main.js` contains the planner interface and map interactions. `src/calculations.js` implements road corridor estimates, and `src/solar.js` contains solar position, obstacle and shade calculations. `src/walking.js` handles walking-network endpoint snapping and routing. `scripts/build_walk_network.py` prepares the OSM pilot network, and `scripts/update_freshness.py` refreshes the Sentinel-2 uncertainty overlay. `src/style.css` defines the interface styles. Tests are in `tests/`. `prd.md` contains product requirements, while `DESGIN.md` is a separate design reference. GIS research is in `docs/`, and downloaded raw data is ignored under `data/raw/`.

## Development Commands

- `npm ci` installs locked dependencies. Node.js 20.19 or later is required. Python 3 is needed for the access-filter test.
- `npm run dev` starts the local development server.
- `npm test` runs Node.js calculation and validation tests.
- `npm run build` creates a production build in `dist/`.

The base map requires internet access. Drawing and calculations still work if tiles fail.

## Coding and Testing

Use two-space indentation in JavaScript and descriptive camelCase names. Keep calculation logic separate from map rendering. Add tests in `tests/*.test.js` for changed calculations, dates, coordinates and validation. Run `npm test` and `npm run build` before submitting changes. Preview interface changes at desktop and mobile widths when practical.

Use the blue and yellow palette in section 18 of `prd.md` for the current interface. The monochrome `DESGIN.md` reference differs from that palette. Retain map and library attribution.

## Product Constraints

Road area covers the whole corridor, not new land. Home sun models user-added circular obstacles. Route shade uses sourced building and canopy data plus optional corrections. Times use India Standard Time. Keep missing building, tree, weather and route data explicit. The Mangaluru walking pilot compares shortest and shade-weighted routes using precomputed 15 April 2027 data. Keep source, assumed-height and data-gap notices visible. The freshness overlay must not change shade data or route costs. Access tags may be incomplete, and straight snap connectors are not verified paths. Do not present estimates as construction-ready or imply land ownership.

## Commits and Pull Requests

Git history is unavailable in this checkout. Use short imperative commit subjects such as `Clarify corridor validation`. In pull requests, explain the change, link related issues when available, describe verification and include screenshots for visible UI changes.
