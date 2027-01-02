"""Aggregate a dedicated site's Nginx log. Keep only daily totals in the private JSON."""
import ipaddress
import datetime as dt,hashlib,json,re,gzip,os,secrets,sys
from collections import Counter,defaultdict
from pathlib import Path
from urllib.parse import urlsplit,parse_qs
from urllib.request import urlopen,Request
tz=dt.timezone(dt.timedelta(hours=8))
legacy=re.compile(r'^(\S+) - \S+ \[(.*?)\] "GET (\S+) HTTP/[^"]+" (\d+) (\d+) "([^"]*)" "([^"]*)"')
archive=re.compile(r'^/downloads/(?:Qing|LingDrop)-[\d.]+-(darwin-arm64|darwin-x64|win32-x64)(?:-r2)?\.zip$')
patch_file=re.compile(r'^/downloads/Qing-([0-9]+\.[0-9]+\.[0-9]+)-to-([0-9]+\.[0-9]+\.[0-9]+)-(darwin-arm64|darwin-x64|win32-x64)\.qpatch$')
agent=re.compile(r'bot|spider|crawl|python-|curl/|wget/|headless|qingqa|lighthouse|preview|scanner|uptimerobot|go-http-client|slurp|facebookexternalhit|httpclient',re.I)
page_path=re.compile(r'/(?:en/)?(?:(?:guides|help)/(?:[a-z0-9-]{1,64}/)?|download/)?(?:index\.html)?')
# These are claimed identities from user agents, not proof of indexing.
crawlers=re.compile(r'Googlebot|Baiduspider|bingbot|OAI-SearchBot|GPTBot|DuckDuckBot|Applebot|YandexBot|Sogou (?:web )?spider|360Spider|Bytespider',re.I)
search_sites={
 '百度':('baidu.com',),'Bing':('bing.com',),'Google':('google.com','google.cn','google.com.hk','google.co.uk','google.co.jp','google.com.sg','google.de','google.fr','google.com.tw'),
 '搜狗':('sogou.com',),'360 搜索':('so.com',),'DuckDuckGo':('duckduckgo.com',),'神马':('sm.cn',),
 'ChatGPT':('chatgpt.com','chat.openai.com'),'Perplexity':('perplexity.ai',)
}
def search_origin(host):
 host=host.lower().rstrip('.')
 if not re.fullmatch(r'[a-z0-9.-]{1,128}',host):return
 for name,suffixes in search_sites.items():
  if any(host==d or host.endswith('.'+d) for d in suffixes):return name

# Allowlisted source names only. Never store a raw query, browsing history or a visitor key.
campaigns={'github':'GitHub','github-readme':'GitHub README','github-release':'GitHub Releases',
 'github-about':'GitHub About','github-issues':'GitHub Issues','juejin':'掘金','v2ex':'V2EX',
 'bilibili':'B 站','zhihu':'知乎','hn':'Hacker News','reddit':'Reddit','devto':'DEV','producthunt':'Product Hunt'}
referrals={'github.com':'GitHub','juejin.cn':'掘金','v2ex.com':'V2EX','bilibili.com':'B 站',
 'zhihu.com':'知乎','news.ycombinator.com':'Hacker News','reddit.com':'Reddit',
 'dev.to':'DEV','producthunt.com':'Product Hunt'}
def entry_name(host,utm):
 host=host.lower().strip('.')
 campaign=campaigns.get(utm.lower())
 if campaign:return campaign
 origin=search_origin(host)
 if origin:return origin
 for suffix,name in referrals.items():
  if host==suffix or host.endswith('.'+suffix):return name
 # An unrelated external referrer supersedes earlier attribution. Internal visits
 # and direct requests keep a prior entry until the fixed 30-minute limit.
 return '' if host and host!='dive.infimind.com' else None

def conversion_report(events):
 # The 30-minute window starts at the first landing. Each milestone is
 # counted once per session, independently (the homepage has direct ZIP links).
 result=defaultdict(dict)
 journeys=defaultdict(dict)
 for (date,_),items in events.items():
  active=None
  for at,name,kind in sorted(items,key=lambda event:event[0]):
   if active and (at-active[0]>1800 or name=='' or name and name!=active[1]):
    active=None
   if not active and name:
    if kind in ('request','interrupted','failed','complete'):
     if kind=='complete':
      result[date].setdefault(name,dict(visits=0,converted=0,direct=0))['direct']+=1
     continue
    active=(at,name,set())
    result[date].setdefault(name,dict(visits=0,converted=0,direct=0))['visits']+=1
    journeys[date].setdefault(name,Counter())
   if not active:continue
   _,channel,seen=active
   if kind in ('request','interrupted','failed','complete') and 'attempt' not in seen:
    journeys[date][channel]['attempt']+=1
    seen.add('attempt')
   if kind in seen:continue
   seen.add(kind)
   if kind=='complete':result[date][channel]['converted']+=1
   elif kind in ('demo','lab','downloadPage','interrupted','failed'):
    journeys[date][channel][kind]+=1
 return result,journeys

