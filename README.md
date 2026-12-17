# Ajith Joshy · Portfolio

A one-page portfolio that flows as you scroll: each section fades up into place,
groups follow one after another, and the portrait drifts gently behind the name.

- Plain HTML, CSS and JavaScript. No build step, no dependencies.
- Fonts (Instrument Serif and Inter, SIL Open Font License) are self-hosted in `fonts/`.
- With reduced motion turned on, or without JavaScript, everything simply shows.

## Edit

- Text and projects: `index.html`
- Colours and type: the variables at the top of `style.css`
- Scroll animations: the `data-reveal` and `data-stagger` attributes in `index.html`, timings in `style.css`

## Run locally

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Publish with GitHub Pages

Settings → Pages → Build and deployment → Source: **Deploy from a branch**,
Branch: **main**, folder **/ (root)**. The site appears at
`https://<username>.github.io/<repo>/`.
