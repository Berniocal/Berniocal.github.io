# Deset na tahu

Samostatný český kvíz, 200 původních okruhů po deseti odpovědích. Herní otázky jsou odvozené z faktických dat, nikoli převzaté z komerčního balíčku. Ovládání a kresba vlastní.

## Kontrola dat 24. 12. 2026

Všech 1000 položek bylo programově porovnáno se staženými zdrojovými záznamy, případně nezávislým matematickým výpočtem. Výsledek: 1000/1000 bez nesouladu. U 100 hlavních měst je vyžadována shoda GeoNames a Countries; u 100 chemických položek PubChem a české názvy ve Wikidata. U ostatních faktických okruhů jsou použity příslušné vlastnosti Wikidata, oficiální Nobel Prize API nebo Countries; odkazy jsou přímo u odkrytých odpovědí. Databázové ověření nenahrazuje nezávislou odbornou revizi každého veřejného záznamu. Historické údaje a udělené ceny mají výslovný historický rozsah; nevymýšlíme aktuální žebříčky.

- https://download.geonames.org/export/dump/countryInfo.txt
- https://github.com/mledoze/countries
- https://pubchem.ncbi.nlm.nih.gov/rest/pug/periodictable/CSV
- https://api.nobelprize.org/v1/prize.json (CC0, ceny 1901–2024)
- https://query.wikidata.org/sparql (CC0, věcné vlastnosti a české názvy)

Spuštění: statický adresář této hry. `node test-engine.cjs` ověří přechody mezi tahy, ztrátu a zajištění bodů, další kolo a vítězství. Bez backendu, rozehraná partie je uložena pouze v prohlížeči.

PWA: manifest má samostatné `id`, `scope` a `start_url` `/hry/deset-na-tahu/`. Service worker ukládá jen soubory hry; při změně aplikace zvyš verzi její cache a nikdy nemaž cache jiných aplikací. Rozpracovaná hra má vlastní klíč místního úložiště.

## Druhá sada karet (24. 12. 2026)