def page_stage(path):
 path=path.removeprefix('/en/')
 if path.startswith('/'):path=path[1:]
 return {'help/chrome-voice-control/':'demo','help/qwen-screen-input/':'demo',
         'help/lab/':'lab','download/':'downloadPage'}.get(path,'page')

def seo_bucket():
 return dict(bots={},entries={})

def observe(seo,d,path,status,ua):
 match=crawlers.search(ua)
 if not match:return False
 if seo is None:return True
 key=match[0].lower()
 pages=page_path.fullmatch(path)
 kind='maps' if path in ['/sitemap.xml','/video-sitemap.xml','/urls-zh.txt','/urls.txt'] else 'robots' if path=='/robots.txt' else 'page' if pages else None
 if not kind:return True
 bucket=seo.setdefault(d,seo_bucket())['bots'].setdefault(key,dict(pages=Counter(),maps=0,robots=0,errors=0))
 if status>=400:bucket['errors']+=1
 elif status in (200,304):
  if kind=='page':bucket['pages'][path.removesuffix('index.html')]+=1
  else:bucket[kind]+=1
 return True

def parse(line):
 if line.startswith('{'):
  q=json.loads(line)
  if q['method']!='GET':return
  if any(not isinstance(q.get(k),str) for k in ('uri','ip','ref','ua','utm','range','done')):return
  if q['done']!='OK' and not archive.fullmatch(q['uri']):return
  stamp=dt.datetime.fromisoformat(q['date']).astimezone(tz)
  return (stamp.date().isoformat(),q['ip'],q['uri'],int(q['status']),int(q['bytes']),q['ref'],q['ua'],q['utm'],q['range'],int(stamp.timestamp()),q['done']=='OK')
 m=legacy.match(line)
 if not m:return
 ip,t,url,s,n,ref,ua=m.groups()
 stamp=dt.datetime.strptime(t,'%d/%b/%Y:%H:%M:%S %z').astimezone(tz)
 d=stamp.date().isoformat()
 u=urlsplit(url)
 return d,ip,u.path,int(s),int(n),urlsplit(ref).hostname or '',ua,parse_qs(u.query).get('utm_source',[''])[0],'',int(stamp.timestamp()),True
def source(ref,utm):
 if re.fullmatch(r'[a-zA-Z0-9][a-zA-Z0-9._-]{0,47}',utm):return 'utm / '+utm.lower()
 ref=ref.lower().strip('.')
 if ref=='dive.infimind.com':return '站内跳转'
 return ref if re.fullmatch(r'[a-z0-9][a-z0-9.-]{0,125}\.[a-z]{2,24}',ref) else '直接或未知'
def bucket():
 return dict(pv=0,requests=0,downloads=0,platform=Counter(),sources=Counter(),pages=Counter())
def window_summary(days, groups):
 # The temporary hashes are scoped to this run and never serialized.
 users=set();addresses=set();channels=defaultdict(set);paths=defaultdict(set)
 for day in days:
  for ip,who,channel,path in groups.get(day,()):
   addresses.add(ip);users.add(who)
   channels[channel].add((ip,who));paths[path].add((ip,who))
 def breakdown(items,limit):
  return {k:dict(uv=len(v),ips=len({a for a,_ in v})) for k,v in sorted(items.items(),key=lambda row:(-len(row[1]),row[0]))[:limit]}
 return dict(uv=len(users),ips=len(addresses),sourceReach=breakdown(channels,100),pageReach=breakdown(paths,200))

def periods(rollups, groups, now):
 result={}
 for key,length,offset in [('1',1,0),('yesterday',1,1),('7',7,0),('30',30,0),('90',90,0)]:
  dates=[(now.date()-dt.timedelta(days=i+offset)).isoformat() for i in range(length)]
  # Rotated-away logs cannot support cross-day identity matching.
  if all(rollups.get(d,{}).get('pv',0)==len(groups.get(d,())) for d in dates):
   result[key]=window_summary(dates,groups)
 return result

