#!/usr/bin/env python3
"""Install an additive homepage review at /seo-preview.html; never promote it.

Run the pinned copy outside webroot. Code uses the existing guarded release
installer. Only an exact, noindex nginx location is added to each known vhost.
The saved copy supports --rollback BACKUP for nginx followed by code rollback.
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
BASELINE = '14acaebca347532635d0c50772543b4cf8611d55'
BRANCH = 'codex/seo-geo-preview-nginx-20261205'
PREVIEW = 'seo-preview.html'
PREVIEW_ASSETS = {
    'assets/seo-preview/preview.css': {'text/css'},
    'assets/seo-preview/preview.js': {'text/javascript', 'application/javascript'},
    'assets/seo-preview/social-card.png': {'image/png'},
    'assets/seo-preview/favicon.svg': {'image/svg+xml'},
    'assets/seo-preview/favicon-32.png': {'image/png'},
    'assets/seo-preview/icon-192.png': {'image/png'},
    'assets/seo-preview/apple-touch-icon.png': {'image/png'},
    'assets/optimized/site-4ca7607a126e.css': {'text/css'},
}
HELPERS = ('install-performance-release.py', 'configure-performance.py',
           'configure-delete-media.py')
ALLOWED_ADDITIONS = {PREVIEW, 'scripts/install-seo-preview.py',
                     'scripts/build-seo-preview-assets.py',
                     'scripts/seo-preview-social-card.html', 'docs/seo-preview.md'}
PAGE_REDIRECT = r'''    # Keep these guards after the existing public media/asset locations.
    location ~* ^/(?:assets|delete|scripts|docs|tools)(?:/|$) { return 404; }
    location ~* \.(?:css|js|mjs|json|xml|txt|svg|ico|jpg|jpeg|png|gif|webp|avif|woff|woff2|ttf|otf|eot|vcf|mp4|webm|mov|m4v|avi|mkv|mp3|wav|ogg|pdf|zip|gz|tar|7z|rar|map|md|py|sh|toml|yaml|yml|lock|ini|conf|log|sql|db)$ { return 404; }
    location / {
        add_header Cache-Control "no-store" always;
        return 302 https://urbaso.ru/$is_args$args;
    }'''
CLIENT_PROJECTS = r'''    # Public static client projects under /delete/
    location ^~ /delete/ {
        autoindex off;
        index index.html;
        disable_symlinks on from=$document_root;

        # Не публикуем скрытые и служебные файлы.
        if ($uri ~ "(^|/)\.") { return 404; }

        # /delete/ предназначен только для статических проектов.
        if ($uri ~* "\.(?:php|phtml|phar|cgi|pl|py|sh|bash|env|ini|conf|log|sql|db|sqlite|key|pem|crt|bak|old|swp|zip|rar|7z|tar|gz)$") {
            return 404;
        }

        try_files $uri $uri/ =404;

        add_header Cache-Control "no-cache" always;
        add_header X-Content-Type-Options "nosniff" always;
    }
'''
PREVIEW_LOCATION = '''    # Review-only homepage; promotion requires a separate approved release.
    location = /seo-preview.html {
        try_files $uri =404;
        add_header Cache-Control "no-cache" always;
        add_header X-Robots-Tag "noindex" always;
        add_header X-Content-Type-Options "nosniff" always;
    }
'''
FALLBACK = re.compile(r'(?m)^[ \t]*location\s+/\s*\{\s*return\s+404\s*;\s*\}')
ANCHOR = re.compile(r'(?m)^[ \t]*location\s+=\s+/robots\.txt\s*\{')


def fail(message):
    raise RuntimeError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def command(args, *, env=None):
    return subprocess.check_output(args, env=env)


def git(root, *args, env=None):
    return command(['git', '--no-optional-locks', '-C', str(root), *args], env=env)


def load_module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def modules(directory):
    return (load_module('preview_release', directory / HELPERS[0]),
            load_module('preview_config', directory / HELPERS[1]),
            load_module('preview_media', directory / HELPERS[2]))


class PreviewHead(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_head = False
        self.robots = []
        self.canonicals = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'head':
            self.in_head = True
        if not self.in_head:
            return
        if tag == 'meta' and attrs.get('name', '').lower() == 'robots':
            self.robots.append(attrs.get('content', '').lower())
        if tag == 'link' and attrs.get('rel', '').lower() == 'canonical':
            self.canonicals.append(attrs.get('href'))

    def handle_endtag(self, tag):
        if tag == 'head':
            self.in_head = False


def validate_preview(data):
    parser = PreviewHead()
    parser.feed(data.decode('utf-8'))
    if len(parser.robots) != 1 or 'noindex' not in re.split(r'[\s,]+', parser.robots[0]):
        fail('Черновик должен иметь один meta robots с noindex в head')
    if parser.canonicals != ['https://urbaso.ru/']:
        fail('Черновик должен сохранять canonical будущей главной страницы')


def verify_additive_release(repo, target, expected_from):
    if git(repo, 'rev-list', '--parents', '-n', '1', target).decode().split() != [target, expected_from]:
        fail('Релиз должен быть прямым потомком указанного исходного коммита')
    entries = git(repo, 'diff', '--name-status', '--no-renames', '-z', expected_from, target).split(b'\0')
    changed = []
    for pos in range(0, len(entries) - 1, 2):
        action, raw_name = entries[pos:pos + 2]
        name = os.fsdecode(raw_name)
        if action != b'A' or not (name in ALLOWED_ADDITIONS or name.startswith('assets/seo-preview/')):
            fail('Черновик может только добавлять согласованные файлы: ' + name)
        tree = git(repo, 'ls-tree', '-z', target, '--', name).split(b'\t')[0]
        if not tree.startswith(b'100644 blob '):
            fail('Новый файл должен быть обычным файлом: ' + name)
        changed.append(name)
    if PREVIEW not in changed or 'scripts/install-seo-preview.py' not in changed:
        fail('В релизе отсутствует страница или установщик черновика')
    validate_preview(git(repo, 'show', target + ':' + PREVIEW))
    for name in HELPERS:
        if git(repo, 'show', target + ':scripts/' + name) != git(repo, 'show', expected_from + ':scripts/' + name):
            fail('Релиз не должен изменять существующие установочные скрипты')
    return changed


def prepare(directory, branch, target, expected_from):
    if expected_from != BASELINE:
        fail('Этот установщик подготовлен только для указанного исходного релиза')
    if git(ROOT, 'rev-parse', 'HEAD').decode().strip() != expected_from:
        fail('Текущий HEAD отличается от ожидаемого; сайт не изменён')
    command(['git', 'check-ref-format', 'refs/heads/' + branch])
    environment = dict(os.environ, GIT_TERMINAL_PROMPT='0',
                       GIT_SSH_COMMAND='ssh -i ' + str(KEY) +
                       ' -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes')
    repo = directory / 'repository.git'
    command(['git', 'clone', '--bare', '--shared', str(ROOT), str(repo)], env=environment)
    ref = 'refs/urbaso-seo-preview/release'
    git(repo, 'fetch', '--no-tags', SOURCE, 'refs/heads/' + branch + ':' + ref, env=environment)
    if git(repo, 'rev-parse', ref).decode().strip() != target:
        fail('Ветка изменилась: целевой SHA не совпадает')
    additions = verify_additive_release(repo, target, expected_from)
    own = git(repo, 'show', target + ':scripts/install-seo-preview.py')
    if own != Path(__file__).read_bytes():
        fail('Скачанный установщик не совпадает с файлом целевого Git-коммита')
    git(repo, 'bundle', 'create', str(directory / 'release.bundle'), ref, '^' + expected_from)
    for name in HELPERS:
        (directory / name).write_bytes(git(repo, 'show', target + ':scripts/' + name))
    return additions


def expected_live(base, media, host, client_projects=False):
    text = media.patched(base.optimized_config(host))
    # This exact variant was supplied by the user from the live main vhost.
    # Recognize it for comparison only; never install it on another host.
    if client_projects:
        if host != 'urbaso.ru':
            fail('Блок клиентских проектов известен только для urbaso.ru')
        hidden = list(media.HIDDEN.finditer(text))
        if len(hidden) != 1:
            fail('Неоднозначное место существующего блока клиентских проектов')
        position = hidden[0].end()
        text = text[:position] + '\n' + CLIENT_PROJECTS + text[position:]
    matches = list(FALLBACK.finditer(text))
    if len(matches) != 1:
        fail('Неоднозначный ожидаемый nginx fallback')
    match = matches[0]
    return text[:match.start()] + PAGE_REDIRECT + text[match.end():]


def patched_config(base, media, host, text):
    known = [base.tokens(expected_live(base, media, host))]
    if host == 'urbaso.ru':
        known.append(base.tokens(expected_live(base, media, host, client_projects=True)))
    if base.tokens(text) not in known:
        fail('Неизвестная nginx-конфигурация; замена отменена: ' + host)
    matches = list(ANCHOR.finditer(text))
    if len(matches) != 1:
        fail('Неоднозначное место добавления preview location: ' + host)
    position = matches[0].start()
    return text[:position] + PREVIEW_LOCATION + text[position:]


def git_snapshot(media):
    return media.git_state()


def http_snapshot(base, checks, include_preview=False):
    paths = ('/', '/index.html', '/robots.txt', '/sitemap.xml', '/assets/css/style.css',
             '/delete/astra/1.jpg', '/seo-preview-missing-page?utm_source=preview',
             '/delete/beksly27/', '/delete/tnvd/', '/delete/.git/config',
             '/delete/tnvd/seo-preview-check.php',
             '/.git/config', '/scripts/install-seo-preview.py', '/assets/.hidden.css',
             '/delete/astra/video/not-a-real-video.mp4', '/tools/layout-check.html')
    if include_preview:
        paths += ('/' + PREVIEW,)
    snapshots = {}
    for host in base.HOSTS:
        for path in paths:
            status, headers, body = base.request(host, path, checks)
            item = {'status': status, 'headers': {key: headers.get(key, []) for key in
                    ('location', 'content-type', 'cache-control', 'x-robots-tag')}}
            if status == '200':
                item['body_sha256'] = digest(body)
            snapshots[host + path] = item
        if snapshots[host + '/']['status'] != '200' or snapshots[host + '/']['body_sha256'] != digest((ROOT / 'index.html').read_bytes()):
            fail('Сервер отдаёт неожиданную главную страницу: ' + host)
    return snapshots


def video_state(media):
    path = ROOT / media.VIDEO
    media.regular(path)
    with path.open('rb') as stream:
        prefix = stream.read(1024)
    if len(prefix) != 1024:
        fail('Неожиданный размер существующего контрольного видео')
    return path.stat().st_size, prefix


def verify_preview_assets(base, media, checks, host):
    # Explicit reviewed resources only: do not discover or publish other files.
    for name, allowed_types in PREVIEW_ASSETS.items():
        path = ROOT / name
        media.regular(path)
        expected = path.read_bytes()
        status, headers, body = base.request(host, '/' + name, checks, gzip=True)
        types = headers.get('content-type', [])
        if (status != '200' or body != expected or len(types) != 1
                or types[0].split(';', 1)[0].strip().lower() not in allowed_types):
            fail('Не пройдена проверка HTTP/байтов/MIME ресурса черновика: ' + host + '/' + name)


def verify_http(base, media, checks, before, video, preview_data=None):
    expected = before if preview_data is None else {
        key: value for key, value in before.items() if not key.endswith('/' + PREVIEW)}
    if http_snapshot(base, checks, include_preview=preview_data is None) != expected:
        fail('Изменилась выдача главной, существующих ресурсов или редиректов')
    for host in base.HOSTS:
        media.range_request(host, checks, *video)
        if preview_data is not None:
            status, headers, body = base.request(host, '/' + PREVIEW, checks, gzip=True)
            if (status != '200' or body != preview_data or headers.get('x-robots-tag') != ['noindex']
                    or headers.get('cache-control') != ['no-cache']
                    or not headers.get('content-type', [''])[0].startswith('text/html')):
                fail('Не пройдена проверка HTML/noindex/кеширования черновика: ' + host)
            verify_preview_assets(base, media, checks, host)


def wait_http(base, media, checks, before, video, preview_data=None):
    deadline = time.monotonic() + 15
    while True:
        try:
            verify_http(base, media, checks, before, video, preview_data)
            return
        except (RuntimeError, subprocess.SubprocessError):
            if time.monotonic() >= deadline:
                raise
            time.sleep(0.5)


def save_metadata(backup, metadata):
    raw = (json.dumps(metadata, ensure_ascii=False, indent=2) + '\n').encode()
    (backup / 'seo-preview.json').write_bytes(raw)
    (backup / 'seo-preview.sha256').write_text(digest(raw) + '\n')


def load_metadata(backup):
    if backup.is_symlink() or backup.parent != BACKUPS.resolve() or not backup.name.startswith('seo-preview-'):
        fail('Неожиданный каталог резервной копии')
    raw = (backup / 'seo-preview.json').read_bytes()
    if digest(raw) != (backup / 'seo-preview.sha256').read_text().strip():
        fail('Повреждены сведения резервной копии')
    metadata = json.loads(raw)
    if metadata.get('kind') != 'seo-preview-v1' or metadata.get('site_root') != str(ROOT):
        fail('Неизвестный формат резервной копии')
    for name, value in metadata['helpers'].items():
        if name not in {*HELPERS, 'install-seo-preview.py'}:
            fail('Неизвестный файл в резервной копии')
        path = backup / name
        if path.is_symlink() or digest(path.read_bytes()) != value:
            fail('Повреждён установочный файл: ' + name)
    if set(metadata['helpers']) != {*HELPERS, 'install-seo-preview.py'}:
        fail('Неполный комплект файлов отката')
    return metadata


def check_config_backup(base, backup, metadata):
    entries = metadata['entries']
    if len(entries) != 2 or {entry['name'] for entry in entries} != set(base.HOSTS):
        fail('Неожиданный список nginx-конфигов')
    for entry in entries:
        if entry['path'] != str(base.config_path(entry['name'])):
            fail('Неожиданный путь nginx-конфига')
        path = backup / (entry['name'] + '.conf')
        if path.is_symlink() or digest(path.read_bytes()) != entry['original_hash']:
            fail('Повреждён исходный nginx-конфиг')
        base.verify_entry(entry, {entry['original_hash'], entry['applied_hash']})
    # This also works when nginx -T cannot parse a failed installation.
    for path, value in metadata['other_files'].items():
        source = Path(path)
        if source.is_symlink() or not source.is_file() or digest(source.read_bytes()) != value:
            fail('Изменился другой активный nginx-файл: ' + path)


def restore_config(base, backup, metadata):
    check_config_backup(base, backup, metadata)
    for entry in metadata['entries']:
        base.verify_entry(entry, {entry['original_hash'], entry['applied_hash']})
        base.atomic_write(Path(entry['path']), (backup / (entry['name'] + '.conf')).read_bytes(), entry)
    base.run(['nginx', '-t'])
    base.check_other_files(metadata)
    base.run(['systemctl', 'reload', 'nginx'])


def code_backup(backup, release):
    candidates = list((backup / 'code').glob('performance-code-*'))
    if len(candidates) != 1 or candidates[0].is_symlink():
        fail('Не найдена единственная резервная копия кода')
    return candidates[0], release.load_state(candidates[0])


def rollback(backup):
    metadata = load_metadata(backup)
    release, base, media = modules(backup)
    with base.LOCK.open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        git_lock = release.check_repo(ROOT)
        try:
            saved_code, state = code_backup(backup, release)
            if state['previous_sha'] != metadata['previous_sha'] or state['target_sha'] != metadata['target_sha']:
                fail('Код и nginx относятся к разным установкам')
            release.clean_index(ROOT)
            if release.changed(ROOT) or release.out(ROOT, 'rev-parse', 'HEAD') not in (state['previous_sha'], state['target_sha']):
                fail('Код изменился после установки; автоматический откат остановлен')
            release.check_preserved_entry(ROOT, state)
            release.check_collisions(ROOT, state['previous_sha'])
            restore_config(base, backup, metadata)
            release.restore(ROOT, saved_code, state)
            with tempfile.TemporaryDirectory(prefix='seo-preview-rollback-check-') as name:
                wait_http(base, media, Path(name), metadata['http_before'], video_state(media))
            (backup / 'ROLLED_BACK').write_text('Preview route and code restored\n')
            print('Черновик снят с публикации. Исходные код и nginx восстановлены.')
        finally:
            git_lock.close()


def install(directory, target, expected_from, additions):
    release, base, media = modules(directory)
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
                updated = patched_config(base, media, host, data.decode()).encode()
                if initial.get(entry['path']) != digest(data):
                    fail('Конфиг изменился во время подготовки: ' + host)
                entry['applied_hash'] = digest(updated)
                entries.append(entry)
                originals[host], updates[host] = data, updated
            before = http_snapshot(base, directory, include_preview=True)
            video = video_state(media)
            verify_http(base, media, directory, before, video)
            BACKUPS.mkdir(mode=0o700, parents=True, exist_ok=True)
            if BACKUPS.resolve().is_relative_to(ROOT.resolve()):
                fail('Резервная копия должна находиться вне webroot')
            backup = Path(tempfile.mkdtemp(prefix='seo-preview-', dir=BACKUPS))
            os.chmod(backup, 0o700)
            for name in HELPERS:
                shutil.copy2(directory / name, backup / name)
            shutil.copy2(Path(__file__).resolve(), backup / 'install-seo-preview.py')
            for host, data in originals.items():
                (backup / (host + '.conf')).write_bytes(data)
            metadata = {'kind': 'seo-preview-v1', 'site_root': str(ROOT),
                        'previous_sha': expected_from, 'target_sha': target, 'additions': additions,
                        'entries': entries, 'http_before': before,
                        'other_files': {p: h for p, h in initial.items() if p not in {e['path'] for e in entries}},
                        'helpers': {name: digest((backup / name).read_bytes()) for name in (*HELPERS, 'install-seo-preview.py')}}
            save_metadata(backup, metadata)
            print('Резервная копия:', backup, flush=True)
            print(f'Полный откат: python3 {backup}/install-seo-preview.py --rollback {backup}', flush=True)
            applied_code = False
            mutated_config = False
            try:
                release.install(SimpleNamespace(command='upgrade', bundle=directory / 'release.bundle',
                                                target=target, baseline=expected_from,
                                                backup_root=backup / 'code', site_url='https://urbaso.ru'), ROOT)
                applied_code = True
                preview_data = (ROOT / PREVIEW).read_bytes()
                validate_preview(preview_data)
                state = git_snapshot(media)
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
                wait_http(base, media, directory, before, video, preview_data)
                if git_snapshot(media) != state:
                    fail('Git изменился во время настройки nginx')
                for entry in entries:
                    base.verify_entry(entry, {entry['applied_hash']})
                base.check_other_files(metadata)
                (backup / 'COMPLETED').write_text(target + '\n')
                print('Черновик опубликован: https://urbaso.ru/seo-preview.html')
                print('Главная, существующие ресурсы, медиа и редиректы не изменились; noindex проверен.')
            except BaseException:
                if mutated_config:
                    print('Возвращаю исходные nginx-конфиги.', file=sys.stderr, flush=True)
                    restore_config(base, backup, metadata)
                if applied_code:
                    saved_code, state = code_backup(backup, release)
                    print('Возвращаю исходный код.', file=sys.stderr, flush=True)
                    release.restore(ROOT, saved_code, state)
                if mutated_config or applied_code:
                    wait_http(base, media, directory, before, video)
                    (backup / 'ROLLED_BACK').write_text('Automatic rollback completed and verified\n')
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
    directory = Path(tempfile.mkdtemp(prefix='urbaso-seo-preview-', dir='/root'))
    print('Папка установки:', directory, flush=True)
    additions = prepare(directory, args.branch, args.target, args.upgrade_from)
    install(directory, args.target, args.upgrade_from, additions)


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
