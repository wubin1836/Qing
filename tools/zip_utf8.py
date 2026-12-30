"""Mark UTF-8 filenames in macOS ditto archives for non-Apple unpackers."""
import os,struct,sys,zipfile
from pathlib import Path
def ensure_utf8(path):
    blob=bytearray(path.read_bytes())
    with zipfile.ZipFile(path) as arc:
        pos=arc.start_dir
        for m in arc.infolist():
            assert blob[pos:pos+4]==b'PK\x01\x02'
            n,e,c=struct.unpack_from('<HHH',blob,pos+28)
            raw=blob[pos+46:pos+46+n]
            raw.decode('utf-8')
            start=m.header_offset
            assert blob[start:start+4]==b'PK\x03\x04'
            if any(b>=128 for b in raw):
                for z in [pos+8,start+6]:
                    flags=struct.unpack_from('<H',blob,z)[0]
                    struct.pack_into('<H',blob,z,flags|0x800)
            pos+=46+n+e+c
    temp=path.with_suffix('.zip-stage')
    temp.write_bytes(blob)
    with zipfile.ZipFile(temp) as arc:
        assert any(x.startswith('轻点-') for x in arc.namelist())
    temp.replace(path)
if __name__=='__main__':
    for name in sys.argv[1:]:ensure_utf8(Path(name))
