"""Build the site into _site/. GitHub runs this after every push to main.

Fills the "build:" markers in index.html and stories.html from:
  partials/                                           shared head, header and footer
  content/toldos-he.txt, content/toldos-en.txt        biography text
  content/biography-he.pdf, content/biography-en.pdf  optional downloads
  gallery/                                            photos in file name order, captions in .txt files
  stories/                                            stories, newest first

To preview: python build.py && python -m http.server -d _site
"""
import datetime
import hashlib
import html
import re
import shutil
from pathlib import Path

from PIL import Image, ImageOps

try:
    from pillow_heif import register_heif_opener
    register_heif_opener()  # iPhone photos
except ImportError:
    pass
try:
    import pypdfium2
except ImportError:
    pypdfium2 = None

ROOT = Path(__file__).resolve().parent
OUT = ROOT / '_site'
PHOTO_TYPES = {'.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif', '.tif', '.tiff', '.pdf'}
IGNORED = {'readme.txt', 'thumbs.db', 'desktop.ini', '.ds_store'}
ASSETS = ['style.css', 'site.js', 'donate.js', 'config.js']


def warn(message):
    print(f'::warning::{message}')


def files_in(folder):
    path = ROOT / folder
    found = path.iterdir() if path.is_dir() else []
    return [p for p in found if p.is_file() and p.name.lower() not in IGNORED]


def read_text(path):
    data = path.read_bytes()
    try:
        return data.decode('utf-8-sig')  # Notepad may add a byte order mark
    except UnicodeDecodeError:
        warn(f'{path.name} is not UTF-8, so it was read as Windows Hebrew. Check how it looks.')
        return data.decode('cp1255', errors='replace')


def blocks(text):
    return [' '.join(b.split()) for b in re.split(r'\n\s*\n', text.strip()) if b.strip()]


def to_html(parts):
    """Each part is a paragraph. One starting with "## " is a heading."""
    out = []
    for part in parts:
        part = html.escape(part, quote=False)
        out.append(f'<h3>{part[3:]}</h3>' if part.startswith('## ') else f'<p>{part}</p>')
    return '\n'.join(out)


def toldos(lang):
    parts = blocks(read_text(ROOT / 'content' / f'toldos-{lang}.txt'))
    if not parts:
        raise SystemExit(f'content/toldos-{lang}.txt is empty')
    return to_html(parts)


def downloads():
    """One button per language. If only one PDF exists, both languages offer it."""
    pdfs = {lang: ROOT / 'content' / f'biography-{lang}.pdf' for lang in ('he', 'en')}
    found = {lang: path for lang, path in pdfs.items() if path.exists()}
    if not found:
        return ''
    labels = {'he': 'להורדת התולדות בשלמותן', 'en': 'Download the full biography'}
    out = []
    for lang, label in labels.items():
        path = found.get(lang) or next(iter(found.values()))
        shutil.copy2(path, OUT / path.name)
        size = max(path.stat().st_size / 1e6, 0.1)
        out.append(f'<a class="btn ghost" lang="{lang}" href="{path.name}" download>{label} '
                   f'<bdi>(PDF, {size:.1f} MB)</bdi></a>')
    return '\n'.join(out)


def stories():
    """stories/2026-12-22.txt: first paragraph is the title, the rest is the story.

    Text after the date keeps names unique: 2026-12-22-refuah.txt. A story shows in
    both languages, unless it has a matching pair ending in -he and -en.
    """
    found = files_in('stories')
    names = {p.stem.lower() for p in found}
    items = []
    for path in found:
        if path.suffix.lower() != '.txt':
            warn(f'stories/{path.name} was skipped: stories must be .txt files')
            continue
        title, *body = blocks(read_text(path)) or ['']
        if not body:
            warn(f'stories/{path.name} was skipped: it needs a title, a blank line, then the story')
            continue
        stem = path.stem.lower()
        is_hebrew = len(re.findall('[א-ת]', ' '.join(body))) > len(re.findall('[a-z]', ' '.join(body), re.I))
        # The page hides lang="he" from English readers and lang="en" from Hebrew
        # readers. The longer codes below are never hidden.
        lang = 'he-IL' if is_hebrew else 'en-US'
        for mine, other in (('he', 'en'), ('en', 'he')):
            if stem.endswith(f'-{mine}') and f'{stem[:-3]}-{other}' in names:
                lang = mine
        date = ''
        match = re.match(r'\d{4}-\d{2}-\d{2}', stem)
        if match:
            try:
                date = datetime.date.fromisoformat(match[0]).isoformat()
            except ValueError:
                warn(f'stories/{path.name} has an impossible date, so none is shown')
        when = f'<time datetime="{date}">{date}</time>' if date else ''
        items.append((date, stem, f'<article id="{html.escape(stem)}" lang="{lang}" dir="{"rtl" if is_hebrew else "ltr"}">\n'
                      f'<h2>{html.escape(title.removeprefix("## "), quote=False)}</h2>\n{when}\n{to_html(body)}\n</article>'))
    print(f'{len(items)} stories')
    if not items:
        return ('<p class="empty"><span lang="en">No stories have been posted yet.</span>'
                '<span lang="he">עדיין לא נדפסו כאן סיפורים.</span></p>')
    items.sort(key=lambda item: item[:2], reverse=True)
    return '\n'.join(item[2] for item in items)


