# Území
Česká deterministická strategická PWA, 2–12 účastníků. Pravidla 0.3 jsou v samostatném prostoru Území; zde jsou implementační rozhodnutí první verze.

## Hra
- Tři vyvážené typy map, čtyři velikosti (pro 9–12 hráčů minimálně velká), 3–50 kol, volitelný limit 30–300 s, výchozí start 5 jednotek.
- Všechny tahy vyhodnocuje hostitel. Přesuny v souvislém vlastním území, útok na jedno sousední políčko, jediné použití každé jednotky. Plánované jednotky lze přesměrovat z cíle s validací původního zdroje.
- Vlastnictví se nemění bez dobytí; základny nelze napadnout. Neutrální posádky a předvídatelné hlídky; hory, hradby a obousměrné tunely. Po kole (mimo poslední) základny +3, kasárna/osady +1.
- Pro souboj dvou stran platí voják za vojáka, základní obrana neubližuje. Více stran: každá ztrácí nejvýše počet svých skutečných jednotek proti součtu skutečných protivníků. Přežívá pouze strana s početní převahou; útočník dobyde políčko, jen pokud převaha překoná i terénní obranu. Poměrné přiřazení ztrát je deterministické. V týmech se útočné síly sčítají, ale spojenecká území jsou samostatná: nelze se přes ně přesunout, ani je napadnout. Políčko získá největší přispěvatel (při rovnosti pořadí účastníků); přeživší spojenecké jednotky se vracejí. Přeživší útočníci ustoupí do původního políčka, pokud je stále jejich; jinak do prvního sousedního vlastního podle stabilního řazení, jinak jsou ztraceni.
- Kolo končí po potvrzení všech nebo po limitu; vyhodnotí se poslední platné plány. Osobní souhrn, veřejná mapa, žebříček týmů/samostatných hráčů.
- Místní režim s počítači (3 úrovně) a předáváním jednoho zařízení. Časový limit při předávání je na tah každého místního hráče.

## Spojení
Pětimístný kód potřebuje veřejný PeerJS signalizační server (internet při párování), přímé WebRTC data channel bez STUN/TURN ke každému hráči. Internet může po zahájení hry odpadnout, je-li přímé spojení navázáno. Bez internetu se páruje každé zařízení dvěma QR kódy nabídka/odpověď nebo jejich textovou podobou. Hostitel musí zůstat připojený. Hostitelův prohlížeč je autoritativní, toto není systém proti podvádění správcem klienta. Při výpadku hosta hra nepokračuje; při odpojení hostova soupeře se jeho poslední platný plán použije a další kola zůstává stát. Přímé Wi-Fi závisí na místní síti a browseru. QR a peerJS knihovny sdílí existující lokální vendor soubory Piškvorek; PWA má vlastní scope, cache, jméno a vzhled, nesahá na jiné hry. 

## Testy
`node test.mjs`: pravidla, mapy, souboje, návraty, týmy, platnost botů, úplné hry. Prohlížečové testy jsou prováděny na desktopu i úzkých mobilních rozměrech. Reálné párování vyžaduje dvě fyzická zařízení na stejné síti.

## Verze 2
Čas kola určuje monotónní hodiny hostitele. Host odesílá zbývající dobu, hosté ji měří lokálně pouze pro zobrazení; automatický konec a použití posledních platných tahů řeší výhradně hostitel. Rozdílný čas zařízení neuzamkne tah předčasně. Výchozí základny jsou až po rozmístění terénu voleny ze skupiny se stejným počtem legálních a prázdných sousedních políček, s preferencí vzájemného odstupu.

## Verze 3
Pětimístné párování ověřuje obousměrný aplikační handshake před zařazením hráče (stejný princip jako v Piškvorkách). Host čeká na registraci místnosti u signalizační služby, hosté provedou až tři pokusy při nedostupné místnosti nebo nedokončeném přímém spojení. Po potvrzení se hosté odpojí od signalizační služby, zatímco hostitel zůstává připraven přidat další hráče. Přenos dat nadále používá přímý kanál WebRTC bez STUN/TURN. Pro kódové spojení doporučujeme verzi 3 na všech telefonech; host verze 3 může přijmout staršího klienta verze 2, obráceně nikoli. Na úvodní obrazovce je výrazné tlačítko Naskenovat QR kód, které ihned požádá o fotoaparát bez nutnosti připojit se kódem; po neúspěšném spojení lze QR použít i v čekárně. Textový kód zůstává jako alternativa při chybě fotoaparátu. Automatické testy párování: `node test-network.mjs`.

## Verze 4
PeerJS JSON kanál má limit 16 300 bajtů (největší mapa má přes 18 kB již před hlášením o kole). Přenos velkých stavů a hlášení nyní používá kontrolované fragmenty pod 8,1 kB včetně hlavičky, se sestavením před zpracováním; funguje i pro QR spojení. Host čeká na potvrzení mapy od všech připojených hráčů, teprve poté spustí čas kola a odemkne akce. Nepotvrzenou mapu automaticky znovu posílá, duplicity nesmažou tah; zpožděné potvrzení startu se také obnoví. První pokus o spojení čeká nejvýše 8 sekund místo 12, čekání na signalizaci 7,5 sekundy, mezi pokusy 0,4 s. Všechna zařízení musí používat verzi 4. `node test-transport.mjs` ověřuje kompletní mapy všech velikostí a Unicode proti skutečnému limitu PeerJS.

## Verze 5
Původní textové značky na mapě nahrazují vlastní vektorové miniatury základny, kasáren, pevnosti, osady, hor a tunelu. Každé obsazené políčko ukazuje figurku vojáka a samostatný kontrastní odznak s přesným počtem jednotek. Stejné obrázky jsou v legendě, zůstávají ostré při zoomu, fungují offline a neovlivňují klikání, pravidla ani síťový protokol verze 4.

## Verze 6
Na mobilu je mapa zpočátku přiblížená na vlastní základnu; lze se vrátit na celý výkres, používat +/−, dvouprsté přiblížení a posun až do 600 %, na PC Ctrl+kolečko. Výklad jednotek: černé číslo jsou jednotky na místě (u vlastních dosud volné), modré plánovaný přesun na vlastní území, červené plánovaný útok. Příchozí skupiny jsou samostatné, znovu je nelze použít jako jednotky v cíli; plán lze přeplánovat pouze z původního zdroje, jak určují pravidla. Legenda výslovně uvádí přírůstky vojáků za kolo a obranu pevnosti. Síťový protokol zůstává kompatibilní v běžném režimu. Volitelný režim Dobytí základen: základna má pasivní obranu 3; prázdnou porazí 4, se třemi obránci 7 útočníků. Přírůstek +3 až po vyhodnocení, zničená základna už nerekrutuje. Boje proběhnou současně, poté vyřazený hráč ztratí zbývající jednotky, jeho další území se neutralizuje. Vyhrává poslední hráč nebo tým s živou základnou, při zničení všech současně remíza. Bez pevného limitu kol. V původním režimu Počet kol jsou základny nadále nedobytné. Pro nový cíl potřebují všichni hráči verzi 6.
