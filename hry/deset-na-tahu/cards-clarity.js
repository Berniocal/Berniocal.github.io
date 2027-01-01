/* V22: two precise clues; keep the V21 form for already played cards. */
(()=>{const cards=window.QUIZ_CARDS;window.QUIZ_LEGACY_V21={};const patches=[
 ['v2-061',7,{clue:'Pařížská světová výstava, pro niž vznikla Eiffelova věž',answer:'1889',source:'https://www.toureiffel.paris/en/the-monument/universal-exhibition'}],
 ['v5-174',2,{clue:'New Horizons – průlet u trpasličí planety v roce 2015',answer:'Pluto',source:'https://science.nasa.gov/mission/new-horizons/'}]
];for(const [id,j,item] of patches){const i=cards.findIndex(c=>c.id===id);if(i<0)throw Error('Missing card '+id);const c=cards[i];window.QUIZ_LEGACY_V21[i]=c;const items=c.items.slice();items[j]=item;cards[i]={...c,items};}})();
