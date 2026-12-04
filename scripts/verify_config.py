"""Verify that a global-site copy replaces every generated ID, without changing KR."""
import json
from pathlib import Path
import subprocess
import tempfile
from build import ROOT, build

kr_path = ROOT / 'config' / 'kr.json'
original = kr_path.read_bytes()
config = json.loads(original)
old_ids = [target['id'] for target in config['targets'].values()]
for target in config['targets'].values():
    target['id'] = target['id'][:-1] + ('0' if target['id'][-1] != '0' else '1')
config['text']['loginTitle'] = 'Sign "in" \\ test'
config['product']['options']['colorTitles'] = ['Colour']
config['product']['options']['optionalSuffixes'] = ['(Optional)']
config['product']['options']['lensTitleKeywords'] = [['add', 'lens']]
option_text = 'Choose "a lens" — don\'t close </script> \\ test\n다음 줄\u2028끝'
config['product']['options']['text']['optionalPlaceholder'] = option_text
with tempfile.NamedTemporaryFile(dir=ROOT / 'config', suffix='.json', mode='w', delete=False) as file:
    json.dump(config, file)
    site = Path(file.name).stem
try:
    with tempfile.TemporaryDirectory() as directory:
        output = Path(directory)
        build(site, output)
        contents = '\n'.join(path.read_text() for path in (output / 'assets').iterdir())
        for old in old_ids:
            assert old not in contents, f'Old site ID remained: {old}'
        for target in config['targets'].values():
            assert target['id'] in contents, f'Missing replacement: {target["id"]}'
        product_js = (output / 'assets' / 'product.js').read_text()
        # New option translations are full JSON literals, safe for inline <script> too.
        assert '</script>' not in product_js
        subprocess_result = subprocess.run(
            ['node', '-e', 'let window = {};\n' + product_js.split('})();', 1)[0] +
             '})();\nprocess.stdout.write(window.__gngrProductOptions.text.optionalPlaceholder);'],
            capture_output=True, text=True, check=True,
        )
        assert subprocess_result.stdout == option_text
        assert kr_path.read_bytes() == original
    print(f'PASS global-site copy replaces all {len(old_ids)} remaining IDs and escapes translations; KR unchanged')
finally:
    (ROOT / 'config' / f'{site}.json').unlink()
