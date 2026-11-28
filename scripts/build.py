"""Build the static cookbook from its documented Cooklang subset."""
import hashlib
import json
import re
import shutil
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "rezepte"
OUT = ROOT / "dist"


def recipe(path, recipe_id):
    raw = path.read_text(encoding="utf-8")
    header = re.fullmatch(r"---\s*\n(.*?)\n---[ \t]*\n(.*)", raw, re.S)
    if not header:
        raise ValueError(f"{path}: YAML-Frontmatter fehlt")
    meta, body = header.groups()
    title = re.search(r"^title:[ \t]*(\S[^\n]*)$", meta, re.M)
    servings = re.search(r"^servings:[ \t]*([1-9]\d*)[ \t]*$", meta, re.M)
    if not title or not servings or not body.strip():
        raise ValueError(f"{path}: Titel, positive Portionszahl und Zubereitung erforderlich")
    tags = re.search(r"^tags:[ \t]*\n((?:[ \t]+-[ \t]+[^\n]+(?:\n|$))+)", meta, re.M)
    return dict(id=recipe_id, title=title[1].strip(), servings=int(servings[1]),
                tags=[line.strip()[2:].strip() for line in tags[1].splitlines()] if tags else [],
                body=body.strip(), category=path.parent.name)


def build():
    paths = sorted(SOURCE.rglob("*.cook"))
    counts = Counter(path.stem for path in paths)
    recipes = [recipe(p, p.stem if counts[p.stem] == 1 else p.relative_to(SOURCE).with_suffix("").as_posix())
               for p in paths]
    shutil.copytree(ROOT / "web", OUT, dirs_exist_ok=True)
    (OUT / "recipes.json").write_text(json.dumps(recipes, ensure_ascii=False), encoding="utf-8")
    digest = hashlib.sha256()
    for path in [*sorted((ROOT / "web").glob("*")), OUT / "recipes.json"]:
        if path.is_file():
            digest.update(path.name.encode() + b"\0" + path.read_bytes())
    worker = OUT / "sw.js"
    worker.write_text(worker.read_text().replace("__BUILD__", digest.hexdigest()[:16]))


if __name__ == "__main__":
    build()
