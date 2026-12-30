# Ajith Joshy · Portfolio

A clean one-page portfolio: a sticky menu, compact sections that scroll like a
normal web page, and a gentle fade as content comes into view.

- Plain HTML, CSS and JavaScript. No build step.
- Fonts (Instrument Serif and Inter, SIL Open Font License) are self-hosted in `fonts/`.
- Opens with a loading screen: a white outline of my face, drawn in smoke, that gathers,
  holds while the page loads, then blows away (`intro.js`, outline in `img/face-lines.webp`).
  A click, tap or key skips it.
- With reduced motion turned on, or without JavaScript, everything simply shows.

## Resume

`resume/` is a black resume page with a 3D wall clock behind it as a watermark, its
right half coming out of the left edge of the screen. The page drives the time: the
minute hand makes one turn per project and points at the one being read, and the hour
hand moves on to that project's numeral. Projects are fetched live from
the GitHub API in the visitor's browser (public repos, newest first, no empty repos or forks,
up to 12). Each project's text comes from its description, README,
languages and latest commits, so edit those on GitHub to change it.

- `resume/resume.js`: GitHub data and the project list
- `resume/details.js`: the README text, languages and recent work of each project
- `resume/clock.js`: the 3D clock (colours, sizes and speed)
- `resume/gas.js`: the smoke in the background
- `resume/portrait.js`: the photo forming out of the smoke (`resume/portrait.webp`)
- `resume/vendor/three.js`: a subset of three.js (MIT License)

## Edit

- Text and projects: `index.html`
- Colours and type: the variables at the top of `style.css`
- Fade-in animations: the `data-reveal` and `data-stagger` attributes in `index.html`, timings in `style.css`

## Run locally

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Publish with GitHub Pages

Settings → Pages → Build and deployment → Source: **Deploy from a branch**,
Branch: **main**, folder **/ (root)**. The site appears at
`https://<username>.github.io/<repo>/`.
