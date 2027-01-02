import datetime as dt, json, unittest
from unittest.mock import patch
from report import aggregate,sync,tz
class Test(unittest.TestCase):
 def setUp(self):
  self.item='Qing-0.9.0-darwin-arm64.zip'
  self.size={self.item:100}
  self.day='2026-12-30'
 def line(self,**kwargs):
  return json.dumps(dict(dict(method='GET',done='OK',date=self.day+'T12:12:12+08:00',ip='192.0.2.10',uri='/',status=200,bytes=23,ref='www.baidu.com',ua='Test browser',utm='',range=''),**kwargs))
 def file(self,**kwargs):
  return self.line(uri='/downloads/'+self.item,**kwargs)
 def test_filter(self):
  events=[dict(method='HEAD'),dict(done=''),dict(uri='/admin/'),dict(uri='/admin/stats.json'),dict(uri='/assets/test.css'),dict(ua='Googlebot'),dict(ua='QingQA'),dict(status=404),dict(status=301)]
  self.assertEqual(aggregate([self.line(**v) for v in events]+['invalid'],self.size),{})
 def test_pv(self):
  r=aggregate([self.line(),self.line(utm='GH',uri='/en/'),self.line(uri='/guides/install/',ref='dive.infimind.com'),self.line(ref='',ip='192.0.2.11')],self.size)[self.day]
  self.assertEqual((r['pv'],r['uv']),(4,2))
  self.assertEqual(r['sources'],{'utm / gh':1,'www.baidu.com':1,'站内跳转':1,'直接或未知':1})
  self.assertNotIn('192.0.2.',json.dumps(r))
 def test_help_visits(self):
  urls=['/help/','/help/live-drive/index.html','/en/help/tests/','/assets/qing-120-01.mp4','/assets/Qing-1.2.0-Guide-zh-CN.pdf','/help/other/bad/']
  r=aggregate([self.line(uri=u) for u in urls],self.size)[self.day]
  self.assertEqual((r['pv'],r['uv'],r['ips'],r['requests'],r['downloads']),(3,1,1,0,0))
  self.assertEqual(r['pages'],{'/help/':1,'/help/live-drive/':1,'/en/help/tests/':1})
 def test_files(self):
  rows=[self.file(bytes=100),self.file(bytes=11),self.file(bytes=100,done=''),self.file(status=206,range='bytes 50-99/100',bytes=50),self.file(status=206,range='bytes 0-55/100',bytes=56)]
  r=aggregate(rows,self.size)[self.day]
  self.assertEqual((r['requests'],r['downloads'],r['platform']['darwin-arm64']),(4,2,2))
 def test_separate(self):
  r=aggregate([self.file(status=206,range='bytes 0-49/100',bytes=50),self.file(status=206,range='bytes 50-99/100',bytes=50,ip='other')],self.size)[self.day]
  self.assertEqual(r['downloads'],0)
 def test_legacy(self):
  line='192.0.2.10 - - [30/Dec/2026:09:00:12 +0800] "GET /?utm_source=blog HTTP/1.1" 200 253 "-" "Browser"'
  self.assertEqual(aggregate([line],{})[self.day]['sources'],{'utm / blog':1})
 def test_sync(self):
  gh={'daily':{}};now=dt.datetime(2026,12,30,12,tzinfo=tz)
  with patch('report.getgithub',side_effect=[{'a':8},{'a':10,'b':1},TimeoutError()]):
   for i in [0,1,15,32]:sync(gh,now+dt.timedelta(minutes=i))
  self.assertEqual(gh['daily'],{self.day:3});self.assertTrue(gh['waiting']);self.assertEqual(gh['total'],11)
 def test_audience(self):
  from collections import defaultdict
  from report import periods
  groups=defaultdict(list)
  r=aggregate([self.line(),self.line(ua='Other'),self.line(ip='::ffff:192.0.2.10'),self.line(ip='2001:db8::2'),self.line(ip='2001:db8:0:0::2'),self.line(date='2026-12-29T22:00:00+08:00'),self.file(ip='192.0.2.55')],self.size,groups)
  day=r[self.day]
  self.assertEqual((day['pv'],day['uv'],day['ips']),(5,3,2))
  self.assertEqual(day['sourceReach']['www.baidu.com'],{'uv':3,'ips':2})
  self.assertEqual(day['pageReach']['/'],{'uv':3,'ips':2})
  now=dt.datetime(2026,12,30,tzinfo=tz)
  p=periods(r,groups,now)
  self.assertEqual((p['7']['uv'],p['7']['ips'],p['yesterday']['ips']),(3,2,1))
  self.assertNotIn('192.0.2.',json.dumps([r,p]))
  self.assertNotIn('2001:db8',json.dumps([r,p]))
  r['2026-12-20']={'pv':5}
  self.assertNotIn('30',periods(r,groups,now))
 def test_disjoint_days(self):
  r=aggregate([self.file(status=206,range='bytes 0-49/100',bytes=50),self.file(date='2026-12-29T20:45:11+08:00',status=206,range='bytes 50-99/100',bytes=50)],self.size)
  self.assertEqual(sum(day['downloads'] for day in r.values()),0)