def release_counts(row,path):
 # Only known files with a verified length reach this point. Keep build
 # variants separate, without storing visitor tokens or untrusted paths.
 name=path.rsplit('/',1)[1]
 product,version,_=name.split('-',2)
 key=('' if product=='Qing' else product+' ')+version+('-r2' if name.endswith('-r2.zip') else '')
 return row.setdefault('releases',{}).setdefault(key,Counter())

def aggregate(lines,sizes,groups=None,seo=None):
 if groups is None:groups=defaultdict(list)
 events=defaultdict(list)
 data=defaultdict(bucket);chunks={};salt=secrets.token_bytes(16)
 for line in lines:
  try:r=parse(line)
  except (TypeError,KeyError,ValueError,OverflowError,AttributeError):continue
  if not r:continue
  d,ip,path,status,n,ref,ua,utm,span,at,done=r
  if ua and observe(seo,d,path,status,ua):continue
  if not ua or agent.search(ua):continue
  # The transfer of update bytes says nothing about local save or install.
  patch=patch_file.fullmatch(path)
  if patch:
   name=path.rsplit('/',1)[-1]
   if status==200 and done and n>0 and n==sizes.get(name):
    label=patch[1]+' → '+patch[2]
    counts=data[d].setdefault('patches',{}).setdefault(label,Counter())
    counts[patch[3]]+=1
    counts['bytes']+=n
    full=sizes.get('Qing-'+patch[2]+'-'+patch[3]+'.zip')
    if full and full>=n:counts['saved']+=full-n
    else:counts['unknown']+=1
   continue
  m=archive.fullmatch(path)
  if status not in (200,206,304) and not (m and 400<=status<600):continue
  if not m and (status==206 or not page_path.fullmatch(path)):continue
  try:
   address=ipaddress.ip_address(ip)
   ip=str(getattr(address,'ipv4_mapped',None) or address)
  except ValueError:continue
  def token(value):return hashlib.blake2s(value.encode(),key=salt,digest_size=16).digest()
  who=token(ip+'|'+ua)
  row=data[d]
  if not m:
   events[d,who].append((at,entry_name(ref,utm),page_stage(path.removesuffix('index.html'))))
   row['pv']+=1
   channel=source(ref,utm)
   path=path.removesuffix('index.html')
   if seo is not None:
    origin=search_origin(ref)
    if origin:seo.setdefault(d,seo_bucket())['entries'].setdefault(origin,Counter())[path]+=1
   row['sources'][channel]+=1;row['pages'][path]+=1
   groups[d].append((token(ip),who,channel,path))
   continue
  if status==304:continue
  # Preserve incomplete transfers as diagnostics, never as complete ZIPs.
  delivery=row.setdefault('delivery',{}).setdefault(m[1],Counter())
  channel=entry_name(ref,utm)
  def record(kind):
   if kind!='unverified':events[d,who].append((at,channel,kind))
   delivery[kind]+=1
  if status>=400 and status!=499:
   record('failed');continue
  if not done or status==499:
   record('interrupted');continue
  total=sizes.get(path.rsplit('/',1)[1])
  record('request')
  row['requests']+=1
  if not total:
   record('unverified');continue
  key=(d,who,path)
  if status==206:
   matched=re.fullmatch(r'bytes (\d+)-(\d+)/(\d+)',span)
   if not matched:continue
   a,b,length=map(int,matched.groups())
   if length!=total or a>b or b>=total or b-a+1!=n:continue
   ranges=chunks.setdefault(key,[]);ranges.append((a,b));ranges.sort()
   merged=[]
   for left,right in ranges:
    if not merged or left>merged[-1][1]+1:merged.append([left,right])
    else:merged[-1][1]=max(merged[-1][1],right)
   chunks[key]=[tuple(x) for x in merged]
   if merged!=[[0,total-1]]:continue
  elif n!=total:
   record('interrupted');continue
  chunks.pop(key,None)
  release=release_counts(row,path)
  release[m[1]]+=1
  # HTTP 206 covering an entire ZIP can be a single response.
  if status==206 and n<total:release['assembled']+=1
  record('complete')
  row['downloads']+=1;row['platform'][m[1]]+=1
 # Remaining groups can still be in progress. Do not classify them as lost users.
 for day,who,path in chunks:
  release_counts(data[day],path)['partial']+=1
 attribution,journeys=conversion_report(events)
 for day,row in data.items():
  row['acquisition']=attribution.get(day,{})
  row['journey']=journeys.get(day,{})
  row.setdefault('delivery',{})
  row.setdefault('releases',{})
  row.update(window_summary([day],groups))
  row['sources']=dict(row['sources'].most_common(100));row['pages']=dict(row['pages'].most_common(200))
 return data
