#!/usr/bin/env python3
"""Open /seo-preview.html for the motion review, leaving the homepage intact.

Download outside the webroot. The existing UX deployment engine handles the
exact noindex/no-store nginx route, locks, snapshots, Git, checks and rollback.
Its backup copy of this entry point accepts --rollback BACKUP.
"""
import importlib.util
import os
from pathlib import Path
import re
import signal
import socket
import subprocess
import sys
import tempfile

ROOT = Path('/opt/legacy-stack/sites/sweb/site.urbaso.ru/public_html')
BASELINE = '933b9887466d103a5fb65b92e982ee93691ef81e'
BRANCH = 'codex/motion-preview-20261227'
SCRIPT = 'install-motion-preview.py'
ENGINE = 'install-ux-preview.py'
ASSETS = {
    'assets/motion/' + name: {'text/css'} if name.endswith('.css')
    else {'text/javascript', 'application/javascript'}
    for name in ('config.js', 'engine.js', 'preview.js', 'preview.css',
                 'props.js', 'props.css', 'studio.js', 'studio.css',
                 'desk.js', 'desk.css')
}
HAND = 'assets/motion/hand.webp'


def configure(work):
    # Load trusted code from the pinned Git object, never from a webroot file.
    path = work / ENGINE
    path.write_bytes(subprocess.check_output([
        'git', '--no-optional-locks', '--no-replace-objects', '-C', str(ROOT),
        'show', BASELINE + ':scripts/' + ENGINE]))
    spec = importlib.util.spec_from_file_location('ux', path)
    ux = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(ux)

    # The deployment engine uses __file__ to verify the downloaded installer
    # against the target commit and to save the executable rollback entry point.
    ux.__file__ = __file__
    ux.SCRIPT = SCRIPT
    ux.HELPERS += (ENGINE,)
    ux.BASELINE = BASELINE
    ux.BRANCH = BRANCH
    ux.ASSETS = ASSETS.copy()
    ux.ADDITIONS = {ux.PREVIEW, 'scripts/' + SCRIPT, *ASSETS}

    # A release with an optional cutout must verify its file mode, MIME and
    # bytes just like the mandatory assets. Do not allow arbitrary additions.
    verify = ux.verify_release

    def verify_motion(repo, target, preview):
        if ux.git(repo, 'ls-tree', '-z', target, '--', HAND):
            ux.ASSETS[HAND] = {'image/webp'}
            ux.ADDITIONS.add(HAND)
        verify(repo, target, preview)

    ux.verify_release = verify_motion

    # Keep all existing local dependencies, including availability notices.
    original = ux.ReviewPage()
    original.feed(ux.git(ROOT, 'show', BASELINE + ':index.html').decode('utf-8'))
    original.close()
    expected = [url for url in original.assets if url.startswith(('/assets/', './assets/'))]
    expected.extend('/' + name for name in ASSETS)

    def validate(preview, data):
        preview.validate_preview(data)
        page = ux.ReviewPage()
        page.feed(data.decode('utf-8'))
        page.close()
        if page.robots != [{'noindex', 'nofollow', 'noarchive'}]:
            ux.fail('Нужны единые правила noindex, nofollow, noarchive')
        if sorted(page.assets) != sorted(expected):
            ux.fail('Проверьте подключения CSS и JS черновика')
        if re.search(rb'mc\.yandex\.|33578164|botfaqtor|_ab_id_|\bym\s*\(', data, re.I):
            ux.fail('В черновике не должно быть счётчиков')

    ux.validate_review = validate
    return ux


def main():
    if os.geteuid() != 0 or socket.gethostname() != 'urbaserge3-vps-1':
        raise RuntimeError('Запустите от root на сервере urbaserge3-vps-1')
    if Path(__file__).resolve().is_relative_to(ROOT.resolve()):
        raise RuntimeError('Запускайте установщик вне публичного каталога сайта')
    with tempfile.TemporaryDirectory(prefix='urbaso-motion-', dir='/root') as directory:
        configure(Path(directory)).main()


if __name__ == '__main__':
    signal.signal(signal.SIGTERM, lambda *_: (_ for _ in ()).throw(KeyboardInterrupt()))
    try:
        main()
    except (Exception, KeyboardInterrupt) as error:
        if isinstance(error, subprocess.CalledProcessError) and error.stderr:
            print(error.stderr.decode(errors='replace') if isinstance(error.stderr, bytes) else error.stderr,
                  file=sys.stderr)
        sys.exit('ОСТАНОВКА: ' + str(error or 'операция прервана'))
