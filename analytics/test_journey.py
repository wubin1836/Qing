"""Synthetic logs only. No contact with the live website or GitHub."""
import json,unittest
from report import aggregate,lost_records

class Journey(unittest.TestCase):
 def setUp(self):
  self.filename='Qing-1.2.0-win32-x64.zip'
  self.date='2027-01-02'
 def entry(self,uri='/',**kw):
  base=dict(method='GET',ua='Browser',ip='192.0.2.180',date=self.date+'T09:00:00+08:00',
            status=200,done='OK',uri=uri,utm='',ref='dive.infimind.com',bytes=100,range='')
  return json.dumps({**base,**kw})
 def file(self,**kw):return self.entry('/downloads/'+self.filename,**kw)
 def report(self,*rows):return aggregate(rows,{self.filename:100})[self.date]
 def test_video_page_not_video_resource(self):
  day=self.report(self.entry('/en/help/chrome-voice-control/index.html',utm='devto'),
     self.entry('/assets/qing-120-01.mp4'),self.entry('/help/qwen-screen-input/'),
     self.entry('/en/download/'),self.entry('/help/lab/'),self.entry('/download/'),
     self.file(done='',bytes=7),self.file(status=499,done=''),self.file(),self.file())
  self.assertEqual(day['journey']['DEV'],dict(demo=1,lab=1,downloadPage=1,attempt=1,interrupted=1))
  self.assertEqual(day['acquisition']['DEV'],dict(visits=1,converted=1,direct=0))
  self.assertEqual(day['delivery']['win32-x64'],dict(request=2,interrupted=2,complete=2))
  self.assertEqual((day['requests'],day['downloads']),(2,2))
  self.assertNotIn('192.0.2.',json.dumps(day))
 def test_switch_and_expiry(self):
  d=self.report(self.entry(utm='juejin'),self.entry('/download/index.html',utm='v2ex'),
   self.file(status=404),self.file(status=503,done=''),self.file(date=self.date+'T09:30:01+08:00'))
  self.assertEqual(d['journey']['掘金'],{})
  self.assertEqual(d['journey']['V2EX'],dict(downloadPage=1,attempt=1,failed=1))
  self.assertEqual(d['acquisition']['V2EX']['converted'],0)
  self.assertEqual(d['delivery']['win32-x64']['failed'],2)
 def test_only_one_partial(self):
  d=self.report(self.entry(utm='v2ex'),self.file(status=206,range='bytes 0-49/100',bytes=50),
      self.file(status=206,range='bytes 50-99/100',bytes=50,done=''))
  self.assertEqual(d['downloads'],0)
  self.assertEqual(d['journey']['V2EX'],dict(attempt=1,interrupted=1))
 def test_unknown_source_and_error_only(self):
  d=self.report(self.file(done=''),self.file(ua='QingQA/2'),self.file(ua='Googlebot'),self.file(method='HEAD'),self.file(status=304))
  self.assertEqual(d['journey'],{})
  self.assertEqual(d['delivery']['win32-x64'],dict(interrupted=1))
  self.assertEqual((d['requests'],d['pv'],d['downloads']),(0,0,0))
 def test_untrusted_markers(self):
  d=self.report(self.entry(utm='v2ex'),self.entry(utm='someone-private',ua='Baiduspider'),
                self.file(status=404,ref='private.example',utm='customer_123'),self.file(ua=None))
  self.assertEqual(d['journey']['V2EX'],{})
  self.assertNotIn('customer_123',json.dumps(d))
 def test_retry_different_sources(self):
  d=self.report(self.entry(utm='devto'),self.file(done=''),self.entry(utm='github'),self.file())
  self.assertEqual(d['acquisition']['DEV']['converted'],0)
  self.assertEqual(d['acquisition']['GitHub']['converted'],1)
  self.assertEqual(d['journey']['GitHub'],dict(attempt=1))
 def test_short_or_unverifiable(self):
  d=self.report(self.entry(utm='v2ex'),self.file(bytes=50),self.entry('/downloads/Qing-0.9.0-win32-x64.zip'))
  self.assertEqual(d['delivery']['win32-x64'],dict(interrupted=1,unverified=1,request=2))
  self.assertEqual(d['downloads'],0)

 def test_rotation_with_only_interruptions(self):
  earlier=self.report(self.file(done=''),self.file(status=404))
  subset=self.report(self.file(status=404))
  self.assertTrue(lost_records(earlier,subset))
  self.assertFalse(lost_records(subset,earlier))