def logs(folder):
 for name in ['lingdrop-access.log','qing-stats.log']:
  files=[f for f in folder.glob(name+'*') if re.fullmatch(re.escape(name)+r'(?:\.\d+(\.gz)?)?',f.name)]
  for f in sorted(files,key=lambda x:x.stat().st_mtime):
   op=gzip.open if f.suffix=='.gz' else open
   with op(f,'rt',encoding='utf-8',errors='replace') as fp:
    yield from fp
def getgithub():
 req=Request('https://api.github.com/repos/wubin1836/Qing/releases?per_page=100',headers={'User-Agent':'Qing-release-statistics','Accept':'application/vnd.github+json'})
 with urlopen(req,timeout=8) as resp:releases=json.load(resp)
 return {str(a['id']):a['download_count'] for r in releases for a in r['assets'] if archive.fullmatch('/downloads/'+a['name'])}
def sync(gh,now):
 if now.timestamp()-gh.get('attempt',0)<900:return
 gh['attempt']=int(now.timestamp())
 try:
  fresh=getgithub()
  if not fresh:raise ValueError('no public assets')
 except Exception:
  gh['waiting']=True
  return
 day=now.date().isoformat()
 if 'counts' in gh:
  delta=sum(max(0,n-gh['counts'].get(k,0)) for k,n in fresh.items())
  gh['daily'][day]=gh['daily'].get(day,0)+delta
 else:gh['since']=day
 gh.update(counts=fresh,total=sum(fresh.values()),asof=now.isoformat(timespec='minutes'),waiting=False)
def lost_records(previous,current):
 # Log rotation can truncate a day containing only interrupted downloads.
 if any(current.get(k,0)<previous.get(k,0) for k in ('pv','requests','downloads')):return True
 for name,stats in previous.get('patches',{}).items():
  if current.get('patches',{}).get(name,{}).get('bytes',0)<stats['bytes']:return True
 for platform,stats in previous.get('delivery',{}).items():
  fresh=current.get('delivery',{}).get(platform,{})
  if any(fresh.get(k,0)<stats.get(k,0) for k in ('interrupted','failed')):return True
 return False

def main():
 dest,logdir,releases=map(Path,sys.argv[1:4])
 now=dt.datetime.now(tz)
 old=json.loads(dest.read_text()) if dest.exists() else {}
 sizes={f.name:f.stat().st_size for ext in ['zip','qpatch'] for f in releases.glob('*/downloads/*.'+ext)}
 olddata=old.get('days',{})
 groups=defaultdict(list)
 search={}
 new=aggregate(logs(logdir),sizes,groups,search)
 # Keep full days when a log rotation leaves only a partial day.
 retained=old.get('search',{})
 for d in set(search)|set(new):
  if d in retained and d in olddata and new.get(d,{}).get('pv',0)<olddata[d]['pv']:continue
  fresh=search.get(d,seo_bucket())
  prev=retained.get(d,seo_bucket())
  for name,b in prev['bots'].items():
   current=fresh['bots'].setdefault(name,b)
   for k in ('maps','robots','errors'):current[k]=max(current[k],b[k])
   for path,n in b['pages'].items():current['pages'][path]=max(current['pages'].get(path,0),n)
  for name,entries in prev['entries'].items():
   current=fresh['entries'].setdefault(name,Counter())
   for path,n in entries.items():current[path]=max(current.get(path,0),n)
  retained[d]=fresh
 for k,v in new.items():
  if k in olddata and lost_records(olddata[k],v):continue
  olddata[k]=v
 days={}
 for i in range(90):
  d=(now.date()-dt.timedelta(days=i)).isoformat()
  days[d]=olddata.get(d,dict(uv=0,pv=0,requests=0,downloads=0,sources={},platform={},pages={}))
  if not days[d]['pv']:days[d]['ips']=0
 gh=old.get('github',{'daily':{}})
 sync(gh,now)
 gh['daily']={k:v for k,v in gh['daily'].items() if k in days}
 doc=dict(search={d:retained[d] for d in days if d in retained},asof=now.isoformat(timespec='seconds'),days=days,github=gh,periods=periods(days,groups,now))
 temp=dest.with_suffix('.tmp')
 temp.write_text(json.dumps(doc,ensure_ascii=False,separators=(',',':')))
 temp.chmod(0o640)
 temp.replace(dest)
if __name__=='__main__':main()
