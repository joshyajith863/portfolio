// Flowing page animations: content fades up into place as it scrolls into
// view (once), groups follow one after another, and the portrait drifts a
// little slower than the page. With reduced motion, everything just shows.
(() => {
  const root = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const bar = document.getElementById('progress');
  const sections = [...document.querySelectorAll('.frame')];
  const rail = [...document.querySelectorAll('.rail a')];
  const portrait = document.getElementById('portrait');

  // Section dots and progress line: cheap, and fine with reduced motion too.
  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const y = window.scrollY;
      const vh = window.innerHeight;
      let active = 0;
      sections.forEach((s, i) => { if (s.offsetTop - vh * 0.45 <= y) active = i; });
      rail.forEach((a) => a.classList.toggle('on', a.getAttribute('href') === `#${sections[active].id}`));
      const max = root.scrollHeight - vh;
      bar.style.width = `${max > 0 ? Math.min(1, y / max) * 100 : 0}%`;
      if (portrait && !reduce && y < vh * 1.5) {
        portrait.style.transform = `translate3d(0, ${(y * 0.18).toFixed(1)}px, 0)`;
      }
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  if (reduce || !('IntersectionObserver' in window)) return;
  root.classList.add('anim');

  // Stagger the children of each group.
  document.querySelectorAll('[data-stagger]').forEach((group) => {
    [...group.children].forEach((child, i) => child.style.setProperty('--d', `${Math.min(i * 0.07, 0.9)}s`));
  });

  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.08 });

  document.querySelectorAll('[data-reveal], [data-stagger]').forEach((el) => io.observe(el));
})();
