// The white drop of a choice travels from the old place to the one you tapped. The page may build the row again, a little higher or lower, so the new place is looked up by its name after it.
addEventListener('click', e => {
  const ROW = '.seg, #tabs, nav', ON = '[aria-pressed=true], [aria-current=page]', row = e.target.closest?.(ROW), b = e.target.closest?.('button'), was = row?.querySelector(ON); if (!was || !b || !e.detail || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const place = (x, r = x.closest(ROW).getBoundingClientRect(), q = x.getBoundingClientRect()) => ({ x: q.x - r.x, y: q.y - r.y, width: q.width, far: Math.abs(q.y - e.clientY) + Math.abs(q.x - e.clientX) }), old = place(was), name = b.textContent;
  requestAnimationFrame(() => {
    const now = [...document.querySelectorAll(ON)].filter(x => x.textContent === name && x.closest(ROW)).sort((p, q) => place(p).far - place(q).far)[0]; if (!now) return;
    const r = place(now), x = old.x - r.x, y = old.y - r.y; if (!x && !y) return;
    now.animate([{ transform: `translate(${x}px, ${y}px)`, width: `${old.width}px` }, { transform: `translate(${x * .45}px, ${y * .45}px) scale(1.07, 1.12)`, width: `${(old.width + r.width) / 2}px`, offset: .4 }, { transform: 'none', width: `${r.width}px` }], { duration: 420, easing: 'cubic-bezier(.32, .72, 0, 1)', pseudoElement: '::before' });
  });
}, true);
