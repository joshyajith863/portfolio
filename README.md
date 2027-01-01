# Ajith Joshy · Portfolio and resume

https://joshyajith863.github.io/portfolio/

One black page with a 3D wall clock behind it as a watermark, its right half coming
out of the left edge of the screen. The page drives the time: the minute hand makes one
turn per project and points at the one being read, and the hour hand moves on to that
project's numeral. "Download resume" prints a plain white version.

Projects are fetched live from the GitHub API in the visitor's browser (public repos,
newest first, no empty repos or forks, up to 12). Each project's text comes from its
description, README, languages and latest commits, so edit those on GitHub to change it.

- `index.html`: name, links, summary and skills
- `site.css`: colours, type, layout and the print version
- `site.js`: GitHub data and the project list
- `details.js`: the README text, languages and recent work of each project
- `clock.js`: the 3D clock (colours, sizes and speed)
- `gas.js`, `smoke.js`: the smoke in the background
- `portrait.js`: the photo forming out of the smoke (`portrait.webp`)
- `resume/`, `404.html`: send old and mistyped links to the page
- `vendor/three.js`: a subset of three.js (MIT License)
- `fonts/`: Instrument Serif and Inter (SIL Open Font License)

## Run locally

```sh
python3 -m http.server 8000
```
