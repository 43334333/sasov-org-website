# sasov.org

Site for the Ohel of the Sasov Rebbe, Rabbi Elazar Rubin. After every push to `main`, GitHub runs `build.py` and publishes the result, usually within two minutes. The repository's Actions tab shows each run and names any file it skipped.

## Updating the site

- **Photos:** add or remove files in `gallery/`. They show in file name order. A Hebrew file name becomes the caption, without its number. To reword it or add English, add a `.txt` with the same name: Hebrew on line 1, English on line 2. With no photos, the section is hidden.
- **Stories:** add a text file to `stories/`. See `stories/README.txt`.
- **Toldos:** edit `content/toldos-he.txt` and `content/toldos-en.txt`. Leave a blank line between paragraphs. For a heading, start a paragraph with `## `.
- **Biography PDF:** save it as `content/biography-he.pdf` or `content/biography-en.pdf`. A download button appears. If there is only one, both languages offer it.
- **Everything else:** `index.html`, `stories.html` and `partials/`. Every string appears twice, as `lang="en"` and `lang="he"`. Change both. Some messages are in `site.js`.

GitHub refuses files over 100 MB. To preview: `pip install -r requirements.txt`, `python build.py`, then `python -m http.server -d _site`.

## Notes

- The page opens in Hebrew. Link to `?lang=en` for English.
- **Yahrzeit event:** the `#event` block hides itself after its `data-ends` time. The next 16 Teves date is calculated automatically.
- **Kvittel:** opens the visitor's own email app, addressed to info@sasov.org. Nothing is stored.
- **Donations:** the donation section embeds the Ohel’s hosted Sola PaymentSITE. Edit the iframe and the direct checkout link in `index.html` when the PaymentSITE address changes.
