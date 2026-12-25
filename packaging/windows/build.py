"""Windows-оболочка QUADREX. Python 3.10+, .NET Framework 4.8. Встроенный HTML не изменяется."""
import argparse
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory
from urllib.request import Request, urlopen
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
PRODUCT = 'QUADREX-QMS.exe'
WEB = 'WebView2'
# Официальные пакеты Microsoft из NuGet. Проверяем всё содержимое до извлечения.
PACKAGES = {
    'microsoft.web.webview2': ('1.0.4402.50', 'ce932a5fc2e49a050839434eec3d31f8ff0b7cb8e2ffcc79cb541b256f4b1f2b'),
    'microsoft.net.compilers.toolset': ('4.14.0', '941a9cf3ea618d88d01a3dd6b1a45a06bcf07716a9f81ce4031caa3edd24a845'),
    'microsoft.netframework.referenceassemblies.net48': ('1.0.3', '8a7e348538e7eb91351696911689f49e3d4f63f8bab517432bbe159b8b1104a2'),
}
MANAGED = ('Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll')
RUNTIME = {name: 'lib/net462/' + name for name in MANAGED}
RUNTIME.update({arch + '/WebView2Loader.dll': 'runtimes/win-' + arch + '/native/WebView2Loader.dll'
                for arch in ('x86', 'x64', 'arm64')})
RUNTIME.update({'LICENSE.txt': 'LICENSE.txt', 'NOTICE.txt': 'NOTICE.txt'})
REFERENCES = ('mscorlib.dll', 'System.dll', 'System.Core.dll', 'System.Drawing.dll',
              'System.Windows.Forms.dll', 'Facades/System.Runtime.InteropServices.RuntimeInformation.dll')


def package(cache, name):
    version, checksum = PACKAGES[name]
    file = name + '.' + version + '.nupkg'
    p = cache / file
    if not p.exists():
        url = 'https://api.nuget.org/v3-flatcontainer/' + name + '/' + version + '/' + file
        with urlopen(Request(url, headers={'User-Agent': 'Quadrex-Build/1.48'}), timeout=120) as r:
            data = r.read(45000001)
        if sha256(data).hexdigest() != checksum:
            raise ValueError('Контрольная сумма не совпала для ' + file)
        cache.mkdir(exist_ok=True, parents=True)
        p.write_bytes(data)
    if sha256(p.read_bytes()).hexdigest() != checksum:
        raise ValueError('Неверная контрольная сумма в кэше ' + file)
    return ZipFile(p)


def build(out, model, icon, version, cache, source=None):
    if not re.fullmatch(r'\d+\.\d+\.\d+', version):
        raise ValueError('Номер версии должен состоять из трёх чисел')
    out = out.resolve()
    if out.exists() and any(out.iterdir()):
        raise FileExistsError('Для сборки приложения нужен пустой каталог')
    out.mkdir(parents=True, exist_ok=True)
    model_bytes = model.read_bytes()
    if b'window.__QX_DONE' not in model_bytes or b'<script src=' in model_bytes:
        raise ValueError('Нужна автономная модель')
    with TemporaryDirectory(prefix='qx-compile-',dir=out.parent) as tmp:
        stage = Path(tmp)
        with package(cache, 'microsoft.net.compilers.toolset') as pkg:
            for item in pkg.namelist():
                if item.startswith('tasks/net472/') and item.count('/') == 2 and (
                    item.endswith('.dll') or item.endswith(('/csc.exe','/csc.exe.config'))):
                    (stage / Path(item).name).write_bytes(pkg.read(item))
        (stage/'ref').mkdir()
        with package(cache, 'microsoft.netframework.referenceassemblies.net48') as pkg:
            for name in REFERENCES:
                (stage / 'ref' / Path(name).name).write_bytes(pkg.read('build/.NETFramework/v4.8/' + name))
        with package(cache, 'microsoft.web.webview2') as pkg:
            for rel, name in RUNTIME.items():
                path = out / WEB / rel
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(pkg.read(name))
        (stage/'model.html').write_bytes(model_bytes)
        (stage/'app.ico').write_bytes(icon.read_bytes())
        (stage/'app.manifest').write_bytes((HERE/'app.manifest').read_bytes().replace(b'@VERSION@', version.encode()))
        (stage/'Quadrex.cs').write_bytes((source or HERE/'Quadrex.cs').read_bytes().replace(b'@VERSION@',version.encode()))
        cmd = [str(stage/'csc.exe'), '/nologo', '/noconfig', '/nostdlib+', '/target:winexe',
               '/optimize+', '/deterministic+', '/debug-', '/platform:anycpu', '/codepage:65001',
               '/warn:4', '/warnaserror+', '/langversion:9.0', '/win32icon:app.ico', '/win32manifest:app.manifest',
               '/resource:model.html,Quadrex.Model', '/resource:app.ico,Quadrex.Icon',
               '/out:' + str(out/PRODUCT)]
        cmd.extend('/reference:ref/' + Path(ref).name for ref in REFERENCES)
        cmd.extend('/reference:' + str(out / WEB / name) for name in MANAGED)
        subprocess.run([*cmd,'Quadrex.cs'], cwd=stage, check=True, timeout=180)
    if model_bytes not in (out/PRODUCT).read_bytes():
        raise ValueError('В приложение не попал исходный HTML')
    return {f.relative_to(out).as_posix():sha256(f.read_bytes()).hexdigest() for f in sorted(out.rglob('*')) if f.is_file()}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    parser.add_argument('model', type=Path)
    parser.add_argument('icon', type=Path)
    parser.add_argument('version')
    parser.add_argument('--cache', type=Path, default=os.environ.get('QX_NUGET_CACHE',str(HERE.parent.parent/'.work/nuget')))
    args=parser.parse_args()
    built=build(args.output,args.model,args.icon,args.version,args.cache.resolve())
    print(json.dumps(built,indent=2))

if __name__=='__main__':
    main()
