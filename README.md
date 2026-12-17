# Ajith Joshy · Portfolio

A one-page portfolio with a 3D scroll: scrolling moves a camera forward through
each section, past drifting contribution-graph squares.

- Plain HTML, CSS and JavaScript. No build step, no dependencies.
- Fonts (Instrument Serif and Inter, SIL Open Font License) are self-hosted in `fonts/`.
- With reduced motion turned on, or without JavaScript, it falls back to a normal flat page.

## Edit

- Text and projects: `index.html`
- Colours and type: the variables at the top of `style.css`
- 3D motion (section spacing, camera easing, squares): `main.js`

## Run locally

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Publish with GitHub Pages

Settings → Pages → Build and deployment → Source: **Deploy from a branch**,
Branch: **main**, folder **/ (root)**. The site appears at
`https://<username>.github.io/<repo>/`.
