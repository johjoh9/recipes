import json,re,shutil
from pathlib import Path
root=Path(__file__).resolve().parents[1]
out=root/'dist'; shutil.copytree(root/'web',out,dirs_exist_ok=True)
recipes=[]
for p in sorted((root/'rezepte').rglob('*.cook')):
    raw=p.read_text(encoding='utf-8'); parts=raw.split('---',2); meta=parts[1]; body=parts[2].strip()
    title=re.search(r'^title:\s*(.+)$',meta,re.M).group(1)
    servings=int(re.search(r'^servings:\s*(\d+)',meta,re.M).group(1))
    tags=re.findall(r'^\s*-\s*(.+)$',meta,re.M)
    recipes.append(dict(id=p.stem,title=title,servings=servings,tags=tags,body=body,category=p.parent.name))
(out/'recipes.json').write_text(json.dumps(recipes,ensure_ascii=False),encoding='utf-8')
