#!/usr/bin/env python3
"""Open only /seo-preview.html for design review; never replace the homepage.

Run the pinned copy from outside webroot. The only Nginx change is replacing
the former exact 404 location with an exact noindex, no-store preview route.
Run the backup copy with --rollback BACKUP to undo both Nginx and Git.
"""
import argparse
import contextlib
import fcntl
import hashlib
from html.parser import HTMLParser
import importlib.util
import json
import os
from pathlib import Path
import re
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import time
from types import SimpleNamespace

sys.dont_write_bytecode = True
ROOT = Path('/opt/legacy-stack/sites/sweb/site.urbaso.ru/public_html')
BACKUPS = Path('/root/backups/site.urbaso.ru')
KEY = Path('/root/.ssh/id_ed25519_site_urbaso_repo')
SOURCE = 'git@github.com:urbatron/site-urbaso.git'
BASELINE = '89b26a733259cae7dc11f63e87c49c51f989d745'
BRANCH = 'codex/ux-workdesk-preview-20261213'
SCRIPT = 'install-ux-preview.py'
PREVIEW = 'seo-preview.html'
HELPERS = ('install-seo-homepage.py', 'install-seo-preview.py',
           'install-performance-release.py', 'configure-performance.py',
           'configure-delete-media.py')
ASSETS = {'assets/ux-preview/desk.css': {'text/css'},
          'assets/ux-preview/desk.js': {'text/javascript', 'application/javascript'}}
ADDITIONS = {PREVIEW, 'scripts/' + SCRIPT, *ASSETS}
ROUTE = '''    # UX review only. The homepage remains on the existing release.
    location = /seo-preview.html {
        try_files $uri =404;
        add_header Cache-Control "no-store" always;
        add_header X-Robots-Tag "noindex" always;
        add_header X-Content-Type-Options "nosniff" always;
    }
'''


def fail(message):
    raise RuntimeError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def git(root, *args, env=None):
    return subprocess.check_output(['git', '--no-optional-locks', '--no-replace-objects',
                                    '-C', str(root), *args], env=env)


def modules(directory):
    # All helpers originate in the pinned baseline, never in the mutable webroot.
    spec = importlib.util.spec_from_file_location('ux_home', directory / HELPERS[0])
    home = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(home)
    release, base, media, preview = home.modules(directory)
    return home, release, base, media, preview


class ReviewPage(HTMLParser):
    def __init__(self):
        super().__init__()
        self.assets = []
        self.robots = []

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == 'meta' and values.get('name', '').lower() in {'robots', 'bingbot', 'googlebot', 'yandex'}:
            self.robots.append(set(re.split(r'[\s,]+', values.get('content', '').lower().strip())))
        if tag == 'script' and 'src' in values:
            self.assets.append(values['src'].split('?')[0])
        if tag == 'link' and values.get('rel', '').lower() == 'stylesheet':
            self.assets.append(values['href'].split('?')[0])


def validate_review(preview, data):
    preview.validate_preview(data)
    page = ReviewPage()
    page.feed(data.decode('utf-8'))
    page.close()
    if page.robots != [{'noindex', 'nofollow', 'noarchive'}]:
        fail('Нужны единые правила noindex, nofollow, noarchive')
    if sorted(page.assets) != sorted('/' + name for name in ASSETS):
        fail('Проверьте подключения CSS и JS тестовой страницы')
    if re.search(rb'mc\.yandex\.|33578164|botfaqtor|\bym\s*\(', data, re.I):
        fail('На тестовой странице не должно быть счётчиков')


def verify_release(repo, target, preview):
    if git(repo, 'rev-list', '--parents', '-n', '1', target).decode().split() != [target, BASELINE]:
        fail('Нужен прямой потомок установленного коммита')
    raw = git(repo, 'diff', '--name-status', '--no-renames', '-z', BASELINE, target).split(b'\0')
    actual = {os.fsdecode(raw[i+1]): raw[i] for i in range(0, len(raw)-1, 2)}
    if actual != {name: b'A' for name in ADDITIONS}:
        fail('Релиз может только добавить страницу, её CSS, JS и установщик')
    for name in ADDITIONS:
        if not git(repo, 'ls-tree', '-z', target, '--', name).startswith(b'100644 blob '):
            fail('Новый файл должен быть обычным: ' + name)
    if git(repo, 'show', target + ':scripts/' + SCRIPT) != Path(__file__).read_bytes():
        fail('Установщик отличается от целевого Git-коммита')
    validate_review(preview, git(repo, 'show', target + ':' + PREVIEW))


