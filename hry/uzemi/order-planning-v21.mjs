import {validateOrders} from './engine-v21.mjs';
export const orderKind=(state,player,order)=>state.cells[order.to]?.owner===player?'move':'attack';
export function draftTotals(state,player,draft){
 const total=Object.values(state.cells).reduce((n,c)=>n+(c.owner===player?c.troops:0),0);
 let move=0,attack=0;for(const o of draft){if(orderKind(state,player,o)==='move')move+=o.n;else attack+=o.n}
 return {free:total-move-attack,move,attack};
}
export function orderLimit(state,player,draft,index){
 const o=draft[index],c=o&&state.cells[o.from];if(!c||state.finished||c.owner!==player||state.players[player]?.eliminated)return 0;
 return c.troops-draft.reduce((n,x,i)=>n+(i!==index&&x.from===o.from?x.n:0),0);
}
export function changeOrderAmount(state,player,draft,index,n){
 if(!draft[index]||!Number.isSafeInteger(n)||n<0||n>orderLimit(state,player,draft,index))return null;
 const next=draft.map(o=>({...o}));if(n===0)next.splice(index,1);else next[index].n=n;
 return validateOrders(state,player,next)?next:null;
}
