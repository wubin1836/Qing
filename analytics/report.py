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
agent=re.compile(r'bot|spider|crawl|python-|curl/|wget/|headless|qingqa|lighthouse|preview|scanner|uptimerobot|go-http-client|slurp|facebookexternalhit|httpclient',re.I)
def parse(line):
 if line.startswith('{'):
  q=json.loads(line)
  if q['method']!='GET' or q['done']!='OK':return
  return (q['date'][:10],q['ip'],q['uri'],int(q['status']),int(q['bytes']),q['ref'],q['ua'],q['utm'],q['range'])
 m=legacy.match(line)
 if not m:return
 ip,t,url,s,n,ref,ua=m.groups()
 d=dt.datetime.strptime(t,'%d/%b/%Y:%H:%M:%S %z').astimezone(tz).date().isoformat()
 u=urlsplit(url)
 return d,ip,u.path,int(s),int(n),urlsplit(ref).hostname or '',ua,parse_qs(u.query).get('utm_source',[''])[0],''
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

def aggregate(lines,sizes,groups=None):
 if groups is None:groups=defaultdict(list)
 data=defaultdict(bucket);chunks={};salt=secrets.token_bytes(16)
 for line in lines:
  try:r=parse(line)
  except (TypeError,KeyError,ValueError,OverflowError,AttributeError):continue
  if not r:continue
  d,ip,path,status,n,ref,ua,utm,span=r
  if not ua or agent.search(ua) or status not in (200,206,304):continue
  m=archive.fullmatch(path)
  if not m and (status==206 or not re.fullmatch(r'/(?:en/)?(?:(?:guides|help)/(?:[a-z0-9-]+/)?)?(?:index\.html)?',path)):continue
  try:
   address=ipaddress.ip_address(ip)
   ip=str(getattr(address,'ipv4_mapped',None) or address)
  except ValueError:continue
  def token(value):return hashlib.blake2s(value.encode(),key=salt,digest_size=16).digest()
  who=token(ip+'|'+ua)
  row=data[d]
  if not m:
   row['pv']+=1
   channel=source(ref,utm)
   path=path.removesuffix('index.html')
   row['sources'][channel]+=1;row['pages'][path]+=1
   groups[d].append((token(ip),who,channel,path))
   continue
  if status==304:continue
  total=sizes.get(path.rsplit('/',1)[1])
  row['requests']+=1
  if not total:continue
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
  elif n!=total:continue
  chunks.pop(key,None)
  row['downloads']+=1;row['platform'][m[1]]+=1
 for day,row in data.items():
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
def main():
 dest,logdir,releases=map(Path,sys.argv[1:4])
 now=dt.datetime.now(tz)
 old=json.loads(dest.read_text()) if dest.exists() else {}
 sizes={f.name:f.stat().st_size for f in releases.glob('*/downloads/*.zip')}
 olddata=old.get('days',{})
 groups=defaultdict(list)
 new=aggregate(logs(logdir),sizes,groups)
 for k,v in new.items():
  if k in olddata and (v['pv']<olddata[k]['pv'] or v['requests']<olddata[k]['requests']):continue
  olddata[k]=v
 days={}
 for i in range(90):
  d=(now.date()-dt.timedelta(days=i)).isoformat()
  days[d]=olddata.get(d,dict(uv=0,pv=0,requests=0,downloads=0,sources={},platform={},pages={}))
  if not days[d]['pv']:days[d]['ips']=0
 gh=old.get('github',{'daily':{}})
 sync(gh,now)
 gh['daily']={k:v for k,v in gh['daily'].items() if k in days}
 doc=dict(asof=now.isoformat(timespec='seconds'),days=days,github=gh,periods=periods(days,groups,now))
 temp=dest.with_suffix('.tmp')
 temp.write_text(json.dumps(doc,ensure_ascii=False,separators=(',',':')))
 temp.chmod(0o640)
 temp.replace(dest)
if __name__=='__main__':main()
