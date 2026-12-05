// The sea map, fetched under its content hash so a browser never pairs new code with a cached old map.
// _src/tests/checks.mjs fails if this hash differs from site/world/sea.json.
export const SEA_VERSION = '087c84616955';
export const SEA_URL = `world/sea.json?v=${SEA_VERSION}`;
export const loadSea = () => fetch(SEA_URL).then(r => r.json());
