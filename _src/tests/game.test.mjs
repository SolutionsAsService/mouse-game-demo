// `node --test _src/tests/game.test.mjs`: the same checks Forge runs.
import { test } from 'node:test';
import { checks } from './checks.mjs';
for (const [name, fn] of checks) test(name, () => { fn(); });
