# 掃描遊戲裡實際用到的字，重新產生字型子集。用法: python fonts.py <專案> [輸出資料夾]
# 先安裝 fonttools 與 brotli，並把原始字型放進 tools/fontsrc/，檔名 900H.ttf、600SB.ttf
# 來源：github.com/chiron-fonts/chiron-go-round-tc 的 STATIC_TTF/ChironGoRoundTC-900H.ttf 與 -600SB.ttf
import re, sys, glob, os, subprocess
root = sys.argv[1]; src = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fontsrc'); text = ''
for f in glob.glob(root + '/js/*.js') + [root + '/index.html']:
    t = open(f, encoding='utf8').read(); t = re.sub(r'/\*.*?\*/', '', t, flags=re.S); t = re.sub(r'<!--.*?-->', '', t, flags=re.S); t = re.sub(r'(^|[\s;{}),])//[^\n]*', r'\1', t); text += t
chars = {c for c in text if ord(c) > 0x7e} | {chr(i) for i in range(0x20, 0x7f)} | set('，。！？：；「」、…×＋－·★☆')
from fontTools.ttLib import TTFont
for w, out in (('900H', 'game-900'), ('600SB', 'game-600')):
    cm = TTFont(f'{src}/{w}.ttf', lazy=True).getBestCmap(); miss = [c for c in chars if ord(c) not in cm]
    open(f'{src}/chars.txt', 'w', encoding='utf8').write(''.join(sorted(chars)))
    subprocess.run([sys.executable, '-m', 'fontTools.subset', f'{src}/{w}.ttf', f'--text-file={src}/chars.txt', '--flavor=woff2', '--layout-features=kern,palt,tnum', f'--output-file={sys.argv[2] if len(sys.argv) > 2 else root + "/fonts"}/{out}.woff2'], check=True)
    print(out, len(chars), '字；字型裡沒有：', ''.join(miss))
old = None
