// Dados de item compartilhados entre os compêndios, a tela de colheita e as macros.
import {po,itemPrice,fold,partDC,SOURCES,SKILLS,SKILL_NAMES,DEFAULT_RULES} from "./logic.mjs";
import {artPath,partIcon} from "./art.mjs";
export const MOD="arkhron-harvest";
export const PERISH={meat:1,herb:7,dried:30};
export const ELEMENT={"vermelho":"Ígneo","latao":"Ígneo","dourado":"Ígneo","azul":"Elétrico","bronze":"Elétrico","branco":"Gélido","prateado":"Gélido","verde":"Venenoso","negro":"Ácido","cobre":"Ácido","sombras":"Necrótico","wyvern":"Venenoso"};
const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;");
export const tagsOf=p=>String(p.tags).split(",").map(t=>t.trim()).filter(Boolean);
export const isMeat=p=>tagsOf(p).includes("Carne");
export function crNumber(cr){const [a,b]=String(cr).split("/");return b?Number(a)/Number(b):Number(a)||0;}
export function isDangerous(c){const n=fold(c.name);return c.parts.some(p=>tagsOf(p).includes("Veneno"))||["aboleth","chuul","rastejador de carnica","fungo","miconideo"].some(x=>n.includes(x));}

// ---------- textos das fichas: primeiro para que serve, depois os números ----------
export const bookName=source=>SOURCES.find(s=>s[0]===source)?.[1]??"Manual dos Monstros";
export const card=(lead,rows,extra="")=>(lead?`<p class="ah-lead">${lead}</p>`:"")+`<table class="ah-facts"><tbody>${rows.filter(r=>r&&r[1]).map(([k,v])=>`<tr><td><strong>${k}</strong></td><td>${v}</td></tr>`).join("")}</tbody></table>`+extra;
const TABLE=`Compendium.${MOD}.colheita.RollTable.`;
export const tableLink=c=>`@UUID[${TABLE}${c.id}]{${esc(c.name)}}`;
export function partText(c,p,{used=""}={}){
  const meat=isMeat(p),danger=meat&&isDangerous(c);
  return card(`${meat?"Carne":"Material"} de ${tableLink(c)}.${meat?" Cada unidade é 1 porção e dura 1 dia fresca.":""}${danger?" <strong>Mal preparada, envenena.</strong>":""}`,[
    ["Valor",`${po(p.price)} cada`],["Conta como",esc(tagsOf(p).join(", "))],["Usada em",used],
    ["Colheita",`CD ${p.dc} · ${p.qty} unidade(s)`],["Criatura",`ND ${c.cr} · ${c.group} · ${esc(bookName(c.source))}`]]);
}
export function lootSource(c,p,quantity=1,options={}){
  const meat=isMeat(p),tags=tagsOf(p);
  const flags={[MOD]:{key:c.id+"|"+p.name,creatureId:c.id,creature:c.name,group:c.group,cr:c.cr,dc:p.dc,formula:p.qty,tags}};
  const system={quantity,price:itemPrice(p.price),weight:{value:p.weight,units:"kg"},description:{value:partText(c,p,options)},type:{value:meat?"food":"material"}};
  if(meat){flags[MOD].perish=PERISH.meat;flags[MOD].meat=true;flags["arkhron-survival"]={provision:{kind:"food",relief:0,skill:"",bonus:0}};}
  return {name:p.name,type:meat?"consumable":"loot",img:partIcon(p.tags),system,flags};
}

/** Tabela rolável de uma criatura. As faixas se sobrepõem de propósito: um resultado alto entrega todas as partes que alcança. */
export function harvestTable(c,{rules=DEFAULT_RULES,formula="1d20",links={},name}={}){
  const rows=c.parts.map(p=>({p,dc:partDC(c,p,rules)})).sort((a,b)=>a.dc-b.dc),first=rows[0].dc;
  const results=rows.map(({p,dc})=>{
    const uuid=links[c.id+"|"+p.name];
    return {type:uuid?"document":"text",name:p.name,img:partIcon(p.tags),documentUuid:uuid??null,range:[dc,99],weight:1,drawn:false,
      description:`<p>Quantidade: [[/r ${p.qty}]] · ${po(p.price)} cada</p>`};
  });
  if(first>1)results.unshift({type:"text",name:"Nada aproveitável",img:artPath("carcaca-destruida"),documentUuid:null,range:[0,first-1],weight:1,drawn:false,description:"<p>O resultado não alcançou nenhuma parte.</p>"});
  const skill=SKILL_NAMES[SKILLS[c.group]];
  return {name:name??c.name,img:partIcon(c.parts.at(-1).tags),formula,replacement:true,displayRoll:true,results,
    description:`<p><strong>ND ${c.cr} · ${c.group} · ${esc(bookName(c.source))}</strong></p><p>Role a tabela: o grupo leva <strong>tudo o que o número alcançar</strong>. Para usar o teste do jogador, troque a fórmula pelo resultado dele ou por 1d20 + bônus de ${skill}. Clique na quantidade para rolar.</p>`,flags:{[MOD]:{creatureId:c.id}}};
}

export function herbSource(h,quantity=1){
  const flags={[MOD]:{key:"herb|"+h.name,herb:h.name,rarity:h.rarity,use:h.use,perish:PERISH.herb,tags:["Erva"],...h.flags}};
  if(h.provision)flags["arkhron-survival"]={provision:{...h.provision}};
  return {name:h.name,type:"consumable",img:artPath(h.art),effects:h.effects??[],
    system:{quantity,rarity:h.rarityKey??"",price:itemPrice(h.price),weight:{value:0.1,units:"kg"},type:{value:h.provision?"food":"trinket"},uses:h.uses??{max:"",spent:0,recovery:[]},activities:h.activities??{},
      description:{value:herbText(h)}},flags};
}
export const herbText=h=>card(esc(h.use),[["Onde nasce",h.terrain],["Coleta",`CD ${h.dc} · ${h.qty} unidade(s)`],["Validade","7 dias fresca, 30 dias seca com kit de herbalismo"],["Raridade",`${h.rarity} · ${esc(bookName(h.source))}`]]);
