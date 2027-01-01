// Fills a project with real text from its repository: what the README says, the
// languages it is written in and what was worked on last. Loaded only as each
// project comes near the screen, to stay within GitHub's hourly limit.

// Plain sentences from the top of a README, up to its setup instructions.
export function readmeText(md) {
  const clean = (s) => s
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/(\*\*|__|`)/g, '')
    .replace(/(^|\s)[*_](\S[^*_]*)[*_](?=\W|$)/g, '$1$2')
    .replace(/\s+/g, ' ')
    .trim();
  const lines = md.replace(/```[\s\S]*?(```|$)/g, '').replace(/<br\s*\/?>/gi, '\n\n').split(/\r?\n/);
  const paras = [];
  let title = '';
  let buf = [];
  const flush = () => {
    const p = clean(buf.join(' '));
    buf = [];
    if (p.length >= 30 && /\s/.test(p) && !/^https?:/.test(p)) paras.push(p);
  };
  for (const line of lines) {
    const h = line.match(/^#{1,6}\s*(.+)/);
    if (h) {
      flush();
      if (!title) title = clean(h[1]);
      else if (/set ?up|install|run|usage|getting started|requirement|deploy|address/i.test(h[1])) break;
    } else if (/^\s*([-*+>|]|\d+\.)\s*/.test(line) && !/^\s*\*\*/.test(line)) flush(); // lists, tables, rules
    else if (/^\s*<(?!\/?(b|i|em|strong|a|p)\b)/i.test(line)) break;                    // a pasted web page
    else if (!line.trim()) flush();
    else buf.push(line.trim());
    if (paras.length >= 3) break;
  }
  flush();
  return { title, paras: paras.slice(0, 2).map((p) => shorten(p, 340)) };
}

function shorten(s, max) {
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const stop = cut.lastIndexOf('. ');
  return stop > max * 0.5 ? cut.slice(0, stop + 1) : `${cut.slice(0, cut.lastIndexOf(' '))}…`;
}

// Commit titles worth reading: no merges and no bare "update".
export function recentWork(commits) {
  const seen = new Set();
  return commits
    .map((c) => ({ text: c.commit.message.split('\n')[0].trim(), date: c.commit.author?.date }))
    .filter(({ text }) => {
      const k = text.toLowerCase();
      if (seen.has(k) || /^(merge |revert )/.test(k) || /^(\W*(updat\w*|additions?|initial commit|first commit|changes?|fix(es)?)\W*)$/.test(k)) return false;
      return seen.add(k);
    })
    .slice(0, 3)
    .map((c) => ({ ...c, text: shorten(c.text, 110) }));
}

export async function loadDetails({ repo, box, github, readme, el, langDot, monthYear }) {
  const quiet = (p) => p.catch(() => null); // whatever is missing is simply left out
  const [md, langs, commits] = await Promise.all([
    quiet(readme(repo)),
    quiet(github(`/repos/${repo.full_name}/languages`)),
    quiet(github(`/repos/${repo.full_name}/commits?per_page=10`)),
  ]);
  const parts = [];

  const text = md ? readmeText(md) : { title: '', paras: [] };
  const same = (a, b) => a.toLowerCase().replace(/\W/g, '') === b.toLowerCase().replace(/\W/g, '');
  if (text.title && text.title.length < 60 && !same(text.title, repo.name)) parts.push(el('p', 'aka', text.title));
  text.paras.filter((p) => !same(p, repo.description || '')).forEach((p) => parts.push(el('p', null, p)));

  const all = Object.entries(langs || {});
  const total = all.reduce((n, [, v]) => n + v, 0);
  if (total) {
    const top = all.map(([name, v]) => [name, (v / total) * 100]).filter(([, p]) => p >= 1).slice(0, 5);
    const bar = el('div', 'bar');
    const key = el('div', 'key');
    top.forEach(([name, p]) => {
      const dot = langDot(name);
      const piece = el('i');
      piece.style.width = `${p}%`;
      piece.style.background = dot.style.background;
      bar.append(piece);
      const k = el('span');
      k.append(dot, `${name} ${Math.round(p)}%`);
      key.append(k);
    });
    parts.push(bar, key);
  }

  const work = recentWork(commits || []);
  if (work.length) {
    const ul = el('ul', 'work');
    work.forEach((w) => {
      const li = el('li');
      li.append(el('span', null, w.text));
      if (w.date) li.append(el('time', null, monthYear(w.date)));
      ul.append(li);
    });
    parts.push(el('h4', null, 'Recent work'), ul);
  }
  box.append(...parts);
}
