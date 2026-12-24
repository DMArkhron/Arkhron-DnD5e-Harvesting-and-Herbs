// Idiomas da interface. A chave é o texto em português; o conteúdo dos compêndios continua em português.
import {ROWS} from "./i18n-data.mjs";
import {setCoins} from "./logic.mjs";
const MOD="arkhron-harvest";
export const LANGUAGES=Object.freeze({"pt-BR":"Português (Brasil)",en:"English",es:"Español",ru:"Русский",de:"Deutsch",fr:"Français",it:"Italiano"});
const COINS={"pt-BR":["PL","PO","PP","PC"],en:["PP","GP","SP","CP"],es:["PPT","PO","PP","PC"],ru:["пм","зм","см","мм"],de:["PM","GM","SM","KM"],fr:["PP","PO","PA","PC"],it:["MP","MO","MA","MR"]};
const order=Object.keys(LANGUAGES),dict=new Map(ROWS.map(r=>[r[0],r]));
let current="pt-BR";
export const language=()=>current;
export function translate(key,lang,values){
  let text=dict.get(key)?.[Math.max(0,order.indexOf(lang))]??key;
  if(values)for(const [k,v] of Object.entries(values))text=text.replaceAll(`{${k}}`,v);
  return text;
}
export const tr=(key,values)=>translate(key,current,values);
export function setLanguage(lang){current=Object.hasOwn(LANGUAGES,lang)?lang:"pt-BR";setCoins(COINS[current]);}
export function registerLanguage(){
  game.settings.register(MOD,"language",{name:"Harvesting & Herbs: Idioma / Language / Язык",hint:"Português • English • Español • Русский • Deutsch • Français • Italiano",scope:"client",config:true,type:String,choices:LANGUAGES,default:"pt-BR",requiresReload:true});
  setLanguage(game.settings.get(MOD,"language"));
}
export const registerHelpers=()=>Handlebars.registerHelper("ahT",key=>tr(key));
