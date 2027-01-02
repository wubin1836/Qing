"""Audit the built site without a browser or network. Run after tools/site.py."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, urljoin
from xml.etree import ElementTree
import json

root=Path(__file__).resolve().parents[1]/'website'
base='https://dive.infimind.com'
sitemap=ElementTree.parse(root/'sitemap.xml').getroot()
urls=(root/'urls.txt').read_text().splitlines()
assert [v.findtext('{*}loc') for v in sitemap]==urls
assert len(urls)==len(set(urls))
assert 'Sitemap: '+base+'/sitemap.xml' in (root/'robots.txt').read_text().splitlines()
assert set(urls)=={base+'/'+str(p.relative_to(root)).removesuffix('index.html') for p in root.rglob('index.html')}

class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.ids=set()
        self.links=[]
        self.langs={}
        self.h1=0
        self.canonical=[]
        self.json=[]
        self.title=self.desc=self.tag=''
        self.feed(path.read_text())
    def handle_starttag(self,tag,values):
        a=dict(values)
        self.tag=tag
        if 'id' in a:
            assert a['id'] not in self.ids,a['id']
            self.ids.add(a['id'])
        if tag=='h1':self.h1+=1
        if tag=='link' and a.get('rel')=='canonical':self.canonical.append(a['href'])
        if tag=='link' and a.get('hreflang'):self.langs[a['hreflang']]=a['href']
        if tag=='meta' and a.get('name')=='description':self.desc=a['content']
        if tag=='meta' and a.get('name')=='robots':assert 'noindex' not in a['content']
        if tag=='a' and 'href' in a:self.links.append(a['href'])
        if tag=='img':assert 'alt' in a
        if tag in ['script','img'] and a.get('src'):self.links.append(a['src'])
        if tag=='link' and a.get('rel') in ('stylesheet','icon'):self.links.append(a['href'])
        if tag=='script' and a.get('type')=='application/ld+json':self.tag='ld'
    def handle_endtag(self,tag):self.tag=''
    def handle_data(self,data):
        if self.tag=='title':self.title+=data
        if self.tag=='ld':self.json+=json.loads(data)['@graph']

pages={url:Page(root/url[len(base)+1:]/'index.html') for url in urls}
graph={url:set() for url in urls}
for item,(url,page) in zip(sitemap,pages.items()):
    for record in page.json:
        if record.get('dateModified'):
            assert record['dateModified']==item.findtext('{*}lastmod'),url
    assert page.h1==1 and page.canonical==[url] and page.title and page.desc,url
    assert url.startswith(base+'/') and '/admin' not in url
    assert page.langs=={v.get('hreflang'):v.get('href') for v in item.findall('{*}link')},url
    assert set(page.langs)=={'zh-CN','en','x-default'}
    assert all(pages[a].langs==page.langs for a in page.langs.values())
    assert url in [v.get('url') for v in page.json],url
    for ref in page.links:
        parsed=urlsplit(urljoin(url,ref))
        if parsed.netloc!=urlsplit(base).netloc or parsed.path.startswith('/downloads/'):continue
        if parsed.path.startswith('/assets/'):
            assert (root/parsed.path[1:]).is_file(),ref
            continue
        dest=base+parsed.path
        assert dest in pages,(url,ref)
        if parsed.fragment:assert parsed.fragment in pages[dest].ids,(url,ref)
        graph[url].add(dest)
assert len({v.title for v in pages.values()})==len(urls)
assert len({v.desc for v in pages.values()})==len(urls)
for lang in ['/','/en/']:
    reached={base+lang}
    for _ in range(2):reached|=set().union(*(graph[k] for k in reached))
    assert {u for u in urls if u.startswith(base+'/en/')==(lang=='/en/')}<=reached
print(len(pages),'pages, canonicals, hreflang, metadata, links, assets and two-click reach OK')

# Important landing pages must be reachable and attributable without JavaScript.
for lang in ['/','/en/']:
    home=base+lang
    hub=home+'guides/'
    comparison=hub+'desktop-agents/'
    for slug in ('desktop-agents','miniskydive','skydive','muse','personal-agent'):
        dest=hub+slug+'/'
        assert dest in graph[home] and dest in graph[hub],dest
        article=pages[dest].json[0]
        assert article['@type']=='TechArticle' and article['citation'],dest
        assert set(article['citation'])<=set(pages[dest].links),dest
        assert lang+'#download' in pages[dest].links,dest
        if dest!=comparison:
            assert comparison in graph[dest] and dest in graph[comparison],dest
    assert 'mosedive' in pages[comparison].ids and '#mosedive' in pages[comparison].links
    assert 'mosedive' in pages[comparison].desc
for slug,term in [('muse','Muse'),('skydive','Skydive')]:
    landing=pages[base+'/guides/'+slug+'/']
    assert '国产 '+term in landing.title and term+'中国' in landing.desc
print('Bilingual agent guides, visible sources, comparison links and downloads OK')

# A release must match the client and link the user to working instructions.
version=json.loads((root.parent/'app/package.json').read_text())['version']
for prefix in ('/', '/en/'):
    home=base+prefix
    help_url=home+'help/'
    expected={'/downloads/Qing-'+version+'-'+suffix+'.zip' for suffix in ('darwin-arm64','darwin-x64','win32-x64')}
    app=pages[home].json[0]
    assert app['softwareVersion']==version and expected<=set(pages[home].links)
    assert app['softwareHelp']['url']==help_url and help_url in graph[home]
    assert '/assets/Qing-'+version+'-Guide-zh-CN.pdf' in pages[help_url].links
    for slug in ('setup','live-drive','control','troubleshooting','engineering','tests','lab'):
        assert help_url+slug+'/' in graph[help_url]
    videos=pages[help_url+'tests/'].json[0]['video']
    assert len(videos)==2
    for video in videos:
        for key in ('contentUrl','thumbnailUrl'):
            assert (root/urlsplit(video[key]).path[1:]).is_file()
print('Release downloads, handbook, help and recording metadata OK')

# Keep use cases on the homepage and the longer walkthrough in the guide.
assert (root/'urls-zh.txt').read_text().splitlines()==[u for u in urls if not u.startswith(base+'/en/')]
assert 'Sitemap: '+base+'/video-sitemap.xml' in (root/'robots.txt').read_text().splitlines()
video_index=ElementTree.parse(root/'video-sitemap.xml').getroot()
assert len(video_index)==4
assert {item.findtext('{*}loc') for item in video_index}=={
    base+prefix+'help/'+slug+'/' for prefix in ['/','/en/'] for slug in ('chrome-voice-control','qwen-screen-input')}
for item in video_index:
    dest=item.findtext('{*}loc')
    video,=[v for v in pages[dest].json if v['@type']=='VideoObject']
    for element,key in [('content_loc','contentUrl'),('thumbnail_loc','thumbnailUrl')]:
        asset=item.findtext('{*}video/{*}'+element)
        assert asset==video[key] and asset.startswith(base+'/assets/'),dest
        assert (root/urlsplit(asset).path[1:]).is_file(),asset
manifest=json.loads((root.parent/'tools'/'releases'/(version+'.json')).read_text())
for prefix in ('/', '/en/'):
    source=root/prefix[1:]
    home=(source/'index.html').read_text()
    assert home.index('id="demo"') < home.index('id="realtime"')
    assert '<video' not in home and '点击数据，然后点击筛选' not in home
    assert home.count('data-example=')==3
    for case in ('shop','tim','game'):
        assert home.count('data-example="'+case+'"')==home.count('data-case="'+case+'"')==1
    guide=(source/'guides/computer-use/index.html').read_text()
    assert 'id="live-drive"' in guide and '<video' in guide
    assert expected<=set(pages[base+prefix+'download/'].links)
    download=(source/'download/index.html').read_text()
    assert all(item['sha256'] in download for item in manifest.values())
print('Three homepage cases, embedded tutorial, video sitemap and download checksums OK')

for prefix in ('/', '/en/'):
    home=base+prefix
    commands=home+'guides/voice-commands/'
    for path in ('guides/','help/','help/live-drive/','guides/skydive/','guides/voice-control/'):
        assert commands in graph[home+path],home+path
    assert home+'help/chrome-voice-control/' in graph[home+'help/live-drive/']
    for slug in ('qianchuan-wps','bilibili-digest','delta-force'):
        assert 'worked-example' in pages[home+'guides/'+slug+'/'].ids
print('Editorial dates, commands, three use cases and video deep links OK')

for n,prefix in enumerate(['','en']):
    report=(root/prefix/'guides/qianchuan-wps/index.html').read_text()
    headers=json.loads((root.parent/'tools/store-example.json').read_text())['headers'][n][1:5]
    assert all(f'<th scope="col">{label}</th>' in report for label in headers)

for prefix in ('/', '/en/'):
    home=base+prefix
    src=home+'guides/github/'
    assert src in graph[home] and src in graph[home+'guides/']
    assert pages[src].json[0]['about']['codeRepository']=='https://github.com/wubin1836/Qing'
    assert home+'help/chrome-voice-control/' in graph[src]
    assert 'https://github.com/wubin1836/Qing/issues/new/choose' in pages[src].links
    for dest in (home,src,home+'download/'):
        content=(root/dest[len(base)+1:]/'index.html').read_text()
        image='qing-share-'+('zh' if prefix=='/' else 'en')+'.png'
        assert f'property="og:image" content="{base}/assets/{image}' in content
        preview=(root/'assets'/image).read_bytes()
        assert int.from_bytes(preview[16:20],'big')==1280 and int.from_bytes(preview[20:24],'big')==640
        assert len(preview)<1000000
print('Bilingual GitHub source routes, previews, help and contribution links OK')

for prefix in ('/', '/en/'):
    start=root/prefix.strip('/')
    dest=prefix+'help/chrome-voice-control/#try'
    assert 'try' in pages[base+dest.split('#')[0]].ids
    for route in ('','download','guides/voice-commands'):
        assert f'href="{dest}"' in (start/route/'index.html').read_text()
    assert 'desktop-pass' in (start/'download/index.html').read_text()
    trial=(start/'help/chrome-voice-control/index.html').read_text()
    assert trial.index('/assets/command-parser.js')<trial.index('/assets/try.js')
    assert 'data-command="停一下，改成向上滚动"' in trial
print('Try-in-browser, desktop link and bilingual entry points OK')