def prepare(directory, branch, target, expected_from):
    if branch != BRANCH or expected_from != BASELINE:
        fail('Неожиданная ветка или исходный релиз')
    if git(ROOT, 'rev-parse', 'HEAD').decode().strip() != BASELINE:
        fail('Текущий HEAD отличается от ожидаемого; сайт не изменён')
    repo = directory / 'repository.git'
    ref = 'refs/urbaso-ux-preview/release'
    env = dict(os.environ, GIT_TERMINAL_PROMPT='0', GIT_SSH_COMMAND='ssh -i ' + str(KEY)
               + ' -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes')
    subprocess.run(['git', 'clone', '--bare', '--shared', str(ROOT), str(repo)], check=True, env=env)
    git(repo, 'fetch', '--no-tags', SOURCE, 'refs/heads/' + branch + ':' + ref, env=env)
    if git(repo, 'rev-parse', ref).decode().strip() != target:
        fail('Ветка изменилась: целевой SHA не совпадает')
    for name in HELPERS:
        (directory / name).write_bytes(git(repo, 'show', BASELINE + ':scripts/' + name))
    helpers = modules(directory)
    verify_release(repo, target, helpers[-1])
    git(repo, 'bundle', 'create', str(directory / 'release.bundle'), ref, '^' + BASELINE)
    return helpers


def patched_config(home, base, media, preview, host, text):
    if text.count(home.CLOSED_PREVIEW) != 1:
        fail('Не найден единственный закрытый маршрут черновика: ' + host)
    # Reverse the last promotion in memory. Its validator also checks both
    # supported vhost templates, including the existing /delete/ client rules.
    old = text.replace(home.CLOSED_PREVIEW, preview.PREVIEW_LOCATION, 1)
    if home.patched_config(base, media, preview, host, old) != text:
        fail('Неизвестный nginx-конфиг: ' + host)
    return text.replace(home.CLOSED_PREVIEW, ROUTE, 1)


def verify_http(base, media, preview, checks, before, video, page=None):
    opened = page is not None
    original = {key: value for key, value in before.items()
                if not opened or not key.endswith('/' + PREVIEW)}
    if preview.http_snapshot(base, checks, include_preview=not opened) != original:
        fail('Изменилась выдача главной, существующих ресурсов, проектов или редиректов')
    for host in base.HOSTS:
        media.range_request(host, checks, *video)
        status, headers, body = base.request(host, '/' + PREVIEW, checks, gzip=True)
        if (status != ('200' if opened else '404') or headers.get('location')
                or headers.get('x-robots-tag') != ['noindex']
                or headers.get('cache-control') != ['no-store']):
            fail('Проверьте статус, noindex и no-store черновика: ' + host)
        if opened and (body != page or not headers.get('content-type', [''])[0].startswith('text/html')):
            fail('Не пройдена проверка HTML черновика: ' + host)
        for name, types in ASSETS.items():
            status, headers, data = base.request(host, '/' + name, checks, gzip=True)
            if opened:
                media.regular(ROOT / name)
                mime = headers.get('content-type', [''])[0].split(';')[0].strip().lower()
                if status != '200' or mime not in types or data != (ROOT / name).read_bytes():
                    fail('Не пройдена проверка HTTP/байтов/MIME: ' + host + '/' + name)
            elif status != '404':
                fail('Неожиданный файл тестовой страницы: ' + host + '/' + name)
        if base.request(host, '/scripts/' + SCRIPT, checks)[0] != '404':
            fail('Служебный путь доступен: ' + host)


def wait_http(*args):
    deadline = time.monotonic() + 15
    while True:
        try:
            verify_http(*args)
            return
        except (RuntimeError, subprocess.SubprocessError):
            if time.monotonic() >= deadline:
                raise
            time.sleep(0.5)


