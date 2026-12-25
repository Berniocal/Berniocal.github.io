/* Release 13: replace ambiguous "name any actor" with the actual role and
   full film title. Preserve old cards only for already scored round snapshots. */
(()=>{
 const data={
 'v5-140':[
 ['Zelená míle','Paul Edgecomb (dozorce)','Tom Hanks','https://stephenking.com/works/movie/green-mile.html'],
 ['Vratné lahve','Eliška Tkalounová','Daniela Kolářová','https://www.filmovyprehled.cz/en/film/23639/empties'],
 ['Marťan','Mark Watney','Matt Damon','https://www.20thcenturystudios.com/movies/the-martian'],
 ['Kolja','František Louka','Zdeněk Svěrák','https://www.filmovyprehled.cz/cs/person/1892/zdenek-sverak'],
 ['Vykoupení z věznice Shawshank','Andy Dufresne','Tim Robbins','https://watch.afi.com/movie/the-shawshank-redemption'],
 ['S čerty nejsou žerty','Petr Máchal','Vladimír Dlouhý','https://www.ceskatelevize.cz/porady/22695-s-certy-nejsou-zerty/tvurci/'],
 ['Obsluhoval jsem anglického krále','Jan Dítě (ve stáří)','Oldřich Kaiser','https://www.filmovyprehled.cz/cs/person/1794/oldrich-kaiser'],
 ['Pelíšky','Šebek (otec Michala)','Miroslav Donutil','https://www.ceskatelevize.cz/porady/1003204835-pelisky/tvurci/'],
 ['Terminátor 2: Den zúčtování','Sarah Connor','Linda Hamilton','https://www.lionsgate.com/movies/terminator-2-judgment-day'],
 ['Návrat do budoucnosti','Marty McFly','Michael J. Fox','https://www.backtothefuture.com/movies/credits-1985']
 ],
 'v5-141':[
 ['Počátek','Dom Cobb','Leonardo DiCaprio','https://www.bfi.org.uk/film/7666aa5b-0e00-50bc-8814-0028479d8767/inception'],
 ['Samotáři','Jakub','Jiří Macháček','https://www.filmovyprehled.cz/cs/film/16356/samotari'],
 ['Titanic (1997)','Rose (mladá)','Kate Winslet','https://www.paramount.com/movies/titanic'],
 ['Císařův pekař – Pekařův císař','Rudolf II.','Jan Werich','https://www.filmovyprehled.cz/cs/film/396131/cisaruv-pekar-pekaruv-cisar'],
 ['Pán prstenů: Společenstvo Prstenu','Frodo','Elijah Wood','https://www.bfi.org.uk/sight-and-sound/features/trimming-tolkien-faithfulness-peter-jacksons-lord-rings','https://www.youtube.com/watch?v=n5co_pkRVDQ'],
 ['Na samotě u lesa','Děda Komárek','Josef Kemr','https://www.filmovyprehled.cz/cs/film/397110/na-samote-u-lesa'],
 ['Jurský park (1993)','Alan Grant','Sam Neill','https://catalog.afi.com/Film/67200-JURASSIC-PARK'],
 ['Musíme si pomáhat','Josef Čížek','Boleslav (Bolek) Polívka','https://www.ceskatelevize.cz/porady/1010300963-musime-si-pomahat/tvurci/'],
 ['Marečku, podejte mi pero!','Jiří Kroupa st.','Jiří Sovák','https://www.ceskatelevize.cz/porady/18047-marecku-podejte-mi-pero/tvurci/'],
 ['Byl jednou jeden král…','Maruška','Milena Dvorská','https://ct24.ceskatelevize.cz/clanek/kultura/zemrela-milena-dvorska-herecka-s-nejkrasnejsima-ocima-195440']
 ]};
 const legacy={};
 for(const [id,rows] of Object.entries(data)){
  const i=window.QUIZ_CARDS.findIndex(c=>c.id===id);
  if(i<0)throw Error('Chybí filmový okruh '+id);
  const old=window.QUIZ_CARDS[i];legacy[i]=old;
  window.QUIZ_CARDS[i]={...old,question:'Kdo hrál tuto filmovou postavu?',kind:'Otevřená',mode:'oral',source:'Ověřeno podle filmových titulků, archivu NFA, ČT, AFI, BFI a distributorů',note:'Ověřeno 25. 12. 2026. U dvojích rolí je určená konkrétní podoba postavy.',items:rows.map(([film,role,answer,source,source2])=>({clue:role+'\n'+film,role,film,answer,source,...(source2?{source2}:{})}))};
 }
 window.QUIZ_LEGACY_V12=legacy;
})();
