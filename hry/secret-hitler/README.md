# Secret Hitler – česká adaptace pro Bernio
Bezplatná neoficiální webová adaptace společenské dedukční hry o zastavení nástupu diktatury.
5–10 lidí, každý na vlastním telefonu. Hra automatizuje rozdělení rolí, tajné hlasování, legislativu, pravomoci a vyhodnocení; skupina diskutuje osobně.
Pětimístný kód používá veřejnou signalizaci PeerJS, samotná hra používá přímé WebRTC připojení bez relay serveru. Po prvním načtení lze spojit zařízení offline výměnou QR nabídky a odpovědi pro každého hráče. Zakladatel zůstává připojený a drží autoritativní stav, proto je třeba důvěryhodný zakladatel. Klienti dostávají pouze svůj soukromý výřez. Návrat po výpadku používá původní tajný identifikátor sedadla. Hra vyčká na odpojeného živého hráče; vyřazení hráči nejsou podmínkou pokračování. Přímé QR spojení po skutečném přerušení vyžaduje nové párování. Obnovení hostitele po ukončení procesu není podporováno.
## Pravidla a licence
Originál: [Secret Hitler](https://www.secrethitler.com/), Mike Boxleiter, Tommy Maranges, Max Temkin, Mac Schubert. [Oficiální pravidla](https://www.secrethitler.com/assets/Secret_Hitler_Rules.pdf). Tato adaptace používá vlastní české parafráze, grafiku a implementaci, nikoli originální obrázky. 
Tato adresářová adaptace je zveřejněna pod [Creative Commons Attribution–NonCommercial–ShareAlike 4.0 International](https://creativecommons.org/licenses/by-nc-sa/4.0/). Není určena k prodeji, komerčnímu využití ani distribuci v obchodech s aplikacemi. Sdílené knihovny PeerJS, jsQR, fflate a QR generator mají vlastní licence v `../piskvorky/vendor`. 

## Tisková sada A4
Tlačítko Export do PDF (A4) na úvodní obrazovce a v pravidlech stáhne kompletní českou nekomerční tiskovou sadu: 9 stran A4 (obě desky jsou univerzální, fašistické pravomoci podle tabulky; poslední arch je volitelná šablona obálek), všech 17 zákonů, 10 rolí a 10 menších členství na společném archu, 20 hlasovacích karet, žeton a obě funkce. Tisk 100 % na neprůsvitný papír. Vlastní vektorové rozložení, stejná licence CC BY-NC-SA 4.0. PDF se po prvním načtení hry ukládá i do offline cache. Reprodukce: `python build-print.py` (ReportLab + DejaVu Sans), poté zkopíruj nový PDF i do původního názvu pro starší odkazy.

## Vizuální verze 4
Digitální desky s vlastní geometrickou ornamentikou v modré a červené, světlými políčky a výraznými závěrečnými poli. Ikony prezidentských pravomocí, karty zákonů, tajné role a kontrastní hlasovací karty. Hra i spojení mají nezměněná pravidla a protokol; tisková sada v2 zůstává dostupná.

## Tisková sada v3
Barevná retro varianta v devíti stranách A4, souvislé herní desky s poli přesně 58 × 39 mm, ornamentální rámy a barevné zákony/role, kontrastní ANO a NE. Původní úsporná v2 zůstává na své URL. Vizuální inspirace: [oficiální Print & Play](https://www.secrethitler.com/assets/Secret_Hitler_Print_and_Play.pdf). Originální vektorové kresby a český text; stejná nekomerční licence. Generátor: python build-print-v3.py.
