#!/usr/bin/env python3
"""Publish the approved automation homepage and close the review URL.

Run the pinned copy outside the webroot. The UX deployment engine takes a
combined backup of the code and nginx, and provides --rollback BACKUP.
"""
import importlib.util
import os
from pathlib import Path
import signal
import socket
import subprocess
import sys
import tempfile

sys.dont_write_bytecode = True
ROOT = Path('/opt/legacy-stack/sites/sweb/site.urbaso.ru/public_html')
BASELINE = '87a291908be65ae14a3a38a23b8a015cea2a3f02'
BRANCH = 'codex/automation-homepage-20261216'
SCRIPT = 'install-automation-homepage.py'
ENGINE = 'install-ux-homepage.py'
HOME_SHA = '5375071d8ec03d3c5c07c00777e485a54ead8847be87472a9307fbdcf0938df1'
STORY_SHA = '22eb8aa75525a0c56ef7d01b2cd89a5a22a4f36fe2214531fa503d548c3651cd'
CHANGES = {
    'index.html': 'M',
    'seo-preview.html': 'D',
    'assets/automation/story.js': 'M',
    'scripts/' + SCRIPT: 'A',
}


def verify_release(ux, repo, target, expected_from):
    git = ux.git
    if expected_from != BASELINE or git(repo, 'rev-list', '--parents', '-n', '1', target).decode().split() != [target, BASELINE]:
        ux.fail('Нужен прямой потомок согласованной версии черновика')
    raw = git(repo, 'diff', '--name-status', '--no-renames', '-z', BASELINE, target).split(b'\0')
    actual = {os.fsdecode(raw[i + 1]): raw[i].decode() for i in range(0, len(raw) - 1, 2)}
    if actual != CHANGES:
        ux.fail('Релиз изменяет неожиданный набор файлов')
    for name, action in CHANGES.items():
        entry = git(repo, 'ls-tree', '-z', target, '--', name)
        if action == 'D':
            if entry:
                ux.fail('Файл черновика остался в целевом Git')
        elif not entry.startswith(b'100644 blob '):
            ux.fail('Файл должен быть обычным файлом: ' + name)
    git(repo, 'diff', '--check', BASELINE, target)
    home = git(repo, 'show', target + ':index.html')
    ux.validate_home(home)
    if ux.digest(home) != HOME_SHA or ux.digest(git(repo, 'show', target + ':assets/automation/story.js')) != STORY_SHA:
        ux.fail('HTML главной или скрипт автоматизации отличаются от проверенной версии')
    for name in ux.HELPERS:
        if git(repo, 'show', target + ':scripts/' + name) != git(repo, 'show', BASELINE + ':scripts/' + name):
            ux.fail('Изменён существующий скрипт: ' + name)
    return actual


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
    ux.CHANGES = CHANGES
    for prefix in ('assets/automation/story', 'assets/availability/status'):
        ux.ASSETS[prefix + '.css'] = {'text/css'}
        ux.ASSETS[prefix + '.js'] = {'text/javascript', 'application/javascript'}

    def verify(repo, target, expected_from):
        return verify_release(ux, repo, target, expected_from)

    ux.verify_release = verify
    return ux


def main():
    if os.geteuid() != 0 or socket.gethostname() != 'urbaserge3-vps-1':
        raise RuntimeError('Запустите от root на сервере urbaserge3-vps-1')
    if Path(__file__).resolve().is_relative_to(ROOT.resolve()):
        raise RuntimeError('Запускайте установщик вне публичного каталога сайта')
    with tempfile.TemporaryDirectory(prefix='urbaso-automation-home-', dir='/root') as directory:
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
