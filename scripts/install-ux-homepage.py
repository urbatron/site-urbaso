#!/usr/bin/env python3
"""Promote the approved collage homepage and close /seo-preview.html.

Run the pinned copy outside webroot. The existing guarded Git installer and
preview configuration helpers are kept unchanged and copied into the backup.
Use --rollback BACKUP to restore both the previous homepage and preview route.
"""
import argparse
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
BASELINE = '802b96d9abebf44de42bb0e74457a3a3baa5659f'
BRANCH = 'codex/ux-collage-homepage-20261213'
SCRIPT = 'install-ux-homepage.py'
HELPERS = ('install-performance-release.py', 'configure-performance.py',
           'configure-delete-media.py', 'install-seo-preview.py')
CHANGES = {
    'index.html': 'M',
    'seo-preview.html': 'D',
    'scripts/install-ux-homepage.py': 'A',
}
ASSETS = {'assets/ux-preview/desk.css': {'text/css'},
          'assets/ux-preview/desk.js': {'text/javascript', 'application/javascript'}}
ROUTE = '''    # UX review only. The homepage remains on the existing release.
    location = /seo-preview.html {
        try_files $uri =404;
        add_header Cache-Control "no-store" always;
        add_header X-Robots-Tag "noindex" always;
        add_header X-Content-Type-Options "nosniff" always;
    }
'''


CLOSED_PREVIEW = '''    # Approved preview was promoted to the homepage; keep its old URL closed.
    location = /seo-preview.html {
        return 404;
        add_header Cache-Control "no-store" always;
        add_header X-Robots-Tag "noindex" always;
        add_header X-Content-Type-Options "nosniff" always;
    }
'''


def fail(message):
    raise RuntimeError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def command(args, *, env=None):
    return subprocess.check_output(args, env=env)


def git(root, *args, env=None):
    return command(['git', '--no-optional-locks', '--no-replace-objects', '-C', str(root), *args], env=env)


def load_module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def modules(directory):
    preview = load_module('home_preview', directory / HELPERS[3])
    preview.ROOT = ROOT
    preview.PREVIEW_ASSETS.update(ASSETS)
    release, base, media = preview.modules(directory)
    return release, base, media, preview


