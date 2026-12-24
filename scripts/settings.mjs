// Configurações do mestre: aparecem na aba do módulo em "Configurar opções" e no Painel do mestre.
import {DC_MODES,DEFAULT_RULES,TIERS} from "./logic.mjs";
import {registerLanguage,tr} from "./i18n.mjs";
const MOD="arkhron-harvest";
const PLAYER_PACKS=["itens","receitas","ervas-e-comidas"];
export const DEFS={
  dcMode:{name:"Dificuldade: como definir as CDs",hint:"Padrão usa 5, 10, 15 e 20. Quebrada usa 7, 13, 17 e 21. Sorteada dá um número ímpar para cada parte. Personalizada usa os números escritos no Painel do mestre.",type:String,default:"padrao",choices:Object.fromEntries(Object.entries(DC_MODES).map(([k,v])=>[k,v.name])),show:true},
  dcMod:{name:"Dificuldade: somar em todas as CDs",hint:"Positivo deixa mais difícil, negativo deixa mais fácil.",type:Number,default:0,range:{min:-10,max:10,step:1},show:true},
  dc1:{name:"CD personalizada: muito fácil",type:Number,default:TIERS[0]},
  dc2:{name:"CD personalizada: fácil",type:Number,default:TIERS[1]},
  dc3:{name:"CD personalizada: média",type:Number,default:TIERS[2]},
  dc4:{name:"CD personalizada: difícil",type:Number,default:TIERS[3]},
  dcSeed:{name:"Semente do sorteio de CDs",type:String,default:"harvest"},
  dcHerbs:{name:"Usar a dificuldade também nas ervas",type:Boolean,default:true,show:true},
  herbMod:{name:"Ervas: somar nas CDs",hint:"Ajuste só das ervas, além da soma geral.",type:Number,default:0,range:{min:-10,max:10,step:1},show:true},
  dcCooking:{name:"Usar a dificuldade também na cozinha e nos banquetes",type:Boolean,default:true,show:true},
  dcDestroyed:{name:"Carcaça destruída: quanto a CD sobe",type:Number,default:5,range:{min:0,max:10,step:1},show:true},
  badQty:{name:"Carcaça ruim ou destruída: quanto do material sobra",type:Number,default:.5,choices:{.25:"25%",.5:"50% (padrão)",.75:"75%",1:"100%"},show:true},
  qtyMult:{name:"Quantidade de loot",hint:"Multiplica a quantidade de cada parte colhida.",type:Number,default:1,choices:{.5:"Metade",1:"Normal",1.5:"Uma vez e meia",2:"Dobro"},show:true},
  drawFormula:{name:"Dado do sorteio",hint:"Fórmula usada quando o mestre sorteia a colheita em vez de pedir o teste. Exemplos: 1d20, 1d20+5, 2d20kh.",type:String,default:"1d20",show:true},
  publicResult:{name:"Mostrar o resultado da colheita para todos no chat",hint:"Desligado, só o mestre vê.",type:Boolean,default:false,show:true},
  playersSee:{name:"Jogadores podem abrir receitas, itens e ervas",hint:"Libera a leitura desses três compêndios para os jogadores.",type:Boolean,default:false,show:true}
};
export const get=key=>game.settings.get(MOD,key);
export const set=(key,value)=>game.settings.set(MOD,key,value);
/** Regras em uso, no formato que logic.mjs entende. */
export function rules(){
  return {...DEFAULT_RULES,mode:get("dcMode"),mod:Number(get("dcMod"))||0,custom:[1,2,3,4].map(n=>get("dc"+n)),seed:get("dcSeed"),
    herbs:get("dcHerbs"),herbMod:Number(get("herbMod"))||0,cooking:get("dcCooking"),destroyed:Number(get("dcDestroyed")),badQty:Number(get("badQty")),qtyMult:Number(get("qtyMult"))};
}
async function sharePacks(open){
  if(game.users.activeGM!==game.user)return;
  for(const name of PLAYER_PACKS)await game.packs.get(`${MOD}.${name}`)?.configure({ownership:{PLAYER:open?"OBSERVER":"NONE",ASSISTANT:"OWNER"}});
}
export function registerSettings({onChange,menu}){
  registerLanguage();
  game.settings.registerMenu(MOD,"master",{name:tr("Painel do mestre"),label:tr("Abrir painel do mestre"),hint:tr("Dificuldade com prévia das chances, opções de loot, atalhos e consulta rápida."),icon:"fa-solid fa-dragon",type:menu,restricted:true});
  for(const [key,{show=false,...def}] of Object.entries(DEFS))game.settings.register(MOD,key,{...def,name:tr(def.name),...(def.hint?{hint:tr(def.hint)}:{}),...(def.choices?{choices:Object.fromEntries(Object.entries(def.choices).map(([k,v])=>[k,tr(v)]))}:{}),scope:"world",config:show,
    onChange:value=>{if(key==="playersSee")sharePacks(value).catch(e=>console.error(MOD,e));onChange(key);}});
}
export async function resetSettings(){for(const [key,def] of Object.entries(DEFS))if(get(key)!==def.default)await set(key,def.default);}
export const reseed=()=>set("dcSeed",foundry.utils.randomID());