class TestSearch(unittest.TestCase):
 def test_sources(self):
  seo={}
  fixture=Test();fixture.setUp();events=[fixture.line(uri=u,ref=r,ua=ua) for u,r,ua in [
   ('/download/index.html','www.baidu.com','Browser'),('/en/download/','examplegoogle.com','Browser'),
   ('/help/qwen-screen-input/','www.google.com.hk','Browser'),('/','chatgpt.com','Browser'),
   ('/assets/app.js','www.baidu.com','Browser'),('/help/','bing.com','bingbot'),
   ('/','www.baidu.com.evil.invalid','Browser')]]
  report=aggregate(events,{},seo=seo)['2026-12-30']
  self.assertEqual(report['pv'],5)
  self.assertEqual(seo['2026-12-30']['entries'],{'百度':{'/download/':1},'Google':{'/help/qwen-screen-input/':1},'ChatGPT':{'/':1}})
 def test_bot(self):
  seo={}
  fixture=Test();fixture.setUp();rows=[fixture.line(ua='Baiduspider',uri=url,status=status) for url,status in [
   ('/guides/voice-control/index.html',200),('/guides/voice-control/',304),('/robots.txt',200),
   ('/assets/qing.js',200),('/video-sitemap.xml',200),('/help/missing/',404),('/admin/',401)]]
  self.assertEqual(aggregate(rows,{},seo=seo),{})
  self.assertEqual(seo['2026-12-30']['bots']['baiduspider'],dict(pages={'/guides/voice-control/':2},maps=1,robots=1,errors=1))
  self.assertNotIn('192.0.2.',json.dumps(seo))

class TestAttribution(unittest.TestCase):
 def setUp(self):
  self.f=Test();self.f.setUp()
 def report(self,*lines):
  return aggregate(lines,self.f.size)[self.f.day]['acquisition']
 def test_same_visit(self):
  f=self.f
  got=self.report(f.line(utm='github-readme'),f.line(utm='github-readme'),
   f.line(uri='/download/',ref='dive.infimind.com'),f.file(ref='dive.infimind.com',bytes=100),f.file(ref='',bytes=100))
  self.assertEqual(got,{'GitHub README':dict(visits=1,converted=1,direct=0)})
 def test_new_source_and_expiry(self):
  f=self.f
  self.assertEqual(self.report(f.line(),f.line(ref='github.com'),f.file(ref='',bytes=100))['百度']['converted'],0)
  self.assertEqual(self.report(f.line(),f.file(date=f.day+'T12:42:13+08:00',ref='',bytes=100))['百度']['converted'],0)
  self.assertEqual(self.report(f.line(),f.line(ref='other.example'),f.file(ref='',bytes=100))['百度']['converted'],0)
  self.assertEqual(self.report(f.line(),f.file(ref='',bytes=100,ip='192.0.2.88'))['百度']['converted'],0)
 def test_ranges_and_direct(self):
  f=self.f
  part=f.file(ref='',bytes=50,status=206,range='bytes 0-49/100')
  self.assertEqual(self.report(f.line(),part)['百度']['converted'],0)
  self.assertEqual(self.report(f.line(),part,f.file(ref='',bytes=50,status=206,range='bytes 50-99/100'))['百度']['converted'],1)
  self.assertEqual(self.report(f.file(utm='github-release',bytes=100))['GitHub Releases'],dict(visits=0,converted=0,direct=1))
 def test_nothing_sensitive(self):
  f=self.f
  self.assertEqual(self.report(f.line(ref='notgithub.com'),f.line(ua='Baiduspider'),f.line(ref='',utm='sample-id')),{})

if __name__=='__main__':unittest.main()
