// Light touches for a normal scrolling page: content fades in gently the first
// time it scrolls into view, the menu highlights the section you're reading,
// and the header gets a hairline once you've scrolled.
(() => {
  const root = document.documentElement;
  const header = document.querySelector('.site-header');
  const links = [...document.querySelectorAll('nav a[href^="#"]')];
  const sections = links.map((a) => document.querySelector(a.getAttribute('href')));

  let ticking = false;
  function update() {
    ticking = false;
    const y = window.scrollY;
    header.classList.toggle('scrolled', y > 8);
    let active = -1;
    sections.forEach((s, i) => { if (s && s.offsetTop - window.innerHeight * 0.4 <= y) active = i; });
    if (window.innerHeight + y >= root.scrollHeight - 4) active = sections.length - 1;
    links.forEach((a, i) => a.classList.toggle('on', i === active));
  }
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  update();

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !('IntersectionObserver' in window)) return;
  root.classList.add('anim');

  document.querySelectorAll('[data-stagger]').forEach((group) => {
    [...group.children].forEach((child, i) => child.style.setProperty('--d', `${Math.min(i * 0.05, 0.6)}s`));
  });

  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        e.target.classList.add('in');
        io.unobserve(e.target);
      }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
  document.querySelectorAll('[data-reveal], [data-stagger]').forEach((el) => io.observe(el));
})();
