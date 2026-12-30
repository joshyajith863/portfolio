// The resume's projects come live from the GitHub API, nothing is hard-coded.
// Each project becomes an entry in the list and a hand on the 3D clock behind
// the page; scrolling the list turns the clock so the project being read
// sweeps up to 12 o'clock.
(() => {
  const USER = 'joshyajith863';
  const MAX_HANDS = 12;
  const CACHE_MS = 30 * 60 * 1000;

  const $ = (id) => document.getElementById(id);
  const list = $('projectList');
  const note = $('liveNote');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  $('year').textContent = new Date().getFullYear();
  $('printBtn').addEventListener('click', () => window.print());
  $('toTop').addEventListener('click', (e) => { e.preventDefault(); window.scrollTo({ top: 0 }); });

  // ---------------------------------------------------------------- GitHub

  // Fetch with a short cache, so reloading doesn't eat GitHub's hourly limit
  // and a brief outage still shows the last known projects.
  async function github(path) {
    const key = `gh:${path}`;
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(key)); } catch { /* storage off */ }
    if (saved && Date.now() - saved.t < CACHE_MS) return saved.data;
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

  function renderList(projects) {
    list.replaceChildren(...projects.map((r, i) => {
      const li = el('li', 'proj');
      li.append(el('span', 'num', String(i + 1).padStart(2, '0')));
      const h = el('h3');
      const a = el('a', null, pretty(r.name));
      a.href = r.html_url;
      h.append(a);
      li.append(h);
      if (r.description) li.append(el('p', null, r.description));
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
      return li;
    }));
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

  // ---------------------------------------------------------------- the clock

  const clock = $('clock');
  const dial = $('dial');
  const handsEl = $('hands');
  const minute = $('minuteHand');
  const hour = $('hourHand');
  const TILT = 28;  // dial leans back
  const YAW = -17;  // and turns a little toward the page

  // Minute marks, longer every five.
  let marks = '';
  for (let i = 0; i < 60; i++) {
    const major = i % 5 === 0;
    const a = (i * 6 * Math.PI) / 180;
    const r1 = 95;
    const r2 = major ? 86 : 91;
    marks += `<line x1="${100 + r1 * Math.sin(a)}" y1="${100 - r1 * Math.cos(a)}" x2="${100 + r2 * Math.sin(a)}" y2="${100 - r2 * Math.cos(a)}" stroke="${major ? '#161110' : '#cfc6c0'}" stroke-width="${major ? 1.4 : 0.6}" stroke-linecap="round"/>`;
  }
  $('face').innerHTML = `<svg viewBox="0 0 200 200">${marks}</svg>`;

  let hands = [];
  function buildHands(projects) {
    const step = 360 / projects.length;
    handsEl.replaceChildren();
    hands = projects.map((r, i) => {
      const hand = el('div', 'hand');
      const rod = el('div', 'rod');
      const shadow = el('div', 'rod-shadow');
      const tail = el('div', 'tail');
      const tip = el('div', 'tip');
      const card = el('a', 'card');
      card.href = r.html_url;
      card.tabIndex = -1; // the list on the page is the accessible version
      card.append(el('strong', null, pretty(r.name)));
      card.append(el('span', 'lang', [r.language, monthYear(r.pushed_at)].filter(Boolean).join(' · ')));
      if (r.description) card.append(el('span', 'desc', r.description.length > 96 ? `${r.description.slice(0, 95)}…` : r.description));
      tip.append(card);
      hand.append(shadow, tail, rod, tip);
      handsEl.append(hand);
      return { hand, rod, shadow, tail, tip, card, angle: i * step, reach: i % 2 ? 0.6 : 0.76, z: 12 + i * 1.6, s: 0.9 };
    });
    size();
  }

  let R = 0;
  function size() {
    R = dial.offsetWidth / 2;
    hands.forEach((h) => {
      const L = R * h.reach;
      h.hand.style.transform = `rotateZ(${h.angle}deg)`;
      h.rod.style.cssText += `left:0;width:${L}px;transform:translateZ(${h.z}px)`;
      h.shadow.style.cssText += `left:6px;width:${L - 6}px;transform:translate3d(3px,9px,1px)`;
      h.tail.style.cssText += `left:${-R * 0.12}px;width:${R * 0.13}px;transform:translateZ(${h.z}px)`;
      h.tip.style.cssText += `left:${L}px;transform:translateZ(${h.z + 4}px)`;
    });
  }

  // Which project the reader is on, as a fraction (2.4 = between the 3rd and 4th).
  let items = [];
  function reading() {
    if (!items.length) return 0;
    const line = window.innerHeight * 0.45;
    const mid = items.map((n) => { const b = n.getBoundingClientRect(); return b.top + b.height / 2; });
    if (line <= mid[0]) return 0;
    for (let i = 1; i < mid.length; i++) {
      if (line <= mid[i]) return i - 1 + (line - mid[i - 1]) / (mid[i] - mid[i - 1]);
    }
    return mid.length - 1;
  }

  let spin = -90 + 40; // start a little off, so the clock swings into place
  let y = window.scrollY;
  let mx = 0, my = 0, px = 0, py = 0;
  let active = -1;
  const ease = reduce ? 1 : 0.1;

  function frame() {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    y += (window.scrollY - y) * (reduce ? 1 : 0.12);
    px += (mx - px) * 0.05;
    py += (my - py) * 0.05;
    const tilt = TILT + py * -4;
    const yaw = YAW + px * 6;
    dial.style.transform = `rotateY(${yaw.toFixed(2)}deg) rotateX(${tilt.toFixed(2)}deg)`;

    // Plain clock hands run with the scroll; the hour hand at a twelfth of the speed.
    minute.style.transform = `translateZ(3px) rotateZ(${(-90 + y * 0.22).toFixed(2)}deg)`;
    hour.style.transform = `translateZ(5px) rotateZ(${(-30 + (y * 0.22) / 12).toFixed(2)}deg)`;

    if (!hands.length) return;
    const step = 360 / hands.length;
    const f = reading();
    spin += (-90 - f * step - spin) * ease;
    handsEl.style.transform = `translateZ(0) rotateZ(${spin.toFixed(3)}deg)`;

    const now = Math.round(f);
    if (now !== active) {
      active = now;
      hands.forEach((h, i) => h.hand.classList.toggle('on', i === now));
      items.forEach((n, i) => n.classList.toggle('on', i === now));
    }

    if (clock.offsetWidth === 0 || window.innerWidth <= 900) return; // cards are hidden there
    hands.forEach((h, i) => {
      const th = h.angle + spin;
      const rad = (th * Math.PI) / 180;
      const w = h.card.offsetWidth / 2;
      const ht = h.card.offsetHeight / 2;
      const k = w * Math.abs(Math.cos(rad)) + ht * Math.abs(Math.sin(rad)) + 12;
      h.s += ((i === active ? 1 : 0.88) - h.s) * 0.14;
      // Undo every rotation above, so the label always faces the reader, then
      // push it just past the tip of its hand and clear of the clock face.
      h.card.style.transform =
        `rotateZ(${(-th).toFixed(3)}deg) rotateX(${(-tilt).toFixed(3)}deg) rotateY(${(-yaw).toFixed(3)}deg) ` +
        `translate(${(Math.cos(rad) * k).toFixed(1)}px, ${(Math.sin(rad) * k).toFixed(1)}px) translateZ(${i === active ? 150 : 45}px) scale(${h.s.toFixed(3)}) translate(-50%, -50%)`;
    });
  }

  window.addEventListener('resize', size);
  if (!reduce) {
    window.addEventListener('pointermove', (e) => {
      mx = e.clientX / window.innerWidth - 0.5;
      my = e.clientY / window.innerHeight - 0.5;
    }, { passive: true });
  }

  // ---------------------------------------------------------------- start

  list.replaceChildren(...[0, 1, 2].map(() => el('li', 'skeleton')));
  requestAnimationFrame(frame);

  Promise.all([github(`/users/${USER}`), github(`/users/${USER}/repos?per_page=100&sort=pushed`)])
    .then(([user, repos]) => {
      const own = repos.filter((r) => !r.fork && !r.archived && r.name.toLowerCase() !== USER.toLowerCase());
      own.sort((a, b) => new Date(b.pushed_at) - new Date(a.pushed_at));
      const projects = own.slice(0, MAX_HANDS);
      renderStats(user, own);
      if (!projects.length) {
        list.replaceChildren(el('li', 'muted', 'No public projects yet.'));
        note.textContent = 'Live from GitHub';
        note.classList.add('ok');
        return;
      }
      renderList(projects);
      items = [...list.querySelectorAll('.proj')];
      buildHands(projects);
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
    });
})();
