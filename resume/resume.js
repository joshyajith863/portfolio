// The resume's projects come live from the GitHub API, nothing is hard-coded.
// Each one becomes an entry in the list and a hand on the clock (clock.js), and
// scrolling the list turns the clock so the project being read is at 3 o'clock.
import { loadDetails } from './details.js';

(() => {
  const USER = 'joshyajith863';
  const MAX_HANDS = 12;
  const CACHE_MS = 30 * 60 * 1000;
  const DETAILS_MS = 12 * 60 * 60 * 1000;

  const $ = (id) => document.getElementById(id);
  const list = $('projectList');
  const note = $('liveNote');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  $('year').textContent = new Date().getFullYear();
  $('printBtn').addEventListener('click', async () => {
    await Promise.all([...waiting].map(([, load]) => load())); // the PDF gets every detail too
    window.print();
  });
  $('toTop').addEventListener('click', (e) => { e.preventDefault(); window.scrollTo({ top: 0 }); });

  // ---------------------------------------------------------------- GitHub

  // Fetch with a short cache, so reloading doesn't eat GitHub's hourly limit
  // and a brief outage still shows the last known projects.
  async function github(path, keep = path.startsWith('/repos/') ? DETAILS_MS : CACHE_MS) {
    const key = `gh:${path}`;
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(key)); } catch { /* storage off */ }
    if (saved && Date.now() - saved.t < keep) return saved.data;
    try {
      const res = await fetch(`https://api.github.com${path}`, { headers: { Accept: 'application/vnd.github+json' } });
      if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
      const data = await res.json();
      try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), data })); } catch { /* storage off */ }
      return data;
    } catch (err) {
      if (saved) return saved.data;
      throw err;
    }
  }

  // READMEs come from GitHub's file server, which doesn't count toward that limit.
  async function readme(repo) {
    const res = await fetch(`https://raw.githubusercontent.com/${repo.full_name}/HEAD/README.md`);
    return res.ok ? res.text() : '';
  }

  const COLORS = {
    Python: '#3572A5', 'Jupyter Notebook': '#DA5B0B', JavaScript: '#d9b800', TypeScript: '#3178c6',
    HTML: '#e34c26', CSS: '#663399', Java: '#b07219', C: '#555555', 'C++': '#f34b7d', 'C#': '#178600',
    Dart: '#00B4AB', Kotlin: '#A97BFF', Shell: '#89e051',
  };
  const pretty = (name) => {
    const s = name.replace(/[-_]+/g, ' ').trim();
    return s.charAt(0).toUpperCase() + s.slice(1);
  };
  const monthYear = (iso) => new Date(iso).toLocaleDateString('en', { month: 'short', year: 'numeric' });

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function langDot(lang) {
    const d = el('span', 'dot');
    d.style.background = COLORS[lang] || '#9a8f8a';
    return d;
  }

  const waiting = new Map(); // projects whose details haven't been asked for yet

  function renderList(projects) {
    list.replaceChildren(...projects.map((r, i) => {
      const row = el('li', 'proj');
      const li = el('div', 'id');
      const box = el('div', 'more');
      row.append(li, box);
      waiting.set(row, () => {
        waiting.delete(row);
        return loadDetails({ repo: r, box, github, readme, el, langDot, monthYear }).then(highlight);
      });
      li.append(el('span', 'num', String(i + 1).padStart(2, '0')));
      const h = el('h3');
      const a = el('a', null, pretty(r.name));
      a.href = r.html_url;
      h.append(a);
      li.append(h);
      if (r.description) box.append(el('p', 'lead', r.description));
      const meta = el('div', 'meta');
      if (r.language) {
        const l = el('span');
        l.append(langDot(r.language), r.language);
        meta.append(l);
      }
      if (r.stargazers_count) meta.append(el('span', null, `★ ${r.stargazers_count}`));
      meta.append(el('span', null, `Updated ${monthYear(r.pushed_at)}`));
      if (r.homepage) {
        const live = el('a', null, 'Live site ↗');
        live.href = r.homepage;
        meta.append(live);
      }
      li.append(meta);
      if (r.topics?.length) {
        const t = el('div', 'topics');
        t.style.marginTop = '10px';
        r.topics.slice(0, 6).forEach((x) => t.append(el('span', null, x)));
        li.append(t);
      }
      return row;
    }));
    const near = new IntersectionObserver((seen) => seen.forEach((e) => {
      if (!e.isIntersecting) return;
      near.unobserve(e.target);
      waiting.get(e.target)?.();
    }), { rootMargin: '900px 0px' });
    waiting.forEach((_, row) => near.observe(row));
  }

  function renderStats(user, repos) {
    const since = new Date(user.created_at).getFullYear();
    const parts = [`${user.public_repos} public repositories`];
    if (user.followers) parts.push(`${user.followers} follower${user.followers === 1 ? '' : 's'}`);
    parts.push(`on GitHub since ${since}`);
    $('ghStats').textContent = parts.join(' · ');
    const counts = {};
    repos.forEach((r) => { if (r.language) counts[r.language] = (counts[r.language] || 0) + 1; });
    const langs = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 8);
    $('ghLangs').replaceChildren(...langs.map(([name, n]) => {
      const li = el('li');
      li.append(langDot(name), name, el('small', null, `${n} repo${n === 1 ? '' : 's'}`));
      return li;
    }));
  }

  // ---------------------------------------------------------------- reading position

  // Which project is level with the middle of the screen, as a fraction (2.4 =
  // between the 3rd and 4th). It runs past both ends of the list, so the clock
  // keeps turning through the rest of the page too.
  let items = [];
  function reading() {
    // The top of the page is ten past twelve, with both hands in view.
    const START = -13 / 12;
    if (!items.length) return START + window.scrollY / 700;
    const line = window.innerHeight / 2;
    const mid = items.map((n) => { const b = n.getBoundingClientRect(); return b.top + b.height / 2; });
    const last = mid.length - 1;
    const gap = last > 0 ? (mid[last] - mid[0]) / last : 160;
    if (line <= mid[0]) return START * (1 - window.scrollY / Math.max(1, window.scrollY + mid[0] - line));
    for (let i = 1; i <= last; i++) {
      if (line <= mid[i]) return i - 1 + (line - mid[i - 1]) / (mid[i] - mid[i - 1]);
    }
    return last + (line - mid[last]) / (gap * 1.6);
  }

  function highlight() {
    const now = Math.round(reading());
    items.forEach((n, i) => n.classList.toggle('on', i === now));
  }
  window.addEventListener('scroll', () => requestAnimationFrame(highlight), { passive: true });
  window.addEventListener('resize', highlight);

  // The clock is decoration: if 3D isn't available, the resume still stands.
  function clock(count) {
    import('./clock.js')
      .then((m) => m.startClock($('clock'), count, reading, reduce))
      .catch((err) => console.warn('Clock not available:', err));
  }

  // ---------------------------------------------------------------- start

  list.replaceChildren(...[0, 1, 2].map(() => el('li', 'skeleton')));
  import('./gas.js')
    .then((m) => m.startGas($('gas'), document.querySelector('.page'), reduce))
    .catch((err) => console.warn('Smoke not available:', err));

  // Without WebGL the plain photo simply stays in place.
  import('./portrait.js')
    .then((m) => m.startPortrait($('me').querySelector('canvas'), $('me').querySelector('img'), reduce))
    .catch((err) => console.warn('Portrait effect not available:', err));

  Promise.all([github(`/users/${USER}`), github(`/users/${USER}/repos?per_page=100&sort=pushed`)])
    .then(([user, repos]) => {
      const own = repos.filter((r) => !r.fork && !r.archived && r.size > 0 && r.name.toLowerCase() !== USER.toLowerCase());
      own.sort((a, b) => new Date(b.pushed_at) - new Date(a.pushed_at));
      const projects = own.slice(0, MAX_HANDS);
      renderStats(user, own);
      if (!projects.length) {
        list.replaceChildren(el('li', 'muted', 'No public projects yet.'));
        note.textContent = 'Live from GitHub';
        note.classList.add('ok');
        clock(0);
        return;
      }
      renderList(projects);
      items = [...list.querySelectorAll('.proj')];
      highlight();
      clock(projects.length);
      note.textContent = 'Live from GitHub';
      note.classList.add('ok');
    })
    .catch((err) => {
      console.warn('Could not load projects:', err);
      note.textContent = 'GitHub is not answering';
      note.classList.add('err');
      const li = el('li', 'muted', 'The project list could not be loaded right now. ');
      const a = el('a', null, 'See all projects on GitHub ↗');
      a.href = `https://github.com/${USER}?tab=repositories`;
      li.append(a);
      list.replaceChildren(li);
      $('ghStats').textContent = 'Not available right now.';
      clock(0);
    });
})();
