#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""No third-party dependencies. Central IDs -> CSS/JS -> GitHub Pages."""
import argparse
import hashlib
import html
import json
from pathlib import Path
import re
import shutil
import subprocess

ROOT = Path(__file__).resolve().parents[1]
MODULES = {
    'common': ['common'],
    'common-full': ['common', 'account'],
    'menu': ['menu'],
    'mobile-menu': ['mobile-menu'],
    'account': ['account'],
    'curation': ['pages/curation'],
    'about': ['pages/about'],
    'product': ['pages/product-options', 'pages/product-layout', 'pages/product-hidden', 'pages/product-recommendation',
                'pages/product-colors', 'pages/product-benefits'],
    'product-accordion': ['pages/product-accordion', 'pages/product-position'],
}


def render(text, config):
    def replace(match):
        key = match[1]
        if key.startswith('json.'):
            value = config
            for part in key[5:].split('.'):
                value = value[part]
            # Full JSON literals also remain safe when the generated JS is pasted into <script>.
            return json.dumps(value, ensure_ascii=False).replace('<', '\\u003c').replace('\u2028', '\\u2028').replace('\u2029', '\\u2029')
        if key.startswith('text.'):
            # Tokens appear inside JS quoted strings. Preserve escaping.
            return json.dumps(config['text'][key[5:]], ensure_ascii=False)[1:-1]
        return config['targets'][key]['id']
    return re.sub(r'\{\{([A-Za-z][A-Za-z0-9_.]*)\}\}', replace, text)


