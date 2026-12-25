# Puts Hudson's clips that go together into one file each, voice/pack-<name>.mp3, and writes js/packs.js, which says where each clip starts.
# Run it from the project folder after adding clips of these kinds to voice/. Clips already packed are kept.
import os, re, json
GROUPS = {'wx': ['wx', 'wxt', 'wxc', 'wxa', 'wxn', 'wxm', 'wxs', 'wxh', 'wxb', 'wxtip', 'wxfun'], 'rc': ['rc', 'rcl', 'rcr'], 'vac': ['vac', 'vh', 'vb', 'vm'], 'lap': ['lap'], 'ride': ['wdis', 'wdalt', 'wdback', 'rd'], 'cop': ['cop'], 'fact': ['fact'], 'sride': ['sride'], 'mono': ['mono', 'mfact', 'nova', 'merry', 'delay', 'bn'], 'disney': ['dis', 'disto', 'disnext', 'dfact', 'wait'], 'time': ['in', 'min'], 'show': ['guess', 'hit', 'season', 'break', 'tour', 'nye'], 'air-path': ['pc', 'pt'], 'air-sub': ['sc', 'st'], 'air-metro': ['mc', 'mt'], 'air-jersey': ['jc', 'jt'], 'air-bus': ['bc', 'bt'], 'bus': ['bus', 'busride', 'busnext'], 'air-disney': ['dc', 'dt', 'kc', 'kt'], 'radio': ['radio', 'heard', 'why', 'mins', 'tip'], 'parks': ['sight'], 'rides': ['wdlong', 'wdmin', 'wdshut', 'wdopen'], 'crowd': ['crowd', 'dig', 'down', 'downfor', 'wdown'], 'stay': ['stay'], 'sky': ['sky', 'skyto', 'skynext', 'sfact'], 'mb': ['mbstop', 'mbwhy', 'mbsend', 'mbin', 'mbsay', 'mbnew'], 'par': ['par', 'pal', 'mom', 'dsp', 'gst'], 'shop': ['shop', 'dawn'], 'desk': ['sd', 'hud'], 'fw': ['fw'], 'santa': ['santa', 'sn'], 'race': ['race'], 'blip': ['blip', 'blipd'], 'hrs': ['hrs'], 'cab': ['cab', 'cabto'], 'act': ['act'], 'metro': ['mn', 'mnext', 'mride', 'mgo', 'mbusy', 'mlate', 'mtime', 'mnalert'], 'njt': ['nj', 'njride', 'njnext']}
have = {}
if os.path.exists('js/packs.js'):
    for k, (g, a, n) in json.loads(open('js/packs.js').read().split('PACKED = ')[1].rstrip().rstrip(';')).items(): have[k] = open(f'voice/pack-{g}.mp3', 'rb').read()[a:a + n]
new = [f for f in sorted(os.listdir('voice')) if any(f.split('-')[0] in v for v in GROUPS.values()) and f.endswith('.mp3')]
for f in new: have[f[:-4]] = open('voice/' + f, 'rb').read()
where = {}
for g, kinds in GROUPS.items():
    data = b''
    for k in sorted(k for k in have if k.split('-')[0] in kinds): where[k] = [g, len(data), len(have[k])]; data += have[k]
    open(f'voice/pack-{g}.mp3', 'wb').write(data); print(g, len(data) // 1024, 'KB')
open('js/packs.js', 'w').write('// Clips kept together in voice/pack-<name>.mp3: [name, first byte, length]. Written by tools/packs.py.\nexport const PACKED = ' + json.dumps(where, separators=(',', ':')) + ';\n')
for f in new: os.remove('voice/' + f)
print(len(where), 'clips packed')
