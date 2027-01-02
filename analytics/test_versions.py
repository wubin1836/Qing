"""Build rollups use only known archives and never retain visitors."""
import json
import unittest
import report

class Versions(unittest.TestCase):
 def setUp(self):
  self.day='2027-01-02'
  self.sizes={name:100 for name in ['Qing-1.2.1-darwin-arm64.zip','Qing-1.2.1-win32-x64.zip','Qing-1.2.1-win32-x64-r2.zip','LingDrop-0.7.0-darwin-x64.zip']}
 def archive(self,index=0,span=None,**extra):
  row=dict(ip='192.0.2.3',method='GET',ua='Example agent',date=self.day+'T15:30:00+08:00',ref='',utm='',status=200,done='OK',range='',bytes=100,uri='/downloads/'+list(self.sizes)[index])
  if span:
   first,last=span
   row.update(status=206,bytes=last-first+1,range=f'bytes {first}-{last}/100')
  return json.dumps({**row,**extra})
 def check(self,*rows):
  r=report.aggregate(rows,self.sizes)[self.day]
  self.assertNotIn('192.0.2.',json.dumps(r))
  self.assertNotIn('Example agent',json.dumps(r))
  self.assertEqual(r['downloads'],sum(x.get(k,0) for x in r['releases'].values() for k in ('darwin-arm64','darwin-x64','win32-x64')))
  return r['releases']
 def test_multiple_builds(self):
  a=self.archive
  self.assertEqual(self.check(a(),a(1),a(2),a(3)),{
   '1.2.1':{'darwin-arm64':1,'win32-x64':1},'1.2.1-r2':{'win32-x64':1},'LingDrop 0.7.0':{'darwin-x64':1}})
 def test_assembled_is_a_subset(self):
  a=self.archive
  self.assertEqual(self.check(a(0,(60,99)),a(0,(60,99)),a(0,(0,61)),a(1,(0,99))),{'1.2.1':{'darwin-arm64':1,'win32-x64':1,'assembled':1}})
 def test_partial_and_later_full(self):
  a=self.archive
  self.assertEqual(self.check(a(0,(0,49)),a(1,(50,99)),a(0,(50,99),ua='Other'),a(0,(0,39)),a(1)),{'1.2.1':{'partial':2,'win32-x64':1}})
 def test_unknown_and_failed_transfers(self):
  a=self.archive
  self.assertEqual(self.check(a(uri='/downloads/Qing-9.1.2-win32-x64.zip'),a(status=499),a(0,(0,49),bytes=12),a(1,ua='QingQA/1.2.1')),{})


class Patches(unittest.TestCase):
 def test_patches_are_separate_from_download_and_install_counts(self):
  x=Versions();x.setUp()
  name='Qing-1.2.0-to-1.2.1-win32-x64.qpatch'
  x.sizes[name]=7
  cases=[{},dict(bytes=4),dict(status=206),dict(done=''),dict(ua='QingQA'),dict(ua='Googlebot'),dict(method='HEAD'),dict(uri='/downloads/Qing-9.9.9-to-1.2.1-win32-x64.qpatch')]
  lines=[x.archive(**dict({'uri':'/downloads/'+name,'bytes':7},**c)) for c in cases]
  result=report.aggregate(lines,x.sizes)[x.day]
  self.assertEqual(result['patches'],{'1.2.0 → 1.2.1':{'win32-x64':1,'bytes':7,'saved':93}})
  self.assertEqual((result['pv'],result['uv'],result['requests'],result['downloads']),(0,0,0,0))
  self.assertNotIn('192.0.2.',json.dumps(result))
  self.assertTrue(report.lost_records(result,{'patches':{}}))

if __name__=='__main__':unittest.main()
