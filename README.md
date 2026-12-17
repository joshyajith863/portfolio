# Ajith Joshy · Portfolio

A one-page portfolio with a continuous 3D scroll: each block rolls in and out as
if the page were wrapped round a drum, while a field of contribution-graph
squares flies past behind it.

- Plain HTML, CSS and JavaScript. No build step, no dependencies.
- Fonts (Instrument Serif and Inter, SIL Open Font License) are self-hosted in `fonts/`.
- With reduced motion turned on, or without JavaScript, it falls back to a normal flat page.

## Edit

- Text and projects: `index.html`
- Colours and type: the variables at the top of `style.css`
- 3D motion (drum tilt, portrait depth, squares, card tilt): `main.js`

## Run locally

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Publish with GitHub Pages

Settings → Pages → Build and deployment → Source: **Deploy from a branch**,
Branch: **main**, folder **/ (root)**. The site appears at
`https://<username>.github.io/<repo>/`.
