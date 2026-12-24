export const SKILLS={"Aberrações":"arc","Bestas":"sur","Celestiais":"rel","Constructos":"arc","Corruptores":"rel","Dragões":"arc","Elementais":"arc","Fadas":"nat","Gigantes":"sur","Gosmas":"nat","Humanoides":"med","Monstruosidades":"sur","Mortos-vivos":"rel","Plantas":"nat"};
export const SOURCES=[["gh","Grim Hollow"],["dk","Monsters of Drakkenheim"],["fm","Flee, Mortals!"],["wel","Where Evil Lives"],["tob1","Tome of Beasts 1"],["tob2","Tome of Beasts 2"],["tob3","Tome of Beasts 3"]];
export const SKILL_NAMES={arc:"Arcanismo",sur:"Sobrevivência",rel:"Religião",nat:"Natureza",med:"Medicina"};
export const STATES={boa:"Boa",ruim:"Ruim",destruida:"Destruída"};
// ---------- regras ajustáveis pelo mestre ----------
export const TIERS=[5,10,15,20];
export const DEFAULT_RULES={mode:"padrao",mod:0,custom:[...TIERS],seed:"harvest",herbs:true,herbMod:0,cooking:true,destroyed:5,badQty:.5,qtyMult:1};
export const DC_MODES={
  padrao:{name:"Padrão",icon:"fa-scale-balanced",text:"Os números do módulo, sempre iguais. Fácil de decorar."},
  quebrada:{name:"Quebrada",icon:"fa-puzzle-piece",text:"Números fixos que fogem do múltiplo de 5. O jogador não adivinha a CD."},
  sorteada:{name:"Sorteada",icon:"fa-shuffle",text:"Cada parte ganha um número ímpar perto do original (7, 13, 17, 19, 21…). Fica igual até você sortear de novo."},
  personalizada:{name:"Personalizada",icon:"fa-sliders",text:"Você escreve o número de cada nível de dificuldade."}
};
const BROKEN={5:7,10:13,15:17,20:21,25:27};
const hash=text=>{let h=2166136261;for(const c of String(text)){h^=c.codePointAt(0);h=Math.imul(h,16777619);}h^=h>>>15;h=Math.imul(h,2246822507);h^=h>>>13;return h>>>0;};
/** CD em jogo: aplica o modo e o ajuste escolhidos pelo mestre. `key` mantém o sorteio estável para a mesma parte. */
export function tuneDC(base,rules=DEFAULT_RULES,key=""){
  let dc=base;
  if(rules.mode==="quebrada")dc=BROKEN[base]??(base%2?base:base+1);
  else if(rules.mode==="sorteada"){
    const odd=[];for(let n=base-3;n<=base+3;n++)if(n>1&&n%2&&n%5)odd.push(n);
    dc=odd[hash(`${rules.seed}|${key}|${base}`)%odd.length];
  }else if(rules.mode==="personalizada"){
    const i=TIERS.reduce((best,t,k)=>Math.abs(t-base)<Math.abs(TIERS[best]-base)?k:best,0);
    dc=base+(Number(rules.custom[i])||TIERS[i])-TIERS[i];
  }
  return Math.max(1,dc+(Number(rules.mod)||0));
}
export const partDC=(c,p,rules)=>tuneDC(p.dc,rules,`${c.id}|${p.name}`);
/** Ervas seguem a regra geral (se o mestre deixar) e têm um ajuste só delas. */
export const HERB_TIERS=[[10,"Comum"],[15,"Incomum"],[20,"Rara"],[25,"Muito rara"]];
export const herbTune=(h,rules=DEFAULT_RULES)=>Math.max(1,(rules.herbs?tuneDC(h.dc,rules,"erva|"+h.name):h.dc)+(Number(rules.herbMod)||0));
export const effectiveDC=(dc,state,minus5,destroyed=5)=>Math.max(1,dc+(state==="destruida"?destroyed:0)-(minus5?5:0));
export const finalQty=(rolled,state,{badQty=.5,qtyMult=1}={})=>Math.max(1,Math.ceil(Math.ceil(state==="boa"?rolled:rolled*badQty)*qtyMult));
/** Chance de um teste d20 + bônus alcançar a CD. */
export const chance=(dc,bonus)=>Math.max(0,Math.min(1,(21-(dc-bonus))/20));
export const pct=n=>`${Math.round(n*100)}%`;
export const TYPE_ICONS={"Aberrações":"fa-eye","Bestas":"fa-paw","Celestiais":"fa-dove","Constructos":"fa-gear","Corruptores":"fa-fire","Dragões":"fa-dragon","Elementais":"fa-wind","Fadas":"fa-wand-sparkles","Gigantes":"fa-mountain","Gosmas":"fa-droplet","Humanoides":"fa-user","Monstruosidades":"fa-spider","Mortos-vivos":"fa-skull","Plantas":"fa-leaf"};
const TAG_ICONS={"Carne":"fa-drumstick-bite","Osso":"fa-bone","Couro":"fa-scroll","Escama":"fa-shield-halved","Carapaça":"fa-shield","Pena":"fa-feather","Órgão":"fa-heart-pulse","Veneno":"fa-flask","Essência":"fa-wand-magic-sparkles","Mineral":"fa-gem","Fibra":"fa-grip-lines","Erva":"fa-leaf"};
export const tagIcon=tags=>TAG_ICONS[String(tags).split(", ")[0]]??"fa-box";
export const STATE_ICONS={boa:"fa-circle-check",ruim:"fa-triangle-exclamation",destruida:"fa-skull"};
const SAY={boa:"A carcaça está em bom estado.",ruim:"A carcaça está danificada: você vai aproveitar menos material.",destruida:"A carcaça está destruída: será mais difícil extrair, e vai render menos."};
export function stateInfo(state,rules=DEFAULT_RULES,t=x=>x){
  const qty=rules.badQty===1?t("Quantidade normal de cada parte."):t("{pct} da quantidade de cada parte, arredondada para cima.",{pct:pct(rules.badQty)});
  const notes=state==="boa"?[t("Quantidade normal de cada parte."),t("CDs normais.")]:[qty,state==="destruida"&&rules.destroyed?t("Todas as CDs sobem {n}.",{n:rules.destroyed}):t("CDs normais.")];
  if(rules.qtyMult!==1)notes.push(t("Loot da mesa: ×{n}.",{n:rules.qtyMult}));
  return {say:t(SAY[state]),notes};
}
let coins=["PL","PO","PP","PC"];
export const setCoins=labels=>{coins=labels;};
export function po(value){
  let pc=Math.round(value*100);const r=[];
  for(const [name,size] of [[coins[0],1000],[coins[1],100],[coins[2],10],[coins[3],1]]){const q=Math.floor(pc/size);pc-=q*size;if(q)r.push(q.toLocaleString("pt-BR")+" "+name);}
  return r.join(" ")||"0 "+coins[3];
}
export const itemPrice=value=>{const pc=Math.round(value*100);for(const [denomination,size] of [["pp",1000],["gp",100],["sp",10]])if(pc%size===0)return {value:pc/size,denomination};return {value:pc,denomination:"cp"};};
export const fold=s=>String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
/** Ambientes de coleta e a arte que representa cada um. */
export const TERRAINS={"Ártico":"flor-de-gelo","Caverna":"cogumelo-palido","Costa":"coral-macio","Deserto":"fruto-cacto","Floresta":"amora-silvestre","Montanha":"flor-do-cume","Pântano":"lirio-negro","Planície":"espiga-dourada"};
