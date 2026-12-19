// Dados de item compartilhados entre os compêndios, a tela de colheita e as macros.
import {po,itemPrice,fold} from "./logic.mjs";
import {artPath,partIcon} from "./art.mjs";
export const MOD="arkhron-harvest";
export const PERISH={meat:1,herb:7,dried:30};
export const ELEMENT={"vermelho":"Ígneo","latao":"Ígneo","dourado":"Ígneo","azul":"Elétrico","bronze":"Elétrico","branco":"Gélido","prateado":"Gélido","verde":"Venenoso","negro":"Ácido","cobre":"Ácido","sombras":"Necrótico","wyvern":"Venenoso"};
const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;");
export const tagsOf=p=>String(p.tags).split(",").map(t=>t.trim()).filter(Boolean);
export const isMeat=p=>tagsOf(p).includes("Carne");
export function crNumber(cr){const [a,b]=String(cr).split("/");return b?Number(a)/Number(b):Number(a)||0;}
export function isDangerous(c){const n=fold(c.name);return c.parts.some(p=>tagsOf(p).includes("Veneno"))||["aboleth","chuul","rastejador de carnica","fungo","miconideo"].some(x=>n.includes(x));}

export function lootSource(c,p,quantity=1){
  const meat=isMeat(p),tags=tagsOf(p);
  const flags={[MOD]:{key:c.id+"|"+p.name,creatureId:c.id,creature:c.name,group:c.group,cr:c.cr,dc:p.dc,formula:p.qty,tags}};
  const description={value:`<p><strong>Criatura:</strong> ${esc(c.name)} (ND ${c.cr})<br><strong>CD:</strong> ${p.dc} · <strong>Quantidade:</strong> ${p.qty}<br><strong>Valor:</strong> ${po(p.price)}<br><strong>Tags:</strong> ${esc(tags.join(", "))}</p>`+(meat?`<p>Carne fresca: dura 1 dia. 1 unidade = 1 porção.${isDangerous(c)?" <strong>Carne perigosa.</strong>":""}</p>`:"")};
  const system={quantity,price:itemPrice(p.price),weight:{value:p.weight,units:"kg"},description,type:{value:meat?"food":"material"}};
  if(meat){flags[MOD].perish=PERISH.meat;flags[MOD].meat=true;flags["arkhron-survival"]={provision:{kind:"food",relief:0,skill:"",bonus:0}};}
  return {name:p.name,type:meat?"consumable":"loot",img:partIcon(p.tags),system,flags};
}

export function herbSource(h,quantity=1){
  const flags={[MOD]:{key:"herb|"+h.name,herb:h.name,rarity:h.rarity,use:h.use,perish:PERISH.herb,tags:["Erva"],...h.flags}};
  if(h.provision)flags["arkhron-survival"]={provision:{...h.provision}};
  return {name:h.name,type:"consumable",img:artPath(h.art),effects:h.effects??[],
    system:{quantity,rarity:h.rarityKey??"",price:itemPrice(h.price),weight:{value:0.1,units:"kg"},type:{value:h.provision?"food":"trinket"},uses:h.uses??{max:"",spent:0,recovery:[]},activities:h.activities??{},
      description:{value:`<p><strong>Terreno:</strong> ${h.terrain} · <strong>CD:</strong> ${h.dc} · <strong>Quantidade:</strong> ${h.qty}</p><p>${esc(h.use)}</p><p>Fresca dura 7 dias (30 se seca com kit de herbalismo).</p>`}},flags};
}
