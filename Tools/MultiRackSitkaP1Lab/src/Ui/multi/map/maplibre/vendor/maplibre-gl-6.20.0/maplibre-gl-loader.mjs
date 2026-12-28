/**
 * CCF-authored loader for the vendored MapLibre GL JS 6.20.0 bundle (not an upstream file; see
 * provenance.json "localFiles"). Repair cycle 7.
 *
 * adapter.js loads this file only when a satellite frame needs MapLibre, by appending one external
 * <script type="module" src=".../maplibre-gl-loader.mjs"> element (allowed by script-src 'self').
 * The static import below then fetches maplibre-gl.mjs from the same origin. No inline script,
 * eval, dynamic module import or blob is involved, and the /multi module graph never imports this file,
 * so a Clean Woodland session requests no MapLibre file at all.
 *
 * Handshake: the module namespace is published under one non-enumerable, read-only global symbol
 * before this module finishes evaluating. The script element's "load" event fires only after that,
 * so the adapter reads the symbol in its load handler. A failed fetch of either file fires "error".
 */

import * as maplibregl from './maplibre-gl.mjs';

const MODULE_KEY = Symbol.for('ccf.maplibre-gl.6.20.0');

if (!Object.prototype.hasOwnProperty.call(globalThis, MODULE_KEY)) {
  Object.defineProperty(globalThis, MODULE_KEY, { value: maplibregl, enumerable: false, writable: false, configurable: false });
}
