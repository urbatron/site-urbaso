#!/usr/bin/env python3
"""Publish the approved motion homepage and close the review URL.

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
BASELINE = 'd855b7ad3b072c0c42de000236b92dbb49896313'
BRANCH = 'codex/motion-homepage-20261227'
SCRIPT = 'install-motion-homepage.py'
ENGINE = 'install-ux-homepage.py'
HOME_SHA = '63b6ae42a9ff22db64acdfa4d891b525143b7a64c4ba2fca44b61d41b84a3a1a'
MOTION = ('config.js', 'engine.js', 'props.js', 'props.css', 'desk.js',
          'desk.css', 'studio.js', 'studio.css', 'hand.webp')
CHANGES = {
    'index.html': 'M',
    'seo-preview.html': 'D',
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
    if ux.digest(home) != HOME_SHA:
        ux.fail('Главная отличается от согласованной версии с сохранёнными счётчиками')
    for name in MOTION:
        asset = 'assets/motion/' + name
        path = ROOT / asset
        if path.is_symlink() or path.read_bytes() != git(repo, 'show', BASELINE + ':' + asset):
            ux.fail('Ресурс отличается от проверенного черновика: ' + asset)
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

    mime = {'.css': {'text/css'}, '.js': {'text/javascript', 'application/javascript'},
            '.webp': {'image/webp'}}
    for name in MOTION:
        ux.ASSETS['assets/motion/' + name] = mime[Path(name).suffix]

    def verify(repo, target, expected_from):
        return verify_release(ux, repo, target, expected_from)

    ux.verify_release = verify
    return ux


def main():
    if os.geteuid() != 0 or socket.gethostname() != 'urbaserge3-vps-1':
        raise RuntimeError('Запустите от root на сервере urbaserge3-vps-1')
    if Path(__file__).resolve().is_relative_to(ROOT.resolve()):
        raise RuntimeError('Запускайте установщик вне публичного каталога сайта')
    with tempfile.TemporaryDirectory(prefix='urbaso-motion-home-', dir='/root') as directory:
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
