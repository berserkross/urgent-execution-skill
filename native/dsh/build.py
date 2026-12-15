"""Build or verify the restricted, script-free Sprint 01 Host bundle offline."""
import argparse
import gzip
import hashlib
import io
import json
from pathlib import Path
import subprocess
import tarfile
import tempfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUTPUT = ROOT / 'TVS/execution/DSH-Adapter-Sprint-01/ue2-dsh-s01.tgz'
STATIC = ('package.json', 'README.md', 'icon.svg', 'locale/en.json',
          'locale/zh.json', 'cordis.patch.yml', 'index.mjs', 'stage.mjs', 'adapter.mjs')
STRIP = """import {stripTypeScriptTypes} from 'node:module'
import {readFileSync} from 'node:fs'
process.stdout.write(stripTypeScriptTypes(readFileSync(0,'utf8')))"""


def sources():
    files = {name: (HERE / name).read_text(encoding='utf8') for name in STATIC}
    for name in ('control', 'store'):
        src = (HERE.parent / 'core' / (name + '.mts')).read_text(encoding='utf8')
        files['core/' + name + '.mjs'] = subprocess.run(
            ['node', '--disable-warning=ExperimentalWarning', '--input-type=module', '-e', STRIP],
            input=src, encoding='utf8', stdout=subprocess.PIPE, check=True).stdout
    for name, text in files.items():
        if name.endswith('.mjs'):
            text = text.replace("'../core/", "'./core/").replace(".mts'", ".mjs'")
        yield 'package/' + name, text.encode()


def archive(files):
    output = io.BytesIO()
    with gzip.GzipFile(fileobj=output, mode='wb', mtime=0) as stream:
        with tarfile.open(fileobj=stream, mode='w', format=tarfile.USTAR_FORMAT) as tar:
            for name, data in sorted(files.items()):
                info = tarfile.TarInfo(name)
                info.size = len(data)
                tar.addfile(info, io.BytesIO(data))
    return output.getvalue()


def verify(payload, expected, temp):
    # Never extract untrusted paths. Compare each regular file to the allowlist first.
    dest = temp / 'node_modules/@local/ue2-dsh-s01'
    with tarfile.open(fileobj=io.BytesIO(payload), mode='r:gz') as tar:
        if tar.getnames() != sorted(expected):
            raise ValueError('missing, extra or duplicate files')
        for entry in tar:
            data = expected[entry.name]
            if (not entry.isfile() or entry.size != len(data) or entry.mode != 0o644
                    or entry.mtime or entry.uid or entry.gid or tar.extractfile(entry).read() != data):
                raise ValueError('archive mismatch ' + entry.name)
            path = dest / entry.name.removeprefix('package/')
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
            if path.suffix == '.json':
                json.loads(data)
    subprocess.run(['node', ROOT / 'tests/dsh/bundle.mjs'], cwd=temp, check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='verify tracked artifact without writing')
    args = parser.parse_args()
    files = dict(sources())
    payload = OUTPUT.read_bytes() if args.check else archive(files)
    with tempfile.TemporaryDirectory(prefix='ue2-package-') as temp:
        verify(payload, files, Path(temp))
    if not args.check:
        OUTPUT.write_bytes(payload)
    print(len(files), 'files, SHA256', hashlib.sha256(payload).hexdigest())


if __name__ == '__main__':
    main()