def natural(path):
    return [int(p) if p.isdigit() else p.lower() for p in re.split(r'(\d+)', path.name)]


def caption(photo):
    """01 name.txt captions 01 name.jpg: Hebrew on line 1, English on line 2.

    With only one line, both languages show it. With no text file, a Hebrew file
    name is the caption, without its number. Camera names like IMG_1234 are not.
    """
    path = photo.with_suffix('.txt')
    lines = [s.strip() for s in read_text(path).splitlines() if s.strip()] if path.exists() else []
    if not lines and re.search('[א-ת]', photo.stem):
        name = re.sub(r"^\d+[\s._-]*", '', photo.stem)
        lines = [' '.join(name.replace("''", '״').replace("'", '׳').split())]
    if not lines:
        return '', ''
    if len(lines) > 2:
        warn(f'gallery/{path.name}: only the first two lines are used')
    he, en = (html.escape(s) for s in (lines[0], lines[1] if len(lines) > 1 else lines[0]))
    return he, en


def open_photo(path):
    if path.suffix.lower() == '.pdf':  # a scanned page: show page 1
        if pypdfium2 is None:
            raise RuntimeError('PDF support is not installed')
        with pypdfium2.PdfDocument(path) as pdf:
            page = pdf[0]
            return page.render(scale=1800 / max(page.get_size())).to_pil().convert('RGB')
    with Image.open(path) as source:
        return ImageOps.exif_transpose(source).convert('RGB')


def gallery():
    out_dir = OUT / 'gallery'
    out_dir.mkdir()
    items = []
    found = sorted(files_in('gallery'), key=natural)
    photo_stems = {p.stem for p in found if p.suffix.lower() in PHOTO_TYPES}
    for path in found:
        if path.suffix.lower() == '.txt':
            if path.stem not in photo_stems:
                warn(f'gallery/{path.name} has no photo with the same name')
            continue
        if path.suffix.lower() not in PHOTO_TYPES:
            warn(f'gallery/{path.name} was skipped: not a supported photo type')
            continue
        try:
            photo = open_photo(path)
        except Exception as error:  # one bad file must not take the site down
            warn(f'gallery/{path.name} was skipped: {error}')
            continue
        name = hashlib.sha256(path.read_bytes()).hexdigest()[:12]
        for suffix, limit in (('', 2000), ('-small', 900)):
            copy = photo.copy()
            copy.thumbnail((limit, limit), Image.Resampling.LANCZOS)
            copy.info.clear()  # drop metadata, including any GPS location
            copy.save(out_dir / f'{name}{suffix}.jpg', quality=84, optimize=True, progressive=True)
        he, en = caption(path)
        n = len(items) + 1
        text = (f'<figcaption><span lang="he" dir="auto">{he}</span><span lang="en" dir="auto">{en}</span></figcaption>'
                if he else '')
        items.append(
            f'<figure style="--r:{min(copy.width / copy.height, 1.8):.3f};--w:{max(copy.width, 260)}px"><a href="gallery/{name}.jpg">'
            f'<img src="gallery/{name}-small.jpg" width="{copy.width}" height="{copy.height}" '
            f'loading="lazy" alt="{en or f"Photo {n}"}"></a>{text}</figure>')
    print(f'{len(items)} gallery photos')
    return '\n'.join(items)


def main():
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()
    photos = gallery()
    values = {p.stem: p.read_text(encoding='utf-8').strip() for p in (ROOT / 'partials').glob('*.html')}
    values |= {'toldos-he': toldos('he'), 'toldos-en': toldos('en'), 'downloads': downloads(),
               'photos': photos, 'stories': stories()}
    versions = {}
    for name in ASSETS:
        data = (ROOT / name).read_bytes()
        (OUT / name).write_bytes(data)
        versions[name] = hashlib.sha256(data).hexdigest()[:8]

    for file in ('index.html', 'stories.html'):
        page = (ROOT / file).read_text(encoding='utf-8')
        page = re.sub(r'<!-- build:([\w-]+) -->', lambda m: values[m[1]], page)
        if not photos:  # no empty section, and no menu link to it
            page = re.sub(r'<!-- gallery-start -->.*?<!-- gallery-end -->', '', page, flags=re.S)
        if file == 'index.html':
            page = page.replace('href="index.html#', 'href="#')
        for name, version in versions.items():
            # A changed file gets a new address, so browsers never pair old styles with a new page.
            page = page.replace(f'"{name}"', f'"{name}?v={version}"')
        (OUT / file).write_text(page, encoding='utf-8', newline='\n')
    shutil.copytree(ROOT / 'img', OUT / 'img')


if __name__ == '__main__':
    main()
