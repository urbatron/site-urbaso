#!/usr/bin/env python3
"""Publish the availability UI and seed its editable, untracked JSON once."""
import argparse
from datetime import date
import importlib.util
import json
import os
from pathlib import Path
import socket
import subprocess
import sys
import tempfile
import urllib.request

ROOT = Path('/opt/legacy-stack/sites/sweb/site.urbaso.ru/public_html')
BASE = '521576d7aa9b1acf3f0147a66277adb72c12114d'
BRANCH = 'codex/availability-20261215'
URL = 'https://urbaso.ru'
CONFIG = 'assets/availability.json'
EXAMPLE = 'scripts/availability.example.json'
INSTALLER = 'scripts/install-availability.py'
ASSETS = ('assets/availability/status.css', 'assets/availability/status.js')


def helper(work, name):
    """Run helpers from the pinned live commit, never from the working tree."""
    path = work / (name + '.py')
    path.write_bytes(subprocess.check_output([
        'git', '--no-replace-objects', '-C', str(ROOT), 'show', BASE + ':scripts/' + path.name]))
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def config_bytes(path):
    if path.parent.is_symlink() or path.is_symlink() or not path.is_file():
        raise RuntimeError('Ожидался обычный файл без символьных ссылок: ' + str(path))
    data = path.read_bytes()
    settings = json.loads(data.decode('utf-8-sig'))
    if not isinstance(settings, dict) or not isinstance(settings.get('enabled'), bool):
        raise RuntimeError('Проверьте enabled (true или false): ' + str(path))
    start = settings.get('date')
    try:
        if date.fromisoformat(start).isoformat() != start:
            raise ValueError
    except (TypeError, ValueError):
        raise RuntimeError('Проверьте date (ГГГГ-ММ-ДД): ' + str(path))
    return data


def verify(name, expected, target):
    url = URL + '/' + name + '?availability=' + target
    request = urllib.request.Request(url, headers={'Cache-Control': 'no-cache', 'Accept-Encoding': 'identity'})
    with urllib.request.urlopen(request, timeout=30) as response:
        if response.status != 200 or response.geturl() != url or response.read() != expected:
            raise RuntimeError('Проверка публикации не пройдена: ' + name)


def deploy(work, source, release, target):
    env = dict(os.environ, GIT_TERMINAL_PROMPT='0', GIT_NO_REPLACE_OBJECTS='1',
               GIT_SSH_COMMAND=f'ssh -i {source.KEY} -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes')
    source.prepare_upgrade(work, ROOT, source.SOURCE, BRANCH, target, BASE, env)
    repo = work / 'repository.git'
    expected = {'M\t.gitignore', 'M\tindex.html', *('A\t' + name for name in (*ASSETS, EXAMPLE, INSTALLER))}
    changes = release.out(repo, 'diff', '--name-status', '--no-renames', BASE, target)
    if set(changes.splitlines()) != expected:
        raise RuntimeError('Неожиданный состав релиза. Установка отменена.')
    paths = (*ASSETS, EXAMPLE, INSTALLER, '.gitignore', 'index.html')
    for row in release.out(repo, 'ls-tree', '-r', target, '--', *paths).splitlines():
        if not row.startswith('100644 blob '):
            raise RuntimeError('Неожиданный тип файла: ' + row)
    if release.git(repo, 'show', target + ':' + INSTALLER).stdout != Path(__file__).read_bytes():
        raise RuntimeError('Запущенный установщик не совпадает с релизом.')
    config = ROOT / CONFIG
    if config.parent.is_symlink() or release.out(ROOT, 'ls-files', '--', CONFIG):
        raise RuntimeError('Настройки должны находиться вне Git в обычном каталоге assets.')
    previous = config_bytes(config) if os.path.lexists(config) else None
    release.BACKUP_ROOT.mkdir(parents=True, exist_ok=True)
    backups = Path(tempfile.mkdtemp(prefix='availability-', dir=release.BACKUP_ROOT))
    args = argparse.Namespace(command='upgrade', baseline=BASE, target=target,
                              bundle=work / 'release.bundle', backup_root=backups, site_url=URL)
    release.install(args, ROOT)
    try:
        release.git(ROOT, 'check-ignore', '-q', '--', CONFIG)
        if previous is None:
            data = config_bytes(ROOT / EXAMPLE)
            # Atomic create without replacing even a concurrently created file.
            with tempfile.NamedTemporaryFile(dir=config.parent, prefix='.availability-') as draft:
                draft.write(data)
                draft.flush()
                os.fchmod(draft.fileno(), 0o644)
                os.link(draft.name, config)
        else:
            data = previous
        if config_bytes(config) != data:
            raise RuntimeError('Настройки изменились во время установки.')
        for name in ASSETS:
            verify(name, release.git(repo, 'show', target + ':' + name).stdout, target)
        verify(CONFIG, data, target)
    except BaseException:
        print('Ошибка проверки. Возвращаю прежний код, оставляю локальные настройки.', file=sys.stderr)
        backup, = backups.glob('performance-code-*')
        release.restore(ROOT, backup, release.load_state(backup))
        raise
    print('Проверены главная, стили, скрипт и настройки.')
    print('Сохранён существующий файл:' if previous is not None else 'Создан файл:', config)


def main():
    if os.geteuid() != 0 or socket.gethostname() != 'urbaserge3-vps-1':
        raise RuntimeError('Запустите от root на сервере urbaserge3-vps-1.')
    if ROOT.resolve() in Path(__file__).resolve().parents:
        raise RuntimeError('Запустите установщик вне публичного каталога сайта.')
    with tempfile.TemporaryDirectory(prefix='urbaso-availability-', dir='/root') as directory:
        work = Path(directory)
        source = helper(work, 'install-performance-from-github')
        release = helper(work, 'install-performance-release')
        parser = argparse.ArgumentParser(description=__doc__)
        parser.add_argument('--target', type=source.commit_sha, required=True)
        parser.add_argument('--branch', choices=[BRANCH], required=True)
        parser.add_argument('--upgrade-from', choices=[BASE], required=True)
        args = parser.parse_args()
        if not source.KEY.is_file():
            raise RuntimeError('Не найден SSH-ключ репозитория: ' + str(source.KEY))
        with release.check_repo(ROOT):
            deploy(work, source, release, args.target)


if __name__ == '__main__':
    try:
        main()
    except (Exception, KeyboardInterrupt) as error:
        sys.exit('ОСТАНОВКА: ' + str(error or 'операция прервана'))
