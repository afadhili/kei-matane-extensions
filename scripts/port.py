#!/usr/bin/env python3
"""Conservative source-to-source port compiler. Never executes upstream Kotlin/Gradle."""
import argparse, hashlib, json, re, shutil
from pathlib import Path
from urllib.parse import urlparse
def dump(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2)+'\n')
def strip_comments(text):
    # Preserve string literals, including URLs; replace comments only.
    return re.sub(r'"(?:\\.|[^"\\])*"|/\*[\s\S]*?\*/|//[^\n]*', lambda m: m[0] if m[0].startswith('"') else '\n' * m[0].count('\n'), text)
def string_field(text, name):
    vals=re.findall(r'\b'+name+r'\s*=\s*("(?:\\.|[^"\\])*")',text)
    if len(vals)!=1: raise ValueError('missing/ambiguous '+name)
    v=json.loads(vals[0])
    if '$' in v: raise ValueError('interpolated '+name)
    return v
def num_field(text,name):
    m=re.findall(r'\b'+name+r'\s*=\s*(\d+)\b',text)
    if len(m)!=1: raise ValueError('missing/ambiguous '+name)
    return int(m[0])
def metadata(d,source):
    g=strip_comments((d/'build.gradle.kts').read_text())
    name=string_field(g,'name')
    sources=re.findall(r'\bsource\s*\{([^{}]*)\}',g,re.S)
    if len(sources)!=1 or len(re.findall(r'\bsource\s*\{',g))!=1: raise ValueError('requires single literal source')
    s=sources[0]; url=string_field(s,'baseUrl').rstrip('/'); lang=string_field(s,'lang')
    if not re.fullmatch(r'[a-zA-Z][a-zA-Z0-9-]{0,19}',lang): raise ValueError('invalid language')
    u=urlparse(url)
    if u.scheme not in ('http','https') or not u.hostname or u.username or u.password or u.query or u.fragment or u.path: raise ValueError('invalid literal base URL')
    warn=re.search(r'\bcontentWarning\s*=\s*ContentWarning\.([A-Z_]+)',g)
    if not warn or warn[1] not in ('SAFE','MIXED','NSFW'): raise ValueError('unknown content warning')
    v=num_field(g,'versionCode')
    theme=re.search(r'\btheme\s*=\s*"([a-z0-9]+)"',g)
    if theme: v+=num_field((source/'lib-multisrc'/theme[1]/'build.gradle.kts').read_text(),'baseVersionCode')
    return dict(name=name,url=url,lang=lang,nsfw=warn[1]!='SAFE',versionCode=v,theme=theme[1] if theme else None)
def theme_fingerprint(d):
    h=hashlib.sha256()
    for p in sorted(d.glob('src/**/*.kt')):
        h.update(str(p.relative_to(d)).encode()+b'\0'+p.read_bytes()+b'\0')
    return h.hexdigest()
def fingerprint(d):
    h=hashlib.sha256()
    for p in sorted([d/'build.gradle.kts',*d.glob('src/**/*.kt')]):
        h.update(str(p.relative_to(d)).encode()+b'\0'+p.read_bytes()+b'\0')
    return h.hexdigest()
def detect(d,meta):
    files=list(d.glob('src/**/*.kt'))
    if len(files)!=1: raise ValueError('multi-file Kotlin: manual adapter required')
    t=strip_comments(files[0].read_text()).strip()
    m=re.search(r'\babstract\s+class\s+\w+\s*:\s*(Madara|MadaraNoAjax|MangaThemesia)\(\s*\)',t)
    if not m: raise ValueError('unsupported Kotlin class or theme')
    kind=m[1]
    if not re.search(r'import eu\.kanade\.tachiyomi\.multisrc\.(?:madara|mangathemesia)\.'+kind+r'\b',t): raise ValueError('unexpected superclass import')
    if meta['theme']!=('mangathemesia' if kind=='MangaThemesia' else 'madara'): raise ValueError('theme mismatch')
    body=t[m.end():].strip()
    # Only accept a fully consumed class body consisting of translated literal overrides.
    if body:
        if not(body.startswith('{') and body.endswith('}')): raise ValueError('nonliteral class declaration')
        body=body[1:-1].strip()
    opt={}; rate={'requests':2,'perMs':1000}
    for line in (x.strip() for x in body.splitlines() if x.strip()):
        m=re.fullmatch(r'override val (mangaSubString|mangaUrlDirectory)\s*=\s*"(/?[a-zA-Z0-9_-]+/?)"',line)
        if m and ((kind=='MangaThemesia')==(m[1]=='mangaUrlDirectory')):
            opt['listPath']='/'+m[2].strip('/')+'/';continue
        m=re.fullmatch(r'override val chapterMode\s*=\s*ChapterMode\.(MangaPage|MangaAjax|AdminAjax)',line)
        if m and kind!='MangaThemesia': opt['chapterMode']=m[1];continue
        m=re.fullmatch(r'override fun OkHttpClient\.Builder\.configureClient\(\)\s*=\s*rateLimit\((\d+)(?:,\s*(\d+)\.seconds)?\)',line)
        if m and 1<=int(m[1])<=10 and 1<=int(m[2] or 1)<=60:
            rate={'requests':min(int(m[1]),3),'perMs':1000*int(m[2] or 1)};continue
        m=re.fullmatch(r'override val filterNonMangaItems\s*=\s*(true|false)',line)
        if m and kind=='Madara': opt['filterNonMangaItems']=m[1]=='true';continue
        raise ValueError('untranslated override: '+line[:120])
    return kind,opt,rate
