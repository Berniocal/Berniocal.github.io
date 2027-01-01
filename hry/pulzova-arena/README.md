# Pulzová aréna | Bernio
Původní česká arkádová hra shora se stylizovanými roboty, vlastními mapami a grafikou. Žádné původní prvky jiných komerčních her. Dva týmy velikosti 2–4 (celkem 4–8 robotů), libovolný počet lidských hráčů od 1, volná místa doplní počítač. Tři roboti, tři mapy, tři obtížnosti, 1–3 minuty, režimy souboj (12 bodů) nebo kontrola zóny (25 bodů). Žádné mikrotransakce. Telefon: dva joysticky, speciál. PC: WASD/šipky, myš a mezerník. Základní pomoc v aplikaci.

## Připojení
Host drží autoritativní simulaci 30 Hz; host posílá snímky ~10 Hz, klient posílá pouze ovládání. Pětimístný kód využívá internet jen ke spárování pomocí veřejné signalizace PeerJS, samotný přenos je přímo na místní síti. Bez internetu dvojice QR pro každého hráče po načtení PWA. Všechny roboty řídí host, odpojeného dočasně zastoupí bot. Při opětovném připojení stejným kódem a stejným identifikátorem sedadla se přebírá vlastní robot. Zakladatel musí zůstat připojený; pokud ukončí hru, zápas končí. Přímý QR bez internetu je dostupný v lobby, při přerušení aktivního offline spoje není automatická obnova zaručena. Hra bez hosta funguje lokálně proti botům. Žádné sdílení dat s aplikacemi Území a Secret Hitler (vlastní PWA, namespace, QR prefix).

## Test
`node test-engine.mjs` – simulace, zdi, vstupy, skóre, zóna, náhradní boti, časování, znovuobnovení. Grafika přes canvas, žádné externí herní soubory. Používají se pouze sdílené knihovny PeerJS, jsQR, fflate a qrcode ze stávajících Piškvorek.

## Grafický styl v2
Vektorové ilustrace arén s tematickými povrchy, reliéfními překážkami, rozlišitelnými roboty, portréty v nabídce a animovanými pulzy. Statické pozadí každé mapy a šest barevných robotických spritů se vykreslí jednou do lokálního canvasu a znovu používají. Vizuální úpravy nemění fyziku, rozměry překážek, rychlosti, skóre ani síťový protokol. Vše funguje i bez externích grafických souborů.

## Mobilní míření v3
Pravý ovladač: klepnutí vypustí jeden pulz k nejbližšímu soupeři, držení a tažení ukáže směr/dosah a vystřelí až při uvolnění. Návrat prstu do počátečního středu po tažení zruší výstřel; zrušený dotyk nebo ztráta okna také nestřílí. Pohyb levým palcem zůstává nezávislý. Počítač a ovládání myší zachovávají původní chování. Host v3 jednorázový příkaz zachytí i mezi dvěma simulačními tiky a ověří munici a prodlevu; změna je zpětně slučitelná s dosavadními průběžnými vstupy. Pro spolehlivou novou obsluhu obnovit aplikaci na všech telefonech. Testy: `node test-engine-v3.mjs`.


## Pohyb, ruční míření a šikmý pohled v4
Levý joystick začíná pod palcem v levé polovině arény a jeho střed se průběžně posouvá, když palec vyjede mimo dosah. Dotyk je zachycen po celou dobu, pohyb a míření jsou nezávislé. Pravý ovladač vyžaduje skutečné ruční tažení; klepnutí bez zamíření ani přidržení nevystřelí, po návratu do středu se útok zruší. Při uvolnění se odešle jediný útok. Zorný úhel má zploštěnou zem a vzpřímené roboty, směry míření a pohybu se převádějí mezi obrazovkou a světem. Travnatá místa dávají 15 % pohybový bonus. Jiskra: laser/výpad, Kovák: energetická raketa/štít, Spektrum: energetická čepel/kruhová vlna. Herní logiku rozhoduje host. Pro společnou hru obnovit na všech zařízeních v4; starší a nové klienty nelze míchat.


## Přehledná kamera a útoky klepnutím v5
Oddálený šikmý pohled ukazuje na výšku širší část mapy a na šířku téměř celou mapu; figurky jsou menší a jejich kolizní rozměry zůstávají stejné. Levý pohyblivý joystick z v4 zůstává. Krátké klepnutí provede jeden ruční útok. Podržení ukáže skutečnou dráhu střely nebo sektor čepele, tažením lze domířit a uvolněním se provede stejný útok. Směr volí klepnutí do pravé části mapy nebo na okraj červeného ovladače; jeho střed používá směr postavy. Po zamíření lze návratem do středu výstřel zrušit. Žádné automatické cílení ani opakovaná střelba při držení. Herní fyzika a síťový protokol v4 jsou zachovány.


## Rychlé útoky ve směru pohybu v6
Na mobilu krátké klepnutí nezaměřuje místo dotyku ani soupeře. Vystřelí ve směru aktuálního pohybu, v klidu podle natočení postavy. Podržení přibližně 160 ms nebo záměrné tažení zobrazí skutečnou trajektorii či sektor a umožní ruční zamíření a jednorázový útok při uvolnění. Zpět do středu u směrového ovladače zruší domířený útok. Postava a její vybavení se vykreslují podle skutečného plynulého úhlu, nikoli výběrem z osmi pevných směrů. Ovládání myší, kamera, herní fyzika, volby postavy a síťový protokol v4 jsou beze změny.

## Verze 7
Krátký dotyk: útok se odesílá přímo při uvolnění, bez kreslení trajektorie či čekání na další interval vstupu. Ruční míření se zachovává: při podržení nebo tažení obě dotyková kolečka následují palec i mimo původní kruh. Návrat do aktuálního středu ruší ručně mířený útok. Síťový protokol a herní simulace beze změny.
