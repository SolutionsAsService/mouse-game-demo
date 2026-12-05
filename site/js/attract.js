// The home page's moving picture: the bot captain trading on the real sea. Silent; pauses off-screen.
import { newGame, step, DT } from './sim.js';
import { loadSea } from './sea.js';
import { createRenderer } from './render.js';
import { createBot } from './bot.js';

const canvas = document.getElementById('attract');
if (canvas) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const map = await loadSea();
  const game = newGame(map, 7);
  const bot = createBot(game);
  // Sail ahead a little so the picture opens at sea, not tied up.
  for (let i = 0; i < 60 * 8; i++) step(game, bot.inputs());
  const r = createRenderer(canvas, game, map, { reducedMotion: () => reduced, markers: false });
  let visible = true, last = 0, acc = 0;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
  const loop = t => {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (t - last) / 1000 || 0); last = t;
    if (!visible || document.hidden) return;
    if (!reduced) { acc += dt; while (acc >= DT) { r.beforeStep(); step(game, bot.inputs()); game.state.events.length = 0; acc -= DT; } }
    if (game.state.won) return;
    r.frame(t, reduced ? 1 : acc / DT);
  };
  requestAnimationFrame(loop);
}