def main():
    p=argparse.ArgumentParser();p.add_argument('--source',type=Path,required=True);p.add_argument('--catalog',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--revision',required=True);a=p.parse_args()
    root=Path(__file__).resolve().parents[1]
    catalog=json.loads(a.catalog.read_text())
    entries=catalog['extensionList']['extensions'] if isinstance(catalog,dict) else catalog
    by_pkg={e.get('packageName',e.get('pkg')):e for e in entries}
    manual=json.loads((root/'adapters/registry.json').read_text())
    theme_lock=json.loads((root/'adapters/theme-lock.json').read_text())
    changed_themes = [theme for theme, digest in theme_lock.items()
                      if theme_fingerprint(a.source/'lib-multisrc'/theme) != digest]
    for theme in changed_themes:
        print(f'::warning::Upstream {theme} changed. Holding affected ports for review.')
    a.out.mkdir(parents=True,exist_ok=True)
    generated=a.out/'ports'
    if generated.exists(): shutil.rmtree(generated)
    generated.mkdir()
    report={'revision':a.revision,'catalogCount':len(entries),'themesPendingReview':changed_themes,'ported':[],'unsupported':[]}
    for d in sorted(a.source.glob('src/*/*')):
        if not (d/'build.gradle.kts').is_file(): continue
        key='/'.join(d.parts[-2:]); pkg='eu.kanade.tachiyomi.extension.'+key.replace('/','.')
        candidate = {}
        try:
            meta=metadata(d,a.source)
            e=by_pkg.get(pkg)
            if e:
                if e.get('contentWarning')!='CONTENT_WARNING_SAFE':meta['nsfw']=True
            else: raise ValueError('not in official released catalog')
            source_meta=e['sources']
            if len(source_meta)!=1 or source_meta[0].get('language',source_meta[0].get('lang'))!=meta['lang']: raise ValueError('catalog source identity mismatch')
            candidate = {'sourceId': str(source_meta[0]['id']), 'nsfw': meta['nsfw'],
                         'lang': meta['lang'], 'name': meta['name']}
            if meta['theme'] in changed_themes:
                raise ValueError('upstream theme pending review: '+meta['theme'])
            fp=fingerprint(d)
            if key in manual:
                spec=manual[key]
                if fp!=spec['fingerprint']: raise ValueError('manual adapter upstream changed; review required')
                kind='manual';opts={};rate={'requests':3,'perMs':1000}
            else: kind,opts,rate=detect(d,meta)
            # Separate namespace prevents collisions with community ports or cross-language names.
            id='kei-'+re.sub(r'[^a-z0-9-]','-',key.lower().replace('/','-'))
            dst=generated/id
            if dst.exists(): raise ValueError('ID collision')
            (dst/'src').mkdir(parents=True)
            manifest={'id':id,'name':meta['name'],'version':f"2.{meta['versionCode']}.{2 if kind=='manual' else 1}",'apiVersion':1,'nsfw':meta['nsfw'],'rateLimit':rate,'sources':[{'key':meta['lang'].lower(),'lang':meta['lang'],'name':meta['name']}]}
            dump(dst/'manifest.json',manifest)
            if kind=='manual':
                shutil.copy(root/'adapters'/manual[key]['file'],dst/'src/index.ts')
            else:
                config={'kind':kind,'baseUrl':meta['url'],**opts}
                (dst/'src/index.ts').write_text("import { defineExtension } from '@matane/extension-sdk';\nimport { directTheme } from '../../../../runtime/themes';\nexport default defineExtension({createSource:()=>directTheme("+json.dumps(config,ensure_ascii=False)+")});\n")
            icons=sorted(d.glob('res/mipmap-*/ic_launcher.png'),key=lambda x:x.stat().st_size,reverse=True)
            if icons and icons[0].stat().st_size<=512*1024: shutil.copy(icons[0],dst/'icon.png')
            report['ported'].append({'path':key,'id':id,'kind':kind,'version':manifest['version'],'sourceId':str(source_meta[0]['id']),'fingerprint':fp})
        except (ValueError,OSError,KeyError,TypeError) as exc: report['unsupported'].append({'path':key,'reason':str(exc),**candidate})
    dump(a.out/'coverage.json',report)
    print(f"Ported {len(report['ported'])}; unsupported {len(report['unsupported'])}; catalog {len(entries)}")

if __name__=='__main__':main()
