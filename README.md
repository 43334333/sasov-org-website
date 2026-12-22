# sasov.org

Static site for the Ohel of the Sasov Rebbe, Rabbi Elazar Rubin. Plain HTML, CSS and JavaScript with no build step, served by GitHub Pages from `main`.

- **Text:** `index.html`. Every string appears twice, as `lang="en"` and `lang="he"`. Change both.
- **Yahrzeit event:** the `#event` block hides itself after its `data-ends` time. The next 16 Teves date is calculated automatically.
- **Kvittel:** opens the visitor's own email app, addressed to info@sasov.org. Nothing is stored.
- **Donations:** Sola (Cardknox) iFields with the Apps Script backend used by notzer.org. The card form appears once the three public values in `config.js` are filled in.

## Turning donations on

1. In the Apps Script project, set the secret keys as Script Properties and register the campaign code `sasov-ohel`.
2. Put the web app URL, iFields key and Turnstile **site** key in `config.js`. Allow sasov.org and www.sasov.org in the Turnstile widget settings.
3. Make a sandbox donation, then a small real one, before announcing it.

Secret keys must never be committed here: this repository is public.
