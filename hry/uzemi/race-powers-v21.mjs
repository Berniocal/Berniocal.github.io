export const RACE_LEVEL_NAMES=['Vypnuto – všichni stejně','1 – mírné schopnosti','2 – silné schopnosti'];
export const RACE_POWERS={
 human:['Každé páté kolo +1 voják v základně.','4 vojáci v základně za kolo, každé čtvrté kolo 5 (místo 3).'],
 elf:['Skupina od 6 může projít přes sousední vlastní pole a rovnou obsadit prázdné neutrální pole.','Skupina od 3 může projít přes sousední vlastní pole a rovnou zaútočit na cizí či neutrální pole.'],
 skeleton:['Při alespoň 3 padlých v jednom střetu se 1 obnoví v základně, nejvýše 1 za kolo.','Jeden padlý z každého střetu se obnoví v základně, nejvýše 3 za kolo.'],
 orc:['Skupina od 4 má proti obsazené pevnosti nebo základně bonus bojové síly +1.','Skupina od 2 má proti obsazenému poli bonus bojové síly +1 (nevytváří vojáka).'],
 goblin:['Prázdné neutrální obyčejné pole má obranu o 1 nižší.','Neutrální pole má obranu o 1 nižší, až 2 poražení neutrální vojáci se přidají.'],
 dwarf:['Na vlastních kasárnách a pevnostech obrana +1.','Na vlastních polích obrana +1, přítomná posádka má navíc bonus bojové síly +2.'],
 golem:['Obyčejné vlastní pole s alespoň 3 vojáky má obranu +1.','Skupina od 3 zachrání jednoho padlého v každém boji. Při prohře se zachráněný stáhne, má-li kam.'],
 lizard:['Osada s posádkou od 2 má bonusového vojáka každé třetí kolo.','Osada s posádkou od 3 vyrábí 2 vojáky za kolo místo 1, každé třetí kolo 3.'],
 frost:['Pevnost s posádkou od 2 vyrábí vojáka každé druhé kolo.','Pevnost s posádkou od 2 vyrábí 1 vojáka za kolo.'],
 demon:['Při dobytí soupeřovy náborové budovy získá jednoho vojáka, nejvýše 1 za kolo.','Při dobytí soupeřova pole získá 1 vojáka, při dobytí bráněného 2.']
};
const BASE_POWERS={
 human:'4 vojáci v základně místo 3, každé čtvrté kolo jen 3.',
 elf:'Skupina od 3 může projít přes jedno vlastní sousední pole a rovnou zaútočit; každé třetí kolo přes až dvě vlastní pole.',
 skeleton:'Jeden padlý ze střetu se obnoví v základně, nejvýše 1 za kolo (každé třetí kolo až 2).',
 orc:'Bonus bojové síly +1 proti obsazenému poli: od 2 vojáků proti hráči, od 3 proti neutrálním.',
 goblin:'Obrana neutrálního pole i prázdného soupeřova obyčejného pole −1. Až 2 poražení neutrální vojáci se přidají; každé třetí kolo navíc +1 při prvním dobytí prázdného neutrálního pole.',
 dwarf:'Na vlastních polích obrana +1, přítomná posádka má navíc bojovou sílu +1.',
 golem:RACE_POWERS.golem[1],
 lizard:'Osada s posádkou od 3 vyrábí 2 vojáky místo 1, každé páté kolo jen 1.',
 frost:'Pevnost s posádkou od 2 vyrábí 1 vojáka každé druhé nebo páté kolo; bonus se nesčítá.',
 demon:RACE_POWERS.demon[1]
};
export const powerText=(id,lvl,goal='rounds')=>goal==='bases'?lvl===2?BASE_POWERS[id]||'':'':RACE_POWERS[id]?.[lvl-1]||'';
