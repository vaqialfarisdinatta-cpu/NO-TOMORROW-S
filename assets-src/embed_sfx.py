"""Tanam paket SFX CC0 (assets-src/sfx/*.ogg) sebagai sfx-data.js base64
offline, pola sama seperti zombie-data.js/hands-data.js agar andal di
WebView file:// tanpa fetch. Lisensi per file: assets-src/sfx/LICENSES.md
(semua CC0 1.0 dari OpenGameArt)."""
import base64
import glob
import json
import os

SRC = os.path.expanduser("~/workspace/no-tomorrows/assets-src/sfx")
DST = os.path.expanduser(
    "~/workspace/no-tomorrows/app/src/main/assets/www/sfx-data.js")

bank = {}
total = 0
for path in sorted(glob.glob(os.path.join(SRC, "*.ogg"))):
    data = open(path, "rb").read()
    assert len(data) > 0, path
    total += len(data)
    bank[os.path.splitext(os.path.basename(path))[0]] = \
        base64.b64encode(data).decode()

with open(DST, "w") as f:
    f.write("window.SFX_B64=")
    json.dump(bank, f, separators=(",", ":"))
    f.write(";\n")
print(f"sfx {len(bank)} file, {total} byte ogg -> sfx-data.js "
      f"{os.path.getsize(DST)} byte")
