// Forestry quote bank for the loading and 3D transition screens. Data only: this module imports nothing and runs nothing.
//
// To add a quote, add one entry to the list below: { text: '…', attribution: '…' }. Nothing else needs to change; the
// loading screen (intro/intro.js) picks from whatever is here. Keep each text short enough to read in a few seconds, quote
// it exactly as published, and give the author as the attribution.
//
// The very first launch always shows the Morozov entry, so keep that entry in the list.
export const FORESTRY_QUOTES = Object.freeze([
  Object.freeze({
    text: 'It is the creative task of a silviculturist to figure out how to turn the laws of forest life into the principles of forest management.',
    attribution: 'G. F. Morozov',
  }),
]);
