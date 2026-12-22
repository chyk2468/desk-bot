// The white drop of a choice travels from the old place to the one you tapped. The page may build the row again, so the new place is looked up after it.
addEventListener('click', e => {
  const row = e.target.closest?.('.seg, #tabs, nav'), old = row?.querySelector('[aria-pressed=true], [aria-current=page]')?.getBoundingClientRect(); if (!old || !e.detail || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  requestAnimationFrame(() => {
    const now = document.elementFromPoint(e.clientX, e.clientY)?.closest('[aria-pressed=true], [aria-current=page]'), r = now?.getBoundingClientRect(); if (!r || r.x === old.x && r.y === old.y) return;
    const x = old.x - r.x, y = old.y - r.y, still = 'none';
    now.animate([{ transform: `translate(${x}px, ${y}px)`, width: `${old.width}px` }, { transform: `translate(${x * .45}px, ${y * .45}px) scale(1.07, 1.12)`, width: `${(old.width + r.width) / 2}px`, offset: .4 }, { transform: still, width: `${r.width}px` }], { duration: 420, easing: 'cubic-bezier(.32, .72, 0, 1)', pseudoElement: '::before' });
  });
}, true);
