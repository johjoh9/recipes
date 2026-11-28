# Recipes

Persönliche Sammlung erprobter Lieblingsrezepte im [Cooklang-Format](https://cooklang.org/docs/spec/).

[Webapp](https://johjoh9.github.io/recipes/)

## Hauptgerichte
- [Miso-Ramen mit knusprigem Tofu](rezepte/hauptgerichte/miso-ramen-mit-knusprigem-tofu.cook)
- [Soja-Geschnetzeltes in cremiger Paprikasoße](rezepte/hauptgerichte/soja-geschnetzeltes-paprikasosse.cook)

## Konventionen
Ein Rezept pro .cook-Datei, Kategorien als Ordner, Tags und Portionszahl im YAML-Frontmatter. Der integrierte Parser unterstützt die verwendete Teilmenge von Cooklang.

## Lokal starten
```sh
python3 scripts/build.py
python3 -m http.server 8000 --directory dist
```

## Deployment
Unter Settings → Pages → Source GitHub Actions auswählen und den Workflow unter Actions starten. Weitere Pushes auf main aktualisieren die Website.
