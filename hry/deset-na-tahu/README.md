# Deset na tahu

Samostatný český kvíz, 100 původních okruhů po deseti odpovědích. Herní otázky jsou odvozené z faktických dat, nikoli převzaté z komerčního balíčku. Ovládání a kresba vlastní.

## Kontrola dat 24. 12. 2026

Všech 1000 položek bylo programově porovnáno se staženými zdrojovými záznamy, případně nezávislým matematickým výpočtem. Výsledek: 1000/1000 bez nesouladu. U 100 hlavních měst je vyžadována shoda GeoNames a Countries; u 100 chemických položek PubChem a české názvy ve Wikidata. U ostatních faktických okruhů jsou použity příslušné vlastnosti Wikidata, oficiální Nobel Prize API nebo Countries; odkazy jsou přímo u odkrytých odpovědí. Databázové ověření nenahrazuje nezávislou odbornou revizi každého veřejného záznamu. Historické údaje a udělené ceny mají výslovný historický rozsah; nevymýšlíme aktuální žebříčky.

- https://download.geonames.org/export/dump/countryInfo.txt
- https://github.com/mledoze/countries
- https://pubchem.ncbi.nlm.nih.gov/rest/pug/periodictable/CSV
- https://api.nobelprize.org/v1/prize.json (CC0, ceny 1901–2024)
- https://query.wikidata.org/sparql (CC0, věcné vlastnosti a české názvy)

Spuštění: statický adresář této hry. `node test-engine.cjs` ověří přechody mezi tahy, ztrátu a zajištění bodů, další kolo a vítězství. Bez backendu, rozehraná partie je uložena pouze v prohlížeči.

PWA: manifest má samostatné `id`, `scope` a `start_url` `/hry/deset-na-tahu/`. Service worker ukládá jen soubory hry; při změně aplikace zvyš verzi její cache a nikdy nemaž cache jiných aplikací. Rozpracovaná hra má vlastní klíč místního úložiště.
