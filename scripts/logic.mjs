export const SKILLS={"Aberrações":"arc","Bestas":"sur","Celestiais":"rel","Constructos":"arc","Corruptores":"rel","Dragões":"arc","Elementais":"arc","Fadas":"nat","Gigantes":"sur","Gosmas":"nat","Humanoides":"med","Monstruosidades":"sur","Mortos-vivos":"rel","Plantas":"nat"};
export const SOURCES=[["gh","Grim Hollow"],["dk","Monsters of Drakkenheim"],["fm","Flee, Mortals!"],["wel","Where Evil Lives"],["tob1","Tome of Beasts 1"],["tob2","Tome of Beasts 2"],["tob3","Tome of Beasts 3"]];
export const SKILL_NAMES={arc:"Arcanismo",sur:"Sobrevivência",rel:"Religião",nat:"Natureza",med:"Medicina"};
export const STATES={boa:"Boa",ruim:"Ruim",destruida:"Destruída"};
export const effectiveDC=(dc,state,minus5)=>dc+(state==="destruida"?5:0)-(minus5?5:0);
export const obtained=(parts,total,state,minus5)=>parts.filter(p=>total>=effectiveDC(p.dc,state,minus5));
export const finalQty=(rolled,state)=>state==="boa"?rolled:Math.ceil(rolled/2);
export const d20Formula=(mod,adv)=>`${adv?"2d20kh":"1d20"} + ${Number(mod)||0}`;
export const TYPE_ICONS={"Aberrações":"fa-eye","Bestas":"fa-paw","Celestiais":"fa-dove","Constructos":"fa-gear","Corruptores":"fa-fire","Dragões":"fa-dragon","Elementais":"fa-wind","Fadas":"fa-wand-sparkles","Gigantes":"fa-mountain","Gosmas":"fa-droplet","Humanoides":"fa-user","Monstruosidades":"fa-spider","Mortos-vivos":"fa-skull","Plantas":"fa-leaf"};
const TAG_ICONS={"Carne":"fa-drumstick-bite","Osso":"fa-bone","Couro":"fa-scroll","Escama":"fa-shield-halved","Carapaça":"fa-shield","Pena":"fa-feather","Órgão":"fa-heart-pulse","Veneno":"fa-flask","Essência":"fa-wand-magic-sparkles","Mineral":"fa-gem","Fibra":"fa-grip-lines","Erva":"fa-leaf"};
export const tagIcon=tags=>TAG_ICONS[String(tags).split(", ")[0]]??"fa-box";
export const STATE_ICONS={boa:"fa-circle-check",ruim:"fa-triangle-exclamation",destruida:"fa-skull"};
export const STATE_INFO={
  boa:{say:"A carcaça está em bom estado.",notes:["Quantidade normal de cada parte.","CDs normais."]},
  ruim:{say:"A carcaça está danificada: você vai aproveitar menos material.",notes:["Metade da quantidade de cada parte, arredondada para cima.","CDs normais."]},
  destruida:{say:"A carcaça está destruída: será mais difícil extrair, e vai render menos.",notes:["Metade da quantidade de cada parte, arredondada para cima.","Todas as CDs sobem 5."]}
};
export function po(value){
  let pc=Math.round(value*100);const r=[];
  for(const [name,size] of [["PL",1000],["PO",100],["PP",10],["PC",1]]){const q=Math.floor(pc/size);pc-=q*size;if(q)r.push(q.toLocaleString("pt-BR")+" "+name);}
  return r.join(" ")||"0 PC";
}
export const itemPrice=value=>{const pc=Math.round(value*100);for(const [denomination,size] of [["pp",1000],["gp",100],["sp",10]])if(pc%size===0)return {value:pc/size,denomination};return {value:pc,denomination:"cp"};};
export const fold=s=>String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
