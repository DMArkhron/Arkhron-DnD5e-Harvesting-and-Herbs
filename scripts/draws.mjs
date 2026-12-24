// Os três jeitos de decidir o loot, usados na colheita e nas ervas.
import {tr} from "./i18n.mjs";
export const MODES=[["teste","Teste do jogador","fa-dice-d20"],["sorteio","Sortear","fa-shuffle"],["mao","Escolher à mão","fa-hand-pointer"]];
export const freshDraw=()=>({mode:"teste",drawKind:"dado",formula:"",count:1,picked:[],total:"",actorId:"",result:null,delivered:false});
export const drawContext=s=>({modes:MODES.map(([id,label,icon])=>({id,label:tr(label),icon,sel:s.mode===id})),teste:s.mode==="teste",sorteio:s.mode==="sorteio",mao:s.mode==="mao",dado:s.drawKind==="dado",
  go:tr({teste:"Gerar loot",sorteio:"Sortear loot",mao:"Usar as escolhidas"}[s.mode])});
export const keepDraw=({mode,drawKind,formula,count,actorId})=>({mode,drawKind,formula,count,actorId});
export const characters=selected=>game.actors.filter(a=>a.type==="character").sort((a,b)=>a.name.localeCompare(b.name)).map(a=>({id:a.id,name:a.name,img:a.img,sel:a.id===selected}));
export const togglePick=(s,i)=>{const set=new Set(s.picked);set.has(i)?set.delete(i):set.add(i);s.picked=[...set];};
/** Devolve o que foi ganho e como, ou null se faltar algo (já avisando o mestre). */
export async function decide(s,list,dcOf,label){
  const warn=text=>{ui.notifications.warn(tr(text));return null;};
  if(s.mode==="mao"){
    const won=list.filter((_p,i)=>s.picked.includes(i));
    return won.length?{won,how:tr("Escolha do mestre"),total:null}:warn("Clique no que o grupo conseguiu.");
  }
  if(s.mode==="sorteio"&&s.drawKind==="partes"){
    const n=Math.max(1,Math.min(list.length,Math.floor(Number(s.count)||1))),won=[...list];
    while(won.length>n)won.splice(Math.floor(Math.random()*won.length),1);
    return {won,how:tr("Sorteio ao acaso: {n}",{n}),total:null};
  }
  let total,how;
  if(s.mode==="sorteio"){
    if(!Roll.validate(s.formula))return warn("Fórmula inválida. Exemplo: 1d20+5.");
    total=(await new Roll(s.formula).evaluate()).total;how=`${tr("Sorteio")} (${s.formula}): ${total}`;
  }else{
    total=Number(s.total);
    if(String(s.total).trim()===""||!Number.isFinite(total))return warn("Digite o resultado do teste do jogador.");
    how=`${label}: ${total}`;
  }
  return {won:list.filter(p=>total>=dcOf(p)),how,total};
}
/** Campo do resultado: acende na hora o que o número alcança. */
export function livePreview(el,s){
  const field=el.querySelector("[name=total]");
  for(const card of el.querySelectorAll(".ah-part.pick"))card.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();card.click();}});
  if(!field)return;
  const show=()=>{
    s.total=field.value;
    const typed=field.value.trim()!=="",total=Number(field.value),cards=[...el.querySelectorAll("[data-dc]")];
    let count=0;
    for(const card of cards){const hit=typed&&total>=Number(card.dataset.dc);card.classList.toggle("hit",hit);card.classList.toggle("miss",typed&&!hit);if(hit)count++;}
    el.querySelector("[data-count]").textContent=typed?tr("Obtidas: {n} de {total}",{n:count,total:cards.length}):tr("Possíveis: {total}",{total:cards.length});
  };
  field.addEventListener("input",show);show();field.focus();
  field.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();s.total=field.value;el.querySelector("[data-action=roll]").click();}});
}