@contextlib.contextmanager
def locked(base, release):
    with base.LOCK.open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        with release.check_repo(ROOT):
            release.clean_index(ROOT)
            if release.changed(ROOT):
                fail('Обнаружены изменения отслеживаемых файлов')
            yield


def backup_files(backup):
    return {name: digest((backup / name).read_bytes()) for name in (*HELPERS, SCRIPT)}


def load_backup(backup):
    if backup.is_symlink() or backup.parent != BACKUPS.resolve() or not backup.name.startswith('ux-preview-'):
        fail('Неожиданный каталог резервной копии')
    raw = (backup / 'ux-preview.json').read_bytes()
    if digest(raw) != (backup / 'ux-preview.sha256').read_text().strip():
        fail('Повреждены сведения резервной копии')
    meta = json.loads(raw)
    if (meta.get('kind') != 'ux-preview-v1' or meta.get('site_root') != str(ROOT)
            or meta.get('previous_sha') != BASELINE or meta.get('helpers') != backup_files(backup)
            or any((backup / name).is_symlink() for name in (*HELPERS, SCRIPT))):
        fail('Неожиданная или повреждённая резервная копия')
    return meta


def restore(helpers, backup, meta, checks, video, restore_nginx):
    home, release, base, media, preview = helpers
    saved, state = home.rollback_preflight(release, preview, backup, meta)
    if restore_nginx:
        preview.restore_config(base, backup, meta)
    release.restore(ROOT, saved, state)
    wait_http(base, media, preview, checks, meta['http_before'], video)
    (backup / 'ROLLED_BACK').write_text('Closed preview, restored nginx and Git\n')
    print('Черновик закрыт с HTTP 404. Исходный Git и конфигурация nginx восстановлены.')


def rollback(backup):
    meta = load_backup(backup)
    helpers = modules(backup)
    _, release, base, media, preview = helpers
    with locked(base, release), tempfile.TemporaryDirectory(prefix='ux-rollback-') as name:
        restore(helpers, backup, meta, Path(name), preview.video_state(media), True)


