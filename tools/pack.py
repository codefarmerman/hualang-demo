"""发版前跑一次：python tools/pack.py
1. 字体只留页面用到的字（要装 fonttools 和 brotli，字体取自 Windows 自带的 Noto Sans SC）；
2. 给脚本和样式打上版本号，离线缓存的清单一起更新。内容没变，版本号就不变。
只想更新版本号、不动字体：python tools/pack.py --no-font
"""
import hashlib, pathlib, re, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
FONT = pathlib.Path('C:/Windows/Fonts/NotoSansSC-VF.ttf')
SOURCES = [ROOT / 'index.html', *sorted((ROOT / 'js').glob('*.js')), *sorted((ROOT / 'css').glob('*.css'))]
STAMP = re.compile(r'\?v=\w+')


def subset_font():
    ascii_chars = {chr(c) for c in range(32, 127)}
    text = ''.join(sorted(ascii_chars | {c for f in SOURCES for c in f.read_text('utf-8') if ord(c) > 126}))
    listing = ROOT / 'tools' / 'chars.txt'
    listing.write_text(text, 'utf-8')
    try:
        subprocess.run([sys.executable, '-m', 'fontTools.subset', str(FONT), f'--text-file={listing}', '--flavor=woff2',
                        '--layout-features=kern,tnum,palt', f'--output-file={ROOT / "css" / "yard.woff2"}'], check=True)
    finally:
        listing.unlink()


def bare(path):
    return STAMP.sub('', path.read_text('utf-8')).encode()


def main():
    if '--no-font' not in sys.argv:
        subset_font()
    assets = [*sorted((ROOT / 'img').glob('*.webp')), ROOT / 'css' / 'yard.woff2']
    icons = [ROOT / 'manifest.webmanifest', *sorted(ROOT.glob('icon-*.png'))]
    digest = hashlib.sha256()
    for f in SOURCES:
        digest.update(bare(f))
    for f in [*assets, *icons]:
        digest.update(f.read_bytes())
    version = digest.hexdigest()[:10]

    page = STAMP.sub('', (ROOT / 'index.html').read_text('utf-8'))
    page = re.sub(r'((?:js|css)/[\w-]+\.(?:js|css|woff2))"', rf'\1?v={version}"', page)
    (ROOT / 'index.html').write_text(page, 'utf-8', newline='\n')
    base = ROOT / 'css' / 'base.css'
    base.write_text(re.sub(r'yard\.woff2(\?v=\w+)?', f'yard.woff2?v={version}', base.read_text('utf-8')), 'utf-8', newline='\n')

    files = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png',
             *(f'{f.parent.name}/{f.name}?v={version}' for f in SOURCES[1:]), f'css/yard.woff2?v={version}',
             *(f'img/{f.name}' for f in assets[:-1])]
    sw = (ROOT / 'sw.js').read_text('utf-8')
    sw = re.sub(r"const CACHE = '[^']*';", f"const CACHE = 'hualang-{version}';", sw)
    sw = re.sub(r'const FILES = \[.*?\];', 'const FILES = [\n' + ''.join(f"  '{f}',\n" for f in files) + '];', sw, flags=re.S)
    (ROOT / 'sw.js').write_text(sw, 'utf-8', newline='\n')
    print('版本号', version, '，文件', len(files), '个')


if __name__ == '__main__':
    main()