def build(site, out):
    config = json.loads((ROOT / 'config' / f'{site}.json').read_text())
    for key, target in config['targets'].items():
        if not re.fullmatch(r'[sw][0-9a-f]{8,}', target['id']):
            raise ValueError(f'Invalid ID for {key}: {target["id"]}')
        if not target.get('name'):
            raise ValueError(f'Missing readable name for {key}')
    out.mkdir(parents=True, exist_ok=True)
    assets = out / 'assets'
    assets.mkdir(exist_ok=True)
    # Retired modules must not survive a local rebuild or be published again.
    for retired in ('board',):
        for path in assets.glob(f'{retired}.*'):
            path.unlink()
    manifest = {}
    for module, sources in MODULES.items():
        for extension in ('css', 'js'):
            chunks = []
            for source in sources:
                if source == 'pages/product-hidden' and not config['product']['hideRecommendation']:
                    continue
                path = ROOT / 'src' / f'{source}.{extension}'
                if path.exists():
                    chunks.append(render(path.read_text(), config))
            if not chunks:
                continue
            content = '\n\n'.join(chunks)
            if len(sources) > 1:
                section_number = [0]
                def renumber(match):
                    section_number[0] += 1
                    return match[1] + str(section_number[0]) + '. ' + match[2]
                content = re.sub(r'(/\* ={8,}\n\s*)\d+\. ([^\n]+)', renumber, content)

            if re.search(r'\{\{[A-Za-z]', content):
                raise ValueError(f'Unresolved token in {module}.{extension}')
            # Fail a deployment if JS syntax is invalid.
            if extension == 'js':
                subprocess.run(['node', '--check', '-'], input=content, text=True, check=True)
            digest = hashlib.sha256(content.encode()).hexdigest()[:12]
            filename = f'{module}.{digest}.{extension}'
            (assets / filename).write_text(content)
            # Stable URLs for direct CSS/JS use are available as well.
            (assets / f'{module}.{extension}').write_text(content)
            manifest.setdefault(module, {})[extension] = filename
    (out / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
    (out / '.nojekyll').touch()
    loader = (ROOT / 'scripts' / 'loader.js').read_text().replace('/* GNGR_MANIFEST */ {}', json.dumps(manifest))
    (out / 'loader.js').write_text(loader)
    make_index(out, config, manifest, site)
    return manifest


def make_index(out, config, manifest, site):
    base = 'https://padoo-studio.github.io/gngr-custom/' + ('' if site == 'kr' else site + '/')
    labels = {'common': '공통 코드 · 게시판',
              'common-full': '공통 통합본 · 로그인·회원가입 포함',
              'menu': '메뉴', 'mobile-menu': '모바일 메뉴', 'account': '로그인·회원가입',
              'about': '어바웃 페이지',
              'product': '상품 상세 페이지',
              'product-accordion': '상품 설명 아코디언 (단독 연결)'}
    snippets = {}
    for key, files in manifest.items():
        tags = []
        if 'css' in files:
            tags.append(f'<link rel="stylesheet" href="{base}assets/{key}.css">')
        if 'js' in files:
            tags.append(f'<script src="{base}assets/{key}.js" defer></script>')
        snippets[key] = '\n'.join(tags)
    sections = []
    for key, label in labels.items():
        snippet = snippets[key]
        location = ('사이트 공통 Header Code에 아래 두 줄을 넣습니다. 기존 공통 인라인 CSS·JS를 '
                    '이 연결로 교체합니다. 로그인·회원가입 연결은 기존 상태를 유지합니다.'
                    if key == 'common' else '해당 코드 위젯의 기존 CSS·JS를 제거한 후 아래 코드로 교체하세요.')
        if key == 'mobile-menu':
            location = ('사이트 공통 Header Code에 아래 두 줄을 넣습니다. 기존 모바일 메뉴 패딩·언어 팝업 CSS와 '
                        '현재 페이지 경로 펼침 스크립트만 이 연결로 교체합니다. 공통·PC 메뉴·로그인 코드는 유지하세요. '
                        '한국어·영어·일본어 사이트에 같은 주소를 사용할 수 있습니다.')
        if key == 'common-full':
            location = ('2026-12-08 첨부 공통 코드의 CSS·스크립트와 로그인·회원가입을 함께 연결합니다. '
                        '기존 공통+로그인 인라인 코드 전체 또는 common.css/js·account.css/js 연결을 아래 두 줄로 교체하세요. '
                        '메뉴·모바일 메뉴·어바웃·상품 상세·별도 게시판 코드는 유지합니다.')
        sections.append(f'<section id="{key}"><h2>{html.escape(label)}</h2>'
                        f'<p>{location}</p>'
                        f'<pre><code>{html.escape(snippet)}</code></pre>'
                        f'<button type="button" data-copy="{key}">연결 코드 복사</button>'
                        f'<span role="status" id="copied-{key}"></span></section>')
    rows = ''.join(f'<tr><td>{html.escape(key)}</td><td>{html.escape(t["name"])}</td>'
                   f'<td><code>{html.escape(t["id"])}</code></td><td>{html.escape(t["module"])}</td></tr>'
                   for key, t in config['targets'].items())
    snippets_json = json.dumps(snippets, ensure_ascii=False).replace('<', '\\u003c')
    css = '''body{font:15px/1.65 system-ui,sans-serif;color:#222;background:#faf9f6;margin:0;padding:40px 24px}main{max-width:1050px;margin:auto}h1{font-size:28px}h2{font-size:18px}section{background:white;border:1px solid #ddd;padding:22px;margin:18px 0;border-radius:8px}pre{overflow:auto;padding:16px;background:#f3f3f3;font-size:13px}table{width:100%;border-collapse:collapse;font-size:13px}th,td{padding:10px;border-bottom:1px solid #ddd;text-align:left}button{padding:9px 15px;background:#222;color:white;border:0;border-radius:4px;cursor:pointer}a{color:#a6302b}.table-wrap{overflow:auto}li{margin:8px 0}small{color:#666}'''
    text = f'''<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>GNGR 코드 연결 안내</title><style>{css}</style><main>
<h1>GNGR 코드 연결 안내</h1><p>코드는 GitHub에서 수정하고, 아임웹에는 아래 연결 코드만 넣습니다.</p>
<p><a href="https://github.com/padoo-studio/gngr-custom">GitHub 저장소</a> · <a href="https://github.com/padoo-studio/gngr-custom/blob/main/config/kr.json">섹션·위젯 ID 설정</a> · <a href="https://github.com/padoo-studio/gngr-custom/blob/main/README.md">수정·복제·복구 설명</a></p>
<section><h2>적용 순서</h2><p><strong>공통 코드는 2026-12-02 첨부본을 기준으로 다시 외부 배포합니다. 게시판 공통도 포함합니다.</strong></p><ol><li>사이트 공통 Header Code에 common.css와 common.js를 직접 연결합니다. 기존 공통 인라인 코드만 이 연결로 교체합니다.</li><li>메뉴·로그인·회원가입은 기존 연결 상태를 유지합니다. board 외부 모듈은 사용하지 않습니다.</li><li>큐레이션 코드는 해당 페이지에 직접 유지합니다. 어바웃·상품 상세는 해당 페이지에 외부 연결합니다.</li><li>페이지별 CSS는 해당 페이지 헤더 또는 페이지 맨 위 코드 위젯에 넣습니다. 상품 설명·아코디언 HTML은 유지하세요.</li><li>수정 후 실제 화면과 상품 옵션·결제·구매평·로그인 동작을 확인합니다.</li></ol><p>상품 상세 리뉴얼 코드와 추천상품 섹션이 활성화되어 있습니다.</p></section>
{''.join(sections)}<section><h2>섹션·위젯 ID 목록</h2><p>이름이 불확실한 항목은 ‘확인 필요’로 표시했습니다. 글로벌 복제 시 ID와 표시 문구를 사이트 설정에서 바꾸세요.</p><div class="table-wrap"><table><thead><tr><th>관리 키</th><th>영역 이름·용도</th><th>ID</th><th>모듈</th></tr></thead><tbody>{rows}</tbody></table></div></section>
<p>큐레이션은 사이트 직접 삽입 방식으로 유지합니다. <a href="https://github.com/padoo-studio/gngr-custom/blob/main/site-inline/curation.html">큐레이션 직접 삽입 코드 보관본</a></p><small>자동 문법 검사 완료. 실제 아임웹 관리자 적용·결제 흐름 검증은 연결 후 필요합니다.</small></main>
<script>const snippets={snippets_json};document.querySelectorAll('[data-copy]').forEach(button=>button.addEventListener('click',async()=>{{try{{await navigator.clipboard.writeText(snippets[button.dataset.copy]);document.getElementById('copied-'+button.dataset.copy).textContent=' 복사했습니다';}}catch{{document.getElementById('copied-'+button.dataset.copy).textContent=' 위 코드를 직접 복사해주세요';}}}}));</script></html>'''
    (out / 'index.html').write_text(text)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--site', default='kr')
    parser.add_argument('--out', default='dist')
    args = parser.parse_args()
    build(args.site, ROOT / args.out)