Přepracováno všech 100 karet: 35 výběrů pravdivých možností s automatickým vyhodnocením, 19 otevřených, 18 dvojic s podobnými hodnotami, 11 pořadí, 5 barev, 4 čísla, 4 odhady, 2 století, 1 rok, 1 desetiletí. 1 000/1 000 nových odpovědí bylo znovu porovnáno s původními ověřenými fakty, novými údaji Wikidata (P17, P19, P641, P397, P2044), GeoNames + Countries (pozemní sousedství), PubChem a obrazovými daty Flagpedia (https://flagpedia.net/download/api; ověřené pruhy a oficiální potvrzení barev Litvy a Arménie). Výpočty, seřazení a pravdivost se následně ověřily samostatným kontrolním průchodem. U odhadů je přímo v otázce tolerance. Zdroje odkrytých odpovědí jsou pod informačním tlačítkem, mimo vlastní hru. Nová sada používá nový klíč rozehrané hry; uložená data první sady se nemažou.

## Obrázkové vlajky a střídání hráčů

Šest původních barevných karet nahrazeno šesti kartami 60 odlišných vlajek. Obrázky Flagpedia (`https://flagcdn.com/w160/{ISO2}.png`) jsou v lokálním datovém souboru, který je dostupný offline. Každý kód země souhlasí v Countries a GeoNames, 60 PNG bylo ověřeno a mají rozdílné hashe; zbývajících 94 karet zůstává beze změny. Jeden ukazatel aktuálního hráče, skóre v samostatném dialogu, jednorázové oznámení střídání (1,05 s), až 12 hráčů. Tlačítko Ukončit tah ponechá dosavadní body v tomto kole a vyřadí hráče do další karty. Při aktualizaci se v2 partie převezme včetně skóre; rozdělaná stará vlajková karta se bezpečně dohraje v původním znění. Staré údaje neodstraňujeme.

## Spolehlivá aktualizace
Vydání 4 používá verzi v URL každého měněného souboru, stažení s `cache: reload` a ověření verze HTML před aktivací workeru. Při opětovném otevření/ návratu do aplikace kontroluje update, při aktivaci nového workeru se načte nový balík. `/hry/deset-na-tahu-start.html` je mimo scope hry, ověří zveřejněnou verzi, registruje worker s verzovanou URL a čeká na aktivní verzi, poté přejde do hry. Odkaz v rozcestníku vede přes tento start. Nemění localStorage ani data ostatních aplikací a staré cache hry uklízí až po úspěšné instalaci nové. ID, scope a start URL instalované PWA zůstávají beze změny. Při dalším vydání zvýšit RELEASE/VERSION v souborech, query parametry assetů, version.json a očekávanou verzi startovací stránky.

## Vydání 5: dalších 100 karet
Původních 100 karet ponecháno beze změny. Nových 100 (1 000 odpovědí) je v samostatném souboru, včetně 60 nových obrázkových vlajek. Zdroje pro data: GeoNames + Countries, aktuální seznam ISO 4217 (září 2026), IANA, Světová banka (populace 2024, naděje dožití 2023), UNESCO (roky zápisu), Nobel Prize API (historické ceny), NASA Planetary Fact Sheet, PubChem, věcné vlastnosti Wikidata, přesný výpočet. U historických a statistických otázek je období uvedeno; nejde o odhady dnešních hodnot. Každá odpověď má příslušný zdroj. Kvízová formulace je původní. Existující partie zachovává aktuální kartu a skóre, nové karty se zamíchají mezi neodehrané podle zvoleného tématu. Ukončené partie se nemění. Offline balík 5 obsahuje oba nové soubory.

## Vydání 6: otázky jednotlivě
Podle pokynu Jana nahrazeno všech 59 porovnávacích karet (dvojice, vzájemné pořadí, stejná čeleď dvou zvířat) samostatnými otázkami a tvrzeními. Celkem stále 200 karet. Pravidla pro všechny další změny: [QUESTION-RULES.md](QUESTION-RULES.md). Původní znění změněných karet je pouze kompatibilní záloha pro již zodpovězené žetony a jejich historii; při nové hře se nepoužívá. Aktualizace nemění skóre.

## Vydání 7: jednotlivé položky, témata a pořadí
Odstraněno dalších 79 karet s párováním tvrzení nebo obtížnými názvy čeledí. Každý žeton je samostatný objekt; otázka buď žádá konkrétní odpověď, nebo určuje společnou podmínku pro výběr pravdivých položek. Stále 200 karet a 120 unikátních vlajek. Po dokončení kola se otevře celkové skóre seřazené podle připsaných bodů, včetně shodného pořadí. Více témat lze zvolit nativními zaškrtávátky; hlavní zaškrtávátko Všechny má i částečný stav. Starší uložené partie a historie mají kompatibilní původní znění již rozehraných odpovědí.

## Vydání 8: logické hádanky a obrysy států
Nahrazeny všechny 14 karty se školními výpočty. Šest nových zeměpisných karet (60 siluet) je vytvořeno z dat Natural Earth Admin 0 Countries 1:50m, public domain: https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-countries-2/. Sever je nahoře, měřítko je individuální, hlavní území bez vzdálených zámořských oblastí. Celkem 206 karet a 2 060 odpovědí. Nové zdroje, siluety i kompatibilní znění 14 změněných karet jsou obsaženy v offline balíčku.

## Vydání 9: známé siluety
40 pečlivě vybraných států (20 evropských a 20 dalších, včetně USA a Kanady). Dvě původní karty obrysů nahrazeny přímočarými otázkami o německých sousedech a vnitrozemských státech. Celkem stále 206 karet, 2060 odpovědí. Původní obrázky nezobrazuje nový balíček; jsou jen v kompatibilní záloze pro rozehrané zodpovězené karty.

## Vydání 10: okamžité otevření hry
Startovací stránka již nečeká na síťový dotaz, registraci service workeru ani dokončení aktualizace: přejde rovnou ke hře, odkaz je vždy viditelný i bez JavaScriptu. Nová verze se aktualizuje nezávisle na otevřeném rozhraní. Síťový dotaz na verzi má časový limit; při nedostupné síti se použije ověřený kompletní balík z cache. Rozehrané hry nejsou mazány.

## Vydání 11: 250 okruhů a neopakování
Přidáno 44 karet (440 položek), předchozích 206 beze změny. Nové tematické okruhy: Česko 10, Jídlo 8, Osobnosti 8, Kultura 8, Vesmír 4, Svět kolem nás 4 a Historie 2. Zdroje u jednotlivých odpovědí: GeoNames, Wikidata (věcné vlastnosti), české a zahraniční oficiální instituce, NASA/IAU, VisitCzechia a USDA. Prohlížeč si pamatuje skutečně zobrazené okruhy podle stabilního ID a vybírá s nejnižším počtem zobrazení. Stejné téma se tedy nevrací před vyčerpáním dostupných nehraných karet; změna tématu ani nová hra nevymaže historii. Uložení z dřívější verze zachová dostupnou rozehranou partii, dávno ukončené partie před zavedením paměti ale není možné zpětně zjistit.

## Vydání 12: každá položka je otázka ano/ne
Všech 104 karet s jednotnou podmínkou (1 040 položek) je explicitně přeformulováno na otázku ano/ne. Odkrytí ukáže pravdivost a případný údaj; hráč následně sám označí správnost své vyslovené odpovědi. Kladné i záporné tvrzení může přinést bod. Ostatních 146 karet, všechny údaje a zdroje, stabilní identifikátory a uložená historie i skóre se nemění.

### Verze 13 – filmové role
Dva nejednoznačné filmové okruhy (20 položek) v aktivním balíčku byly nahrazeny konkrétními rolemi s úplnými názvy filmů a ověřeným hercem či herečkou. Staré znění zůstane pouze v již zodpovězených rozehraných kolech a jejich undo snímcích. Ostatních 248 okruhů, počty zobrazení, ID, skóre a herní ovládání zůstávají stejné.

### Verze 14 – společenský kvíz místo drilu
Devět mechanických logických okruhů nahrazeno 90 ověřenými položkami o příslovích, měnách, českých památkách, jídle, sportu a filmových rolích. Celkem stále 250 okruhů. Zachována rozehraná kola, uložené skóre a evidence zobrazení; dosud nehrané karty respektují vybraná témata.

## Verze 15 – 300 okruhů, pestřejší všeobecný přehled
Nových 50 okruhů a náhrady stereotypních karet. Rozmanitější české a světové dějiny, vědecké objevy a základy ZŠ/SŠ, společenské znalosti z různých témat, krátké smysluplné slovní hádanky. Vlastní formulace; per-položkové odkazy na odborné zdroje, u některých tematický zdroj. Inspirace: [ČT edu](https://edu.ceskatelevize.cz/hra/hra-dejepic), [Vesmír](https://edu.ceskatelevize.cz/video/6173-kviz-vesmir), [Umíme to – dějepis](https://www.umimefakta.cz/dejepis-tema-5-trida).

## Verze 16
Krátká heslovitá řešení; 10 řadicích karet s jedinečným pořadím 1–10 (prezidenti, události, olympiády, filmy, knihy, skladatelé, hory, populace, planety, česká města). Vyvážené otevřené místo triviálních ano/ne. 300 okruhů zůstává. Historické karty a dlouhé definice zkráceny. Na řadicích kartách symbol ? místo čísla žetonu.

## Verze 17 – hlasové odpovědi a sólo hra

- Krátké klepnutí na žeton stále okamžitě odkryje odpověď k ručnímu hodnocení.
- Podržení žetonu (420 ms) zapne rozpoznávání češtiny, pokud je dostupné. Zobrazuje stav mikrofonu, události zachycené řeči a průběžný přepis. Uvolnění zastaví rozpoznávač; před potvrzením skóre lze přepis upravit, zkusit jej znovu nebo odkrýt odpověď a rozhodnout ručně.
- Rozpoznávání zajišťuje Web Speech API prohlížeče, přednostně místní nainstalovaný český jazykový balíček, jinak až po výslovném povolení jeho běžná (případně internetová) služba. Hra sama zvuk neposílá na vlastní server, nezaznamenává jej ani neukládá přepis. Bez dostupného rozpoznávače fungují psané odpovědi a původní ruční hra offline.
- Hodnotí se podle lokálního seznamu odpovědí: normalizace zápisu, některé běžné alternativní názvy, příjmení u otázek na osoby, ano/ne, pořadí, české číslovky a letopočty včetně výslovně povolené odchylky. Podobné nebo nejisté odpovědi je vhodné zkontrolovat; nezapočítávají se automaticky. Tato verze nemění databázi otázek ani pravidla bodování.
- API: https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition. Test: `node test-voice.cjs` (3 026 kontrol), `node test-questions.cjs`. Interakce a PWA ověřeny v simulovaném mobilním prohlížeči s testovacím rozpoznávačem; skutečný mikrofon a dostupnost české služby se liší podle prohlížeče.

## Verze 18 – stručné vyhodnocení hlasové odpovědi

Po rozpoznání zůstává jen editovatelné pole „Tvoje odpověď“ s krátkým výsledkem, „Správná odpověď“ a tlačítka „Potvrdit“ / „Vyhodnotit ručně“. Nejistý přepis lze opravit nebo ručně posoudit; při ručním hodnocení zůstávají obě odpovědi viditelné. Během poslechu, prvního povolení mikrofonu nebo při chybě zůstávají potřebné ovládací prvky. Odkrytí krátkým klepnutím beze změny.

## Verze 19 – přehlednější výsledek diktování

Velké vycentrované Správně, Špatně nebo Nevím mezi odpověďmi a rozhodovacími tlačítky; ruční hodnocení vlevo, potvrzení vpravo. Nezměněná logika hry a přepisu.

## Verze 20 – nabídka instalace

Po zpřístupnění instalace prohlížečem zobrazí vlastní nabídku Instalovat / Později / Nikdy (Safari na iOS zobrazí návod). Později odloží nabídku o 24 hodin, Nikdy vypne automatické nabídky; ruční instalace v horní liště zůstává dostupná. V již nainstalované aplikaci se nabídka nezobrazuje.

Volitelná úvodní nabídka mikrofonu před hrou po vyřešení nabídky instalace; pouze po potvrzení se vyžádá oprávnění a ihned uvolní testovací zvuková stopa. Přeskočení ponechá původní povolení při prvním dlouhém podržení.

## Verze 21 – méně návodné otázky

Audit všech 3 000 položek pomocí porovnání kořenů slov, ručního posouzení kandidátů a cílených oprav. Zachovány všechny okruhy a jejich ID; rozlišující fakt musí hráč znát. Rozpracované kolo s odkrytými žetony si zachová předchozí znění.

## Verze 22 – přesné otázky a hlasová synonyma

Bez změn ovládání: letopočet není součástí nápovědy, cíl New Horizons je přesně určen. Výslovné plné alternativy v odpovědích (např. Iberský poloostrov, virtuální obraz) se uznávají i při diktování. Rozpracované kolo si ponechá předchozí otázky.

## Verze 23 – společný typ odpovědi v desítce

Všech 300 okruhů zkontrolováno, promíchané desítky přeskupeny: např. osobnosti, panovníci, myslitelé, státní útvary, památky, pohoří, řeky, historické listiny a vědní pojmy. Z velké části využity stávající položky. Pokud některý okruh nebyl celý, doplněny vhodné otázky. Veškeré ano/ne, řazení a obrazové karty beze změny. Rozpracovaná zodpovězená kola zachovají přesně původní znění, skóre i historii.

## Verze 24 – literární postavy bez dějové nápovědy

Samostatné desítky pohádek, české klasické literatury a Shakespearových her. V kartách se jménem postavy pouze její jméno (např. Helena Gloryová), nikoli popis děje nebo prozrazující vysvětlení. 300 okruhů, stejné identifikátory a zachování rozehraných karet.

## Verze 25 – vlastní otázky, Excel a matematika

V lobby stáhni šablonu .xlsx, vyplň list Otázky (jeden řádek = jedna desítka, A společné zadání, B/C žeton 1 a odpověď, D/E žeton 2… až T/U; V typ, W kategorie volitelné). Obrázky mohou být vložené přímo do buňky Excelu 365 nebo ukotvené levým horním rohem nad příslušnou buňkou (PNG/JPG, GIF/WEBP/BMP se převedou na statický rastrový obraz). TeX zapisuj jako text mezi `$…$`, `\(…\)`, případně dvojitými dolary. Lokální MathJax 3.2.2 (Apache-2.0) podporuje základní a AMS příkazy, žádné načítání rozšíření z importu. Vzorce a obrázky v odpovědích lze hodnotit ručně.

Po importu hra skryje výběr témat, vyber počet hráčů, pořadí podle Excelu či náhodné a začni hru pouze s importovaným sešitem. Sada je uložena místně v IndexedDB; hra má vlastní uložený stav a neovlivní běžné okruhy. Po návratu do lobby můžeš přepnout běžné otázky/poslední import. Export umožní stáhnout jedno běžné téma, všechny nebo poslední vlastní sadu jako upravitelný XLSX včetně obrázků a typu otázek. Excelové vzorce se nespouštějí, webové obrázky se nenačítají.

## Verze 26 – pořadí úvodní nabídky

Běžná nastavení hry a tlačítko Začít hru jsou před nástroji Excel. Po importu je volba pořadí vlastní sady přímo před tlačítkem Začít hru.
