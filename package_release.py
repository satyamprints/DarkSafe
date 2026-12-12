"""Build the unpacked extension ZIP from an explicit runtime-only file list."""
from pathlib import Path
from json import loads
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent
manifest = loads((root / "manifest.json").read_text(encoding="utf-8-sig"))
files = ["manifest.json", "INSTALL.txt", *manifest["icons"].values()]
for group in manifest["content_scripts"]:
    files.extend(group["js"])
for folder, stem in (("popup", "popup"), ("guide", "guide")):
    for ext in ("html", "css", "js"):
        name = "index" if folder == "guide" and ext == "html" else stem
        files.append(f"{folder}/{name}.{ext}")
target = root / f"DarkSafe-{manifest['version']}.zip"
with ZipFile(target, "w", compression=ZIP_DEFLATED) as archive:
    for name in sorted(set(files)):
        archive.write(root / name, name)
with ZipFile(target) as archive:
    assert archive.testzip() is None
    print(target.name, len(archive.namelist()), "files")
