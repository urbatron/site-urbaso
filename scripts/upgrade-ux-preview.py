#!/usr/bin/env python3
"""Refresh the already open /seo-preview.html without touching nginx or index.html.

Run the pinned copy from outside the webroot. The existing Git release helper
stores a backup and prints its standalone rollback command before the switch.
"""
import argparse
import importlib.util
import os
from pathlib import Path
import re
import signal
import socket
import subprocess
import sys
import tempfile
from types import SimpleNamespace

sys.dont_write_bytecode = True
ROOT = Path('/opt/legacy-stack/sites/sweb/site.urbaso.ru/public_html')
BASELINE = 'd0c38df8ec3e3d74060d56c5a5b7070a90f07e8e'
BRANCH = 'codex/ux-collage-preview-20261213'
SCRIPT = 'scripts/upgrade-ux-preview.py'


def helpers(directory):
    # Load trusted helpers directly from the pinned Git object, not the worktree.
    def extract(name):
        data = subprocess.check_output(['git', '--no-optional-locks', '--no-replace-objects',
                                        '-C', str(ROOT), 'show', BASELINE + ':scripts/' + name])
        path = directory / name
        path.write_bytes(data)
        return path

    spec = importlib.util.spec_from_file_location('ux', extract('install-ux-preview.py'))
    ux = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(ux)
    for name in ux.HELPERS:
        extract(name)
    _, release, base, media, preview = ux.modules(directory)
    return ux, release, base, media, preview


def verify(ux, preview, repo, target):
    if ux.git(repo, 'rev-list', '--parents', '-n', '1', target).decode().split() != [target, BASELINE]:
        ux.fail('Требуется прямой потомок установленного черновика')
    raw = ux.git(repo, 'diff', '--name-status', '--no-renames', '-z', BASELINE, target).split(b'\0')
    changes = {os.fsdecode(raw[i+1]): raw[i] for i in range(0, len(raw)-1, 2)}
    if changes != {ux.PREVIEW: b'M', **dict.fromkeys(ux.ASSETS, b'M'), SCRIPT: b'A'}:
        ux.fail('Допустимы только черновик, его CSS и JS и новый установщик')
    for name in changes:
        if not ux.git(repo, 'ls-tree', '-z', target, '--', name).startswith(b'100644 blob '):
            ux.fail('Нужен обычный файл: ' + name)
    if ux.git(repo, 'show', target + ':' + SCRIPT) != Path(__file__).read_bytes():
        ux.fail('Установщик отличается от целевого коммита')

    page = ux.git(repo, 'show', target + ':' + ux.PREVIEW)
    preview.validate_preview(page)
    parsed = ux.ReviewPage()
    parsed.feed(page.decode('utf-8'))
    parsed.close()
    if parsed.robots != [{'noindex', 'nofollow', 'noarchive'}]:
        ux.fail('Нужны единые правила noindex, nofollow, noarchive')
    if any(parsed.assets.count('/' + name) != 1 for name in ux.ASSETS):
        ux.fail('Проверьте подключения CSS и JS черновика')
    if re.search(rb'mc\.yandex\.|33578164|botfaqtor|\bym\s*\(', page, re.I):
        ux.fail('В черновике не должно быть счётчиков')
    return page


def prepare(directory, ux, preview, target):
    if ux.git(ROOT, 'rev-parse', 'HEAD').decode().strip() != BASELINE:
        ux.fail('Текущий HEAD отличается от ожидаемого; сайт не изменён')
    repo = directory / 'repository.git'
    ref = 'refs/urbaso-ux-preview/upgrade'
    env = dict(os.environ, GIT_TERMINAL_PROMPT='0', GIT_SSH_COMMAND='ssh -i ' + str(ux.KEY)
               + ' -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes')
    subprocess.run(['git', 'clone', '--bare', '--shared', str(ROOT), str(repo)], check=True, env=env)
    ux.git(repo, 'fetch', '--no-tags', ux.SOURCE, 'refs/heads/' + BRANCH + ':' + ref, env=env)
    if ux.git(repo, 'rev-parse', ref).decode().strip() != target:
        ux.fail('Ветка изменилась: целевой SHA не совпадает')
    page = verify(ux, preview, repo, target)
    ux.git(repo, 'bundle', 'create', str(directory / 'release.bundle'), ref, '^' + BASELINE)
    return page


def install(directory, target, modules):
    ux, release, base, media, preview = modules
    page = prepare(directory, ux, preview, target)
    with ux.locked(base, release):
        if release.out(ROOT, 'rev-parse', 'HEAD') != BASELINE:
            ux.fail('Git изменился во время подготовки')
        before = preview.http_snapshot(base, directory)
        video = preview.video_state(media)
        old_page = ux.git(ROOT, 'show', BASELINE + ':' + ux.PREVIEW)
        ux.verify_http(base, media, preview, directory, before, video, old_page)
        ux.BACKUPS.mkdir(mode=0o700, parents=True, exist_ok=True)
        release.outside(ux.BACKUPS.resolve(), ROOT.resolve())
        parent = Path(tempfile.mkdtemp(prefix='ux-update-', dir=ux.BACKUPS))
        # This helper checks collisions (including ignored files), creates refs,
        # prints the rollback command and handles any failure during checkout.
        release.install(SimpleNamespace(command='upgrade', bundle=directory / 'release.bundle',
                                        target=target, baseline=BASELINE, backup_root=parent,
                                        site_url='https://urbaso.ru'), ROOT)
        try:
            ux.wait_http(base, media, preview, directory, before, video, page)
            for host in base.HOSTS:
                if base.request(host, '/' + SCRIPT, directory)[0] != '404':
                    ux.fail('Служебный путь доступен: ' + host)
        except BaseException:
            print('Проверка черновика не пройдена. Возвращаю прежний код.', file=sys.stderr)
            backup, = parent.glob('performance-code-*')
            release.restore(ROOT, backup, release.load_state(backup))
            ux.wait_http(base, media, preview, directory, before, video, old_page)
            raise
        print('Черновик обновлён: https://urbaso.ru/seo-preview.html')
        print('Главная и nginx не изменены. Проверены noindex, CSS, JS, клиентские проекты и видео.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--target', required=True)
    parser.add_argument('--branch', required=True, choices=[BRANCH])
    parser.add_argument('--upgrade-from', required=True, choices=[BASELINE])
    args = parser.parse_args()
    if os.geteuid() != 0 or socket.gethostname() != 'urbaserge3-vps-1':
        parser.error('Запустите от root на сервере urbaserge3-vps-1')
    if Path(__file__).resolve().is_relative_to(ROOT.resolve()):
        parser.error('Запускайте установщик вне webroot')
    if not re.fullmatch(r'[0-9a-f]{40}', args.target):
        parser.error('--target требует полный SHA из 40 символов')
    with tempfile.TemporaryDirectory(prefix='urbaso-ux-update-', dir='/root') as tmp:
        directory = Path(tmp)
        modules = helpers(directory)
        if not modules[0].KEY.is_file():
            parser.error('Не найден установленный SSH-ключ репозитория')
        install(directory, args.target, modules)


if __name__ == '__main__':
    signal.signal(signal.SIGTERM, lambda *_: (_ for _ in ()).throw(KeyboardInterrupt()))
    try:
        main()
    except (Exception, KeyboardInterrupt) as error:
        print('ОСТАНОВКА: ' + str(error or 'операция прервана'), file=sys.stderr)
        sys.exit(1)