class HomeHead(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_head = False
        self.robots = []
        self.bot_directives = []
        self.canonicals = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'head':
            self.in_head = True
        if not self.in_head:
            return
        if tag == 'meta':
            name = attrs.get('name', '').lower()
            if name in {'robots', 'googlebot', 'bingbot', 'yandex'}:
                value = attrs.get('content', '').lower()
                self.bot_directives.append(value)
                if name == 'robots':
                    self.robots.append(value)
        if tag == 'link' and attrs.get('rel', '').lower() == 'canonical':
            self.canonicals.append(attrs.get('href'))

    def handle_endtag(self, tag):
        if tag == 'head':
            self.in_head = False


def validate_home(data):
    parser = HomeHead()
    parser.feed(data.decode('utf-8'))
    if len(parser.robots) != 1:
        fail('Главная должна иметь один meta robots в head')
    directives = set(re.split(r'[\s,]+', parser.robots[0]))
    if not {'index', 'follow'}.issubset(directives):
        fail('Для главной должны быть разрешены index и follow')
    if any(re.search(r'\b(?:noindex|nofollow|none)\b', value) for value in parser.bot_directives):
        fail('В head главной остался запрет индексирования или обхода ссылок')
    if parser.canonicals != ['https://urbaso.ru/']:
        fail('Canonical главной должен указывать на https://urbaso.ru/')


def verify_release(repo, target, expected_from):
    if git(repo, 'rev-list', '--parents', '-n', '1', target).decode().split() != [target, expected_from]:
        fail('Релиз должен быть прямым потомком указанного исходного коммита')
    raw = git(repo, 'diff', '--name-status', '--no-renames', '-z', expected_from, target).split(b'\0')
    actual = {os.fsdecode(raw[pos + 1]): raw[pos].decode()
              for pos in range(0, len(raw) - 1, 2)}
    if actual != CHANGES:
        fail('Релиз изменяет неожиданный набор файлов')
    for name, action in CHANGES.items():
        entry = git(repo, 'ls-tree', '-z', target, '--', name)
        if action == 'D':
            if entry:
                fail('Файл черновика должен отсутствовать в целевом Git')
        elif not entry.split(b'\t')[0].startswith(b'100644 blob '):
            fail('Файл должен быть обычным файлом: ' + name)
    homepage = git(repo, 'show', target + ':index.html')
    validate_home(homepage)
    if digest(homepage) != '26fdb288300fa56779976145398f980902c397a98d2683f0bd32b3b79e82dc7b':
        fail('Новая главная отличается от проверенного файла с сохранёнными счётчиками')
    for name in HELPERS:
        if git(repo, 'show', target + ':scripts/' + name) != git(repo, 'show', expected_from + ':scripts/' + name):
            fail('Существующий установочный скрипт изменён: ' + name)
    return actual


def prepare(directory, branch, target, expected_from):
    if branch != BRANCH or expected_from != BASELINE:
        fail('Этот установщик подготовлен только для установленного релиза черновика')
    if git(ROOT, 'rev-parse', 'HEAD').decode().strip() != expected_from:
        fail('Текущий HEAD отличается от ожидаемого; сайт не изменён')
    command(['git', 'check-ref-format', 'refs/heads/' + branch])
    environment = dict(os.environ, GIT_TERMINAL_PROMPT='0',
                       GIT_SSH_COMMAND='ssh -i ' + str(KEY) +
                       ' -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes')
    repo = directory / 'repository.git'
    command(['git', 'clone', '--bare', '--shared', str(ROOT), str(repo)], env=environment)
    ref = 'refs/urbaso-ux-homepage/release'
    git(repo, 'fetch', '--no-tags', SOURCE, 'refs/heads/' + branch + ':' + ref, env=environment)
    if git(repo, 'rev-parse', ref).decode().strip() != target:
        fail('Ветка изменилась: целевой SHA не совпадает')
    changes = verify_release(repo, target, expected_from)
    if git(repo, 'show', target + ':scripts/' + SCRIPT) != Path(__file__).read_bytes():
        fail('Скачанный установщик не совпадает с файлом целевого Git-коммита')
    git(repo, 'bundle', 'create', str(directory / 'release.bundle'), ref, '^' + expected_from)
    for name in HELPERS:
        (directory / name).write_bytes(git(repo, 'show', target + ':scripts/' + name))
    return changes


def patched_config(base, media, preview, host, text):
    if text.count(ROUTE) != 1:
        fail('Не найден единственный установленный маршрут черновика: ' + host)
    without_preview = text.replace(ROUTE, '', 1)
    # The helper accepts only the previously reviewed templates and insertion point.
    original = text.replace(ROUTE, preview.PREVIEW_LOCATION, 1)
    if preview.patched_config(base, media, host, without_preview) != original:
        fail('Маршрут черновика расположен в неожиданном месте: ' + host)
    return text.replace(ROUTE, CLOSED_PREVIEW, 1)


def verify_http(base, media, preview, checks, before, video, promoted=False):
    after = preview.http_snapshot(base, checks, include_preview=True)
    if promoted:
        changing = {host + path for host in base.HOSTS for path in ('/', '/index.html', '/seo-preview.html')}
        if {k: v for k, v in after.items() if k not in changing} != {k: v for k, v in before.items() if k not in changing}:
            fail('Изменилась выдача существующих ресурсов, проектов или редиректов')
        page = (ROOT / 'index.html').read_bytes()
        validate_home(page)
        if os.path.lexists(ROOT / 'seo-preview.html'):
            fail('Файл черновика остался в рабочем каталоге')
        for host in base.HOSTS:
            for path in ('/', '/index.html'):
                status, headers, body = base.request(host, path, checks, gzip=True)
                if (status != '200' or body != page or headers.get('cache-control') != ['no-cache']
                        or not headers.get('content-type', [''])[0].startswith('text/html')
                        or any(re.search(r'\b(?:noindex|nofollow|none)\b', value.lower())
                               for value in headers.get('x-robots-tag', []))):
                    fail('Не пройдена проверка HTML/индексирования главной: ' + host + path)
            status, headers, _ = base.request(host, '/seo-preview.html', checks)
            if (status != '404' or headers.get('x-robots-tag') != ['noindex']
                    or headers.get('cache-control') != ['no-store'] or headers.get('location')):
                fail('Адрес черновика не закрыт: ' + host)
    elif after != before:
        fail('Не восстановлена исходная выдача главной, черновика или ресурсов')
    for host in base.HOSTS:
        if not promoted:
            old = after[host + '/seo-preview.html']
            if (old['status'] != '200' or old.get('body_sha256') != digest((ROOT / 'seo-preview.html').read_bytes())
                    or old['headers']['x-robots-tag'] != ['noindex'] or old['headers']['cache-control'] != ['no-store']):
                fail('Не подтверждено исходное состояние черновика: ' + host)
        media.range_request(host, checks, *video)
        preview.verify_preview_assets(base, media, checks, host)


def wait_http(base, media, preview, checks, before, video, promoted=False):
    deadline = time.monotonic() + 15
    while True:
        try:
            verify_http(base, media, preview, checks, before, video, promoted)
            return
        except (RuntimeError, subprocess.SubprocessError):
            if time.monotonic() >= deadline:
                raise
            time.sleep(0.5)


def save_metadata(backup, metadata):
    raw = (json.dumps(metadata, ensure_ascii=False, indent=2) + '\n').encode()
    (backup / 'ux-homepage.json').write_bytes(raw)
    (backup / 'ux-homepage.sha256').write_text(digest(raw) + '\n')


def load_metadata(backup):
    if backup.is_symlink() or backup.parent != BACKUPS.resolve() or not backup.name.startswith('ux-homepage-'):
        fail('Неожиданный каталог резервной копии')
    raw = (backup / 'ux-homepage.json').read_bytes()
    if digest(raw) != (backup / 'ux-homepage.sha256').read_text().strip():
        fail('Повреждены сведения резервной копии')
    metadata = json.loads(raw)
    if metadata.get('kind') != 'ux-homepage-v1' or metadata.get('site_root') != str(ROOT):
        fail('Неизвестный формат резервной копии')
    if set(metadata['helpers']) != {*HELPERS, SCRIPT}:
        fail('Неполный комплект файлов отката')
    for name, value in metadata['helpers'].items():
        path = backup / name
        if path.is_symlink() or digest(path.read_bytes()) != value:
            fail('Повреждён установочный файл: ' + name)
    return metadata


def rollback_preflight(release, preview, backup, metadata):
    saved_code, state = preview.code_backup(backup, release)
    if state['previous_sha'] != metadata['previous_sha'] or state['target_sha'] != metadata['target_sha']:
        fail('Код и nginx относятся к разным установкам')
    release.clean_index(ROOT)
    if release.changed(ROOT) or release.out(ROOT, 'rev-parse', 'HEAD') not in (state['previous_sha'], state['target_sha']):
        fail('Код изменился после установки; автоматический откат остановлен')
    release.check_preserved_entry(ROOT, state)
    # Check before reopening the old preview route: a new untracked file there
    # must neither be published temporarily nor overwritten by Git rollback.
    release.check_collisions(ROOT, state['previous_sha'])
    return saved_code, state


def rollback(backup):
    metadata = load_metadata(backup)
    release, base, media, preview = modules(backup)
    with base.LOCK.open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        git_lock = release.check_repo(ROOT)
        try:
            saved_code, state = rollback_preflight(release, preview, backup, metadata)
            preview.restore_config(base, backup, metadata)
            release.restore(ROOT, saved_code, state)
            with tempfile.TemporaryDirectory(prefix='ux-homepage-rollback-check-') as name:
                wait_http(base, media, preview, Path(name), metadata['http_before'], preview.video_state(media))
            (backup / 'ROLLED_BACK').write_text('Previous homepage and preview restored\n')
            print('Прежняя главная и адрес черновика восстановлены; клиентские проекты сохранены.')
        finally:
            git_lock.close()


def install(directory, target, expected_from, changes):
    release, base, media, preview = modules(directory)
    with base.LOCK.open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        git_lock = release.check_repo(ROOT)
        try:
            release.clean_index(ROOT)
            if release.changed(ROOT) or release.out(ROOT, 'rev-parse', 'HEAD') != expected_from:
                fail('Состояние Git изменилось; установка отменена')
            base.run(['nginx', '-t'])
            base.run(['systemctl', 'is-active', '--quiet', 'nginx'])
            initial = base.loaded_files()
            entries, originals, updates = [], {}, {}
            for host in base.HOSTS:
                entry, data = base.read_entry(host)
                updated = patched_config(base, media, preview, host, data.decode()).encode()
                if initial.get(entry['path']) != digest(data):
                    fail('Конфиг изменился во время подготовки: ' + host)
                entry['applied_hash'] = digest(updated)
                entries.append(entry)
                originals[host], updates[host] = data, updated
            preview.validate_preview((ROOT / 'seo-preview.html').read_bytes())
            before = preview.http_snapshot(base, directory, include_preview=True)
            video = preview.video_state(media)
            verify_http(base, media, preview, directory, before, video)
            BACKUPS.mkdir(mode=0o700, parents=True, exist_ok=True)
            if BACKUPS.resolve().is_relative_to(ROOT.resolve()):
                fail('Резервная копия должна находиться вне webroot')
            backup = Path(tempfile.mkdtemp(prefix='ux-homepage-', dir=BACKUPS))
            os.chmod(backup, 0o700)
            for name in HELPERS:
                shutil.copy2(directory / name, backup / name)
            shutil.copy2(Path(__file__).resolve(), backup / SCRIPT)
            for host, data in originals.items():
                (backup / (host + '.conf')).write_bytes(data)
            metadata = {'kind': 'ux-homepage-v1', 'site_root': str(ROOT),
                        'previous_sha': expected_from, 'target_sha': target, 'changes': changes,
                        'entries': entries, 'http_before': before,
                        'other_files': {p: h for p, h in initial.items() if p not in {e['path'] for e in entries}},
                        'helpers': {name: digest((backup / name).read_bytes()) for name in (*HELPERS, SCRIPT)}}
            save_metadata(backup, metadata)
            print('Резервная копия:', backup, flush=True)
            print(f'Полный откат: python3 {backup}/{SCRIPT} --rollback {backup}', flush=True)
            attempted_code = False
            mutated_config = False
            try:
                attempted_code = True
                release.install(SimpleNamespace(command='upgrade', bundle=directory / 'release.bundle',
                                                target=target, baseline=expected_from,
                                                backup_root=backup / 'code', site_url='https://urbaso.ru'), ROOT)
                validate_home((ROOT / 'index.html').read_bytes())
                state = preview.git_snapshot(media)
                base.check_other_files(metadata)
                for entry in entries:
                    base.verify_entry(entry, {entry['original_hash']})
                for entry in entries:
                    base.verify_entry(entry, {entry['original_hash']})
                    mutated_config = True
                    base.atomic_write(Path(entry['path']), updates[entry['name']], entry)
                base.run(['nginx', '-t'])
                base.check_other_files(metadata)
                base.run(['systemctl', 'reload', 'nginx'])
                wait_http(base, media, preview, directory, before, video, promoted=True)
                if preview.git_snapshot(media) != state:
                    fail('Git изменился во время настройки nginx')
                for entry in entries:
                    base.verify_entry(entry, {entry['applied_hash']})
                base.check_other_files(metadata)
                (backup / 'COMPLETED').write_text(target + '\n')
                print('Новая главная опубликована: https://urbaso.ru/')
                print('Индексирование главной разрешено; /seo-preview.html закрыт с HTTP 404.')
                print('Существующие ресурсы, клиентские проекты, видео и редиректы проверены.')
            except BaseException as error:
                print('Ошибка установки: ' + str(error or 'операция прервана'), file=sys.stderr, flush=True)
                try:
                    candidates = list((backup / 'code').glob('performance-code-*'))
                    if candidates:
                        # The nested installer may raise after changing HEAD,
                        # including when its own automatic rollback failed.
                        saved_code, state = rollback_preflight(release, preview, backup, metadata)
                        if mutated_config:
                            print('Возвращаю исходные nginx-конфиги.', file=sys.stderr, flush=True)
                            preview.restore_config(base, backup, metadata)
                        print('Возвращаю исходный код.', file=sys.stderr, flush=True)
                        release.restore(ROOT, saved_code, state)
                    elif mutated_config or release.out(ROOT, 'rev-parse', 'HEAD') != expected_from or release.changed(ROOT):
                        fail('Состояние изменилось без готовой резервной копии кода')
                    if attempted_code:
                        wait_http(base, media, preview, directory, before, video)
                        (backup / 'ROLLED_BACK').write_text('Automatic rollback completed and verified\n')
                except BaseException as rollback_error:
                    print(f'Автоматический откат не завершён: {rollback_error}. Резервная копия: {backup}',
                          file=sys.stderr, flush=True)
                    raise
                raise
        finally:
            git_lock.close()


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
    directory = Path(tempfile.mkdtemp(prefix='urbaso-ux-homepage-', dir='/root'))
    print('Папка установки:', directory, flush=True)
    changes = prepare(directory, args.branch, args.target, args.upgrade_from)
    install(directory, args.target, args.upgrade_from, changes)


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