def install(directory, target, helpers):
    home, release, base, media, preview = helpers
    with locked(base, release):
        if release.out(ROOT, 'rev-parse', 'HEAD') != BASELINE:
            fail('Состояние Git изменилось; установка отменена')
        release.check_collisions(ROOT, BASELINE)
        for name in ADDITIONS:
            if os.path.lexists(ROOT / name):
                fail('Нельзя заменить существующий файл или каталог: ' + name)
        base.run(['nginx', '-t'])
        base.run(['systemctl', 'is-active', '--quiet', 'nginx'])
        initial = base.loaded_files()
        entries, originals, updates = [], {}, {}
        for host in base.HOSTS:
            entry, data = base.read_entry(host)
            updated = patched_config(home, base, media, preview, host, data.decode()).encode()
            if initial.get(entry['path']) != digest(data):
                fail('Конфиг изменился во время подготовки: ' + host)
            entry['applied_hash'] = digest(updated)
            entries.append(entry)
            originals[host], updates[host] = data, updated
        before = preview.http_snapshot(base, directory, include_preview=True)
        video = preview.video_state(media)
        verify_http(base, media, preview, directory, before, video)
        BACKUPS.mkdir(mode=0o700, parents=True, exist_ok=True)
        release.outside(BACKUPS.resolve(), ROOT.resolve())
        backup = Path(tempfile.mkdtemp(prefix='ux-preview-', dir=BACKUPS))
        for name in HELPERS:
            shutil.copy2(directory / name, backup / name)
        shutil.copy2(Path(__file__).resolve(), backup / SCRIPT)
        for host, data in originals.items():
            (backup / (host + '.conf')).write_bytes(data)
        meta = {'kind': 'ux-preview-v1', 'site_root': str(ROOT),
                'previous_sha': BASELINE, 'target_sha': target, 'entries': entries,
                'http_before': before, 'helpers': backup_files(backup),
                'other_files': {p: h for p, h in initial.items() if p not in {e['path'] for e in entries}}}
        raw = (json.dumps(meta, ensure_ascii=False, indent=2) + '\n').encode()
        (backup / 'ux-preview.json').write_bytes(raw)
        (backup / 'ux-preview.sha256').write_text(digest(raw) + '\n')
        print('Резервная копия:', backup, flush=True)
        print(f'Полный откат: python3 {backup}/{SCRIPT} --rollback {backup}', flush=True)
        mutated_config = False
        try:
            release.install(SimpleNamespace(command='upgrade', bundle=directory / 'release.bundle',
                                            target=target, baseline=BASELINE, backup_root=backup / 'code',
                                            site_url='https://urbaso.ru'), ROOT)
            page = (ROOT / PREVIEW).read_bytes()
            validate_review(preview, page)
            state = preview.git_snapshot(media)
            base.check_other_files(meta)
            for entry in entries:
                base.verify_entry(entry, {entry['original_hash']})
            for entry in entries:
                base.verify_entry(entry, {entry['original_hash']})
                mutated_config = True
                base.atomic_write(Path(entry['path']), updates[entry['name']], entry)
            base.run(['nginx', '-t'])
            base.check_other_files(meta)
            base.run(['systemctl', 'reload', 'nginx'])
            wait_http(base, media, preview, directory, before, video, page)
            if preview.git_snapshot(media) != state:
                fail('Git изменился во время настройки nginx')
            for entry in entries:
                base.verify_entry(entry, {entry['applied_hash']})
            base.check_other_files(meta)
            (backup / 'COMPLETED').write_text(target + '\n')
            print('Черновик опубликован: https://urbaso.ru/seo-preview.html')
            print('Главная не изменилась. Проверены noindex, no-store, ресурсы, проекты, видео и редиректы.')
        except BaseException as error:
            print('Ошибка установки: ' + str(error or 'операция прервана'), file=sys.stderr, flush=True)
            try:
                if any((backup / 'code').glob('performance-code-*')):
                    restore(helpers, backup, meta, directory, video, mutated_config)
                elif mutated_config or release.out(ROOT, 'rev-parse', 'HEAD') != BASELINE or release.changed(ROOT):
                    fail('Состояние изменилось без готовой резервной копии кода')
            except BaseException as rollback_error:
                print(f'Автоматический откат не завершён: {rollback_error}. Резервная копия: {backup}',
                      file=sys.stderr, flush=True)
                raise
            raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--target')
    parser.add_argument('--branch', default=BRANCH)
    parser.add_argument('--upgrade-from', default=BASELINE)
    parser.add_argument('--rollback', type=Path)
    args = parser.parse_args()
    if os.geteuid() != 0 or socket.gethostname() != 'urbaserge3-vps-1':
        fail('Запустите от root на сервере urbaserge3-vps-1')
    if Path(__file__).resolve().is_relative_to(ROOT.resolve()):
        fail('Запустите скачанный установщик из каталога вне webroot')
    if args.rollback:
        if args.target:
            parser.error('--rollback используется отдельно от --target')
        rollback(args.rollback.resolve(strict=True))
        return
    if not args.target or not re.fullmatch(r'[0-9a-f]{40}', args.target):
        parser.error('--target требует полный SHA из 40 символов')
    if not KEY.is_file():
        fail('Не найден установленный SSH-ключ репозитория')
    directory = Path(tempfile.mkdtemp(prefix='urbaso-ux-preview-', dir='/root'))
    print('Папка установки:', directory, flush=True)
    helpers = prepare(directory, args.branch, args.target, args.upgrade_from)
    install(directory, args.target, helpers)


if __name__ == '__main__':
    signal.signal(signal.SIGTERM, lambda *_: (_ for _ in ()).throw(KeyboardInterrupt()))
    try:
        main()
    except (Exception, KeyboardInterrupt) as error:
        if isinstance(error, subprocess.CalledProcessError) and error.stderr:
            print(error.stderr.decode(errors='replace') if isinstance(error.stderr, bytes) else error.stderr,
                  file=sys.stderr)
        print('ОСТАНОВКА: ' + str(error or 'операция прервана'), file=sys.stderr)
        sys.exit(1)
