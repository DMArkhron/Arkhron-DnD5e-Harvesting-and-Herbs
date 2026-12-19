// Regras puras da oficina: valor em PO e escolha de materiais.
export const COIN={pp:10,gp:1,ep:.5,sp:.1,cp:.01};
export const toCp=price=>Math.round((Number(price?.value)||0)*(COIN[price?.denomination]??1)*100);
/** units: [{id,tags,cp}] uma entrada por unidade. Cobre cada tag e o valor pedido com o menor excesso que a busca simples alcança. */
export function pickMaterials(units,tags,targetCp){
  const free=[...units].sort((a,b)=>a.cp-b.cp),picked=[];
  const take=u=>{picked.push(u);free.splice(free.indexOf(u),1);};
  const covers=(list,t)=>list.some(u=>u.tags.includes(t));
  const missing=[];
  for(const t of tags){if(covers(picked,t))continue;const u=free.find(x=>x.tags.includes(t));if(u)take(u);else missing.push(t);}
  let sum=picked.reduce((n,u)=>n+u.cp,0);
  while(sum<targetCp&&free.length){
    const rest=targetCp-sum;
    let u=null;for(const x of free){if(x.cp<=rest)u=x;else break;}
    u??=free[0];take(u);sum+=u.cp;
  }
  for(const u of [...picked].sort((a,b)=>b.cp-a.cp)){
    const others=picked.filter(x=>x!==u);
    if(sum-u.cp>=targetCp&&tags.every(t=>missing.includes(t)||covers(others,t))){picked.splice(picked.indexOf(u),1);sum-=u.cp;}
  }
  return {picked,sum,missing,deficit:Math.max(0,targetCp-sum)};
}
/** Tira um valor das moedas do personagem; devolve null se não der. */
export function payCoins(currency,cp){
  const rate={pp:1000,gp:100,ep:50,sp:10,cp:1};
  let total=Object.entries(rate).reduce((n,[k,v])=>n+(Number(currency?.[k])||0)*v,0);
  if(total<cp)return null;
  total-=cp;const out={};
  for(const k of ["pp","gp","sp","cp"]){out[k]=Math.floor(total/rate[k]);total%=rate[k];}
  out.ep=0;return out;
}
