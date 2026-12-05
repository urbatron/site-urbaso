#!/usr/bin/env python3
"""Render the SEO preview's share image and icons from local website assets.

Run with Python 3 and Playwright Chromium installed. Alternatively a Chromium
executable may be on PATH, or set SEO_PREVIEW_CHROMIUM to its path. No network resources are used.
The original photograph and fonts are read without changing their bytes.
"""

from __future__ import annotations

import os
from pathlib import Path
import shutil
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "assets" / "seo-preview"

FAVICON = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
  <title>Сергей Урба</title>
  <rect width="96" height="96" rx="23" fill="#2458fa"/>
  <g fill="none" stroke="#fff" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round">
    <path d="M40 31C35 26 25 27 21 34C17 41 17 55 21 62C25 69 35 70 40 65"/>
    <path d="M52 29L64 49M77 29L62 62C59 68 55 70 50 67"/>
  </g>
</svg>
'''

SOCIAL_HTML = '''<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><title>Сергей Урба</title>
<style>
@font-face{font-family:Inter;src:url('/assets/fonts/inter-variable.woff2') format('woff2');font-weight:100 900;font-display:block}
*{box-sizing:border-box}
html,body{margin:0;width:1200px;height:630px;overflow:hidden}
body{font-family:Inter,sans-serif;background:#f7f6f1;color:#17191d}
.card{position:relative;width:1200px;height:630px;overflow:hidden;background:linear-gradient(90deg,rgba(248,247,243,.93),rgba(248,247,243,.67)),url('/assets/images/hero/paper-background.webp') center/cover}
.edge{position:absolute;left:62px;top:61px;width:7px;height:34px;background:#2458fa;border-radius:4px}
.eyebrow{position:absolute;left:86px;top:61px;margin:0;font-size:23px;font-weight:580;line-height:34px;letter-spacing:-.4px}
.copy{position:absolute;left:62px;top:174px;z-index:3}
h1{margin:0;font-size:85px;line-height:1.04;font-weight:760;letter-spacing:-5px}
.role{margin:29px 0 0;font-size:35px;font-weight:520;letter-spacing:-1.6px;line-height:1.2}
.underline{margin-top:20px;width:438px;height:18px}
.footer{position:absolute;left:63px;bottom:62px;margin:0;font-size:21px;font-weight:480;letter-spacing:-.3px;z-index:4}
.paper{position:absolute;left:793px;top:49px;width:334px;height:564px;background:#edf0fb;transform:rotate(6deg);border:1px solid rgba(36,88,250,.1);box-shadow:0 12px 30px rgba(27,39,68,.08)}
.grid{position:absolute;inset:0;background-image:linear-gradient(rgba(36,88,250,.10) 1px,transparent 1px),linear-gradient(90deg,rgba(36,88,250,.10) 1px,transparent 1px);background-size:27px 27px}
.tape{position:absolute;top:23px;left:887px;width:141px;height:40px;background:rgba(222,207,167,.62);transform:rotate(-8deg);z-index:2;clip-path:polygon(2% 5%,99% 0,97% 98%,0 91%)}
.portrait{position:absolute;left:731px;top:83px;width:417px;height:auto;z-index:2}
.dot{position:absolute;right:60px;bottom:59px;width:16px;height:16px;border:3px solid #2458fa;border-radius:50%;z-index:3}
</style></head>
<body><main class="card">
  <span class="edge"></span><p class="eyebrow">Сайты · Реклама · SEO</p>
  <div class="paper"><div class="grid"></div></div><div class="tape"></div>
  <img class="portrait" src="/assets/images/hero/sergeiurba_2.webp" alt="Сергей Урба">
  <div class="copy"><h1>Сергей Урба</h1><p class="role">Интернет-маркетолог</p>
  <svg class="underline" viewBox="0 0 438 18" aria-hidden="true"><path d="M3 11C105 2 267 2 434 7M7 16C135 8 280 10 404 11" stroke="#2458fa" fill="none" stroke-width="4" stroke-linecap="round"/></svg></div>
  <p class="footer">Москва · Работа онлайн</p><span class="dot"></span>
</main></body></html>'''

ICON_HTML = '''<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;width:100%;height:100%;overflow:hidden;background:transparent}
img{display:block;width:100%;height:100%}
</style></head><body><img src="/assets/seo-preview/favicon.svg" alt=""></body></html>'''


class AssetHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def do_GET(self):
        pages = {
            "/__seo-social-card.html": SOCIAL_HTML,
            "/__seo-icon.html": ICON_HTML,
        }
        if self.path in pages:
            content = pages[self.path].encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(content)))
            self.end_headers()
            self.wfile.write(content)
            return
        super().do_GET()

    def log_message(self, _format, *args):
        pass


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    (OUTPUT / "favicon.svg").write_text(FAVICON, encoding="utf-8")
    server = ThreadingHTTPServer(("127.0.0.1", 0), AssetHandler)
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base = f"http://127.0.0.1:{server.server_port}"
    try:
        with sync_playwright() as playwright:
            installed = playwright.chromium.executable_path
            chromium = os.environ.get("SEO_PREVIEW_CHROMIUM") or (installed if Path(installed).is_file() else None) or shutil.which("chromium") or shutil.which("google-chrome")
            if not chromium:
                raise SystemExit("Chromium is required; run playwright install chromium or set SEO_PREVIEW_CHROMIUM.")
            browser = playwright.chromium.launch(executable_path=chromium, headless=True, args=["--no-sandbox"])
            page = browser.new_page(viewport={"width": 1200, "height": 630}, device_scale_factor=1)
            # Keep the build local and deterministic even if its template changes.
            page.route("**/*", lambda route: route.continue_() if route.request.url.startswith(base + "/") else route.abort())
            page.goto(base + "/__seo-social-card.html", wait_until="networkidle")
            page.evaluate("document.fonts.ready")
            page.evaluate("Promise.all([...document.images].map(image => image.decode()))")
            if not page.evaluate("document.fonts.check('760 85px Inter')"):
                raise RuntimeError("The local Inter font did not load")
            page.screenshot(path=str(OUTPUT / "social-card.png"))
            for size, name in [(32, "favicon-32.png"), (180, "apple-touch-icon.png"), (192, "icon-192.png")]:
                page.set_viewport_size({"width": size, "height": size})
                page.goto(base + "/__seo-icon.html", wait_until="networkidle")
                page.evaluate("Promise.all([...document.images].map(image => image.decode()))")
                page.screenshot(path=str(OUTPUT / name), omit_background=True)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
        thread.join()
    for name in ["favicon.svg", "favicon-32.png", "apple-touch-icon.png", "icon-192.png", "social-card.png"]:
        path = OUTPUT / name
        print(f"{path.relative_to(ROOT)}: {path.stat().st_size} bytes")


if __name__ == "__main__":
    main()
