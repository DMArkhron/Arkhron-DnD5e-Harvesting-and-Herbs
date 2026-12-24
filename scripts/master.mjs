// Painel do mestre: atalhos, dificuldade com prévia, opções de loot e consulta rápida.
import {TIERS,HERB_TIERS,herbTune,DC_MODES,SKILLS,SKILL_NAMES,SOURCES,TYPE_ICONS,tuneDC,partDC,chance,pct,po,fold} from "./logic.mjs";
import {bookName} from "./items.mjs";
import {artPath,partIcon} from "./art.mjs";
import {rules,get,set,resetSettings,reseed,DEFS} from "./settings.mjs";
import {tr,LANGUAGES,language} from "./i18n.mjs";
import {data,run,cookDC} from "./macros.mjs";
import {recipes,preview} from "./apps.mjs";
const MOD="arkhron-harvest";
const {ApplicationV2,HandlebarsApplicationMixin}=foundry.applications.api;
const esc=x=>foundry.utils.escapeHTML(String(x));
const api=()=>game.modules.get(MOD).api;
const TABS=[["inicio","Início","fa-house"],["dificuldade","Dificuldade","fa-gauge-high"],["loot","Loot e mesa","fa-sack-dollar"],["consulta","Consulta rápida","fa-magnifying-glass"]];
const TIER_INFO=[["Muito fácil","Carne e couro comum","carne"],["Fácil","Ossos e penas","osso"],["Média","Órgãos e veneno","orgao"],["Difícil","A parte mais valiosa da criatura","essencia"]];
const PRESETS=[[-3,"Fácil"],[0,"Normal"],[3,"Difícil"],[5,"Brutal"]];
const BONUS=[[0,"sem bônus"],[3,"+3, iniciante"],[5,"+5, treinado"],[8,"+8, experiente"],[11,"+11, mestre"]];
const SHORTCUTS=[
  ["colheita","Colheita","Uma criatura caiu: escolha qual e veja o que o grupo aproveita.","colheita"],
  ["ervas","Coletar ervas","O grupo procura plantas no terreno.","erva"],
  ["cozinhar","Cozinhar","Carne fresca vira refeição.","ensopado"],
  ["oficina","Oficina","Partes colhidas viram itens.","ferramentas-de-extrator"],
  ["banquete","Banquetes","Uma festa que alivia o estresse e dá bônus.","banquete"],
  ["conservar","Conservar","Evite que carne e ervas estraguem.","sal-de-conserva"]
];
const PACKS=[["guia","Guia"],["receitas","Receitas"],["itens","Itens"],["ervas-e-comidas","Ervas e comidas"],["tabelas-rapidas","Tabelas rápidas"],["colheita","Colheita por criatura"],["partes","Partes"],["macros","Macros"]];
const KINDS=[["criatura","Criaturas","fa-paw"],["item","Itens","fa-hammer"],["comida","Comidas","fa-utensils"],["erva","Ervas","fa-leaf"]];
const LIMIT=80;

export class MasterApp extends HandlebarsApplicationMixin(ApplicationV2){
  static current=null;
  s={tab:"inicio",bonus:5,q:"",kind:"criatura",source:"todas",sel:""};
  static DEFAULT_OPTIONS={id:"arkhron-harvest-mestre",classes:["arkhron-harvest"],window:{title:"Harvesting & Herbs — Painel do mestre",icon:"fa-solid fa-dragon",resizable:true},position:{width:820,height:800},
    actions:{aba:MasterApp.#tab,language:MasterApp.#language,tool:MasterApp.#tool,pack:MasterApp.#pack,mode:MasterApp.#mode,preset:MasterApp.#preset,reseed:MasterApp.#reseed,reset:MasterApp.#reset,organize:MasterApp.#organize,kind:MasterApp.#kind,pick:MasterApp.#pick,harvest:MasterApp.#harvest,draw:MasterApp.#draw,table:MasterApp.#table,craft:MasterApp.#craft,sheet:MasterApp.#sheet,show:MasterApp.#show}};
  static PARTS={main:{template:`modules/${MOD}/templates/mestre.hbs`,scrollable:[".ah-body",".ah-recipes"]}};

  get title(){return `Harvesting & Herbs — ${tr("Painel do mestre")}`;}
  async _prepareContext(){
    const s=this.s,R=rules(),mod=R.mod;
    const context={s,tabs:TABS.map(([id,label,icon])=>({id,label:tr(label),icon,sel:s.tab===id})),head:artPath("colheita"),
      inicio:s.tab==="inicio",dificuldade:s.tab==="dificuldade",loot:s.tab==="loot",consulta:s.tab==="consulta"};
    if(context.inicio)Object.assign(context,{shortcuts:SHORTCUTS.map(([id,name,text,art])=>({id,name:tr(name),text:tr(text),img:artPath(art)})),packs:PACKS.map(([id,label])=>({id,label:tr(label)}))});
    if(context.dificuldade){
      const b=Number(s.bonus);
      const level=c=>c>=.66?"good":c>=.33?"mid":"low",bar=c=>({pct:pct(c),width:Math.round(c*100),level:level(c)});
      const herbTiers=HERB_TIERS.map(([dc,name],i)=>{const v=herbTune({dc,name:"exemplo"+i},R);return {name:tr(name),img:artPath(["erva","folha-doce","coral-macio","flor-de-gelo"][i]),dc:v,...bar(chance(v,b))};});
      const tiers=TIERS.map((t,i)=>{const dc=tuneDC(t,R,"exemplo|"+i),c=chance(dc,b);return {name:tr(TIER_INFO[i][0]),text:tr(TIER_INFO[i][1]),img:artPath(TIER_INFO[i][2]),dc,custom:get("dc"+(i+1)),key:"dc"+(i+1),...bar(c)};});
      Object.assign(context,{mod,modText:mod>0?`+${mod}`:String(mod).replace("-","−"),custom:R.mode==="personalizada",random:R.mode==="sorteada",tiers,herbTiers,herbRanges:this.#fields(["herbMod"]),
        modes:Object.entries(DC_MODES).map(([id,m])=>({id,...m,name:tr(m.name),text:tr(m.text),sel:R.mode===id,sample:id==="sorteada"?"9 · 13 · 17 · 19 …":TIERS.map((t,i)=>id==="personalizada"?get("dc"+(i+1)):tuneDC(t,{...R,mode:id,mod:0})).join(" · ")})),
        presets:PRESETS.map(([value,label])=>({value,label:`${tr(label)} (${value>0?"+":""}${String(value).replace("-","−")})`,sel:mod===value})),
        bonuses:BONUS.map(([id,label])=>({id,label:tr(label),sel:id===b})),toggles:this.#fields(["dcHerbs","dcCooking"]),ranges:this.#fields(["dcDestroyed"])});
    }
    if(context.loot)Object.assign(context,{languages:Object.entries(LANGUAGES).map(([id,label])=>({id,label,sel:id===language()})),selects:this.#fields(["qtyMult","badQty"]),texts:this.#fields(["drawFormula"]),toggles:this.#fields(["publicResult","playersSee"])});
    if(context.consulta){
      const {rows,total}=await this.#search();
      Object.assign(context,{kinds:KINDS.map(([id,label,icon])=>({id,label:tr(label),icon,sel:s.kind===id})),rows,more:total>rows.length?total-rows.length:0,none:!rows.length,detail:await this.#detail(),
        sources:[["todas","Todos os livros"],["base","Manual dos Monstros"],...SOURCES].map(([id,label])=>({id,label:tr(label),sel:id===s.source}))});
    }
    return context;
  }
  #fields(keys){return keys.map(key=>{const d=DEFS[key],value=get(key);return {key,label:tr(d.name),hint:d.hint&&tr(d.hint),value,range:d.range,choices:d.choices&&Object.entries(d.choices).sort((a,b)=>Number(a[0])-Number(b[0])).map(([id,label])=>({id,label:tr(label),sel:String(value)===id}))};});}

  async #search(){
    const s=this.s,q=fold(s.q.trim()),book=x=>s.source==="todas"||(x.source??"base")===s.source;
    let all;
    if(s.kind==="criatura")all=(await data("creatures")).filter(book).map(c=>({id:c.id,name:c.name,text:`${tr("ND")} ${c.cr} · ${tr(c.group)}`,book:c.source==="base"?"":bookName(c.source),icon:TYPE_ICONS[c.group],find:fold(c.name+" "+c.parts.map(p=>p.name).join(" "))}));
    else if(s.kind==="erva")all=(await data("herbs")).filter(book).map(h=>({id:h.name,name:h.name,text:`${tr(h.terrain)} · ${tr(h.rarity)}`,book:h.source?bookName(h.source):"",img:artPath(h.art),find:fold(`${h.name} ${h.terrain} ${tr(h.terrain)} ${h.use}`)}));
    else{
      const index={};for(const p of ["itens","ervas-e-comidas"])index[p]=await game.packs.get(`${MOD}.${p}`)?.getIndex();
      all=(await recipes()).filter(r=>book(r)&&(r.rarity==="Culinária")===(s.kind==="comida")).map(r=>({id:r.id,name:r.name,text:s.kind==="comida"?`${tr("CD")} ${cookDC(r.cd,r.id)}`:`${tr(r.rarity)} · ${tr(r.category)}`,book:r.source?bookName(r.source):"",img:index[r.pack]?.get(r.itemId)?.img,find:fold(`${r.name} ${r.rarity} ${r.category} ${r.effect??""} ${r.main?.creature??""}`)}));
    }
    const hits=(q?all.filter(x=>x.find.includes(q)):all).sort((a,b)=>(q?fold(b.name).includes(q)-fold(a.name).includes(q):0)||a.name.localeCompare(b.name));
    return {rows:hits.slice(0,LIMIT).map(({find,...x})=>({...x,sel:x.id===s.sel})),total:hits.length};
  }
  async #detail(){
    const s=this.s;if(!s.sel)return null;
    if(s.kind==="criatura"){
      const c=(await data("creatures")).find(x=>x.id===s.sel);if(!c)return null;
      const R=rules(),all=await recipes();
      return {creature:true,id:c.id,name:c.name,chips:[`${tr("ND")} ${c.cr}`,tr(c.group),...(c.size?[tr(c.size)]:[]),tr("Teste: {skill}",{skill:tr(SKILL_NAMES[SKILLS[c.group]])}),tr(bookName(c.source))],
        parts:c.parts.map(p=>({name:p.name,img:partIcon(p.tags),dc:partDC(c,p,R),qty:p.qty,price:po(p.price),used:all.filter(r=>r.main?.name===p.name&&r.main.creature===c.name).map(r=>r.name).join(", ")}))};
    }
    if(s.kind==="erva"){
      const h=(await data("herbs")).find(x=>x.name===s.sel);if(!h)return null;
      const R=rules();
      return {name:h.name,img:artPath(h.art),html:`<p class="ah-lead">${esc(h.use)}</p>`,chips:[tr(h.terrain),`${tr("CD")} ${herbTune(h,R)}`,tr(h.rarity),h.qty,`${po(h.price)} ${tr("cada")}`,tr(bookName(h.source))]};
    }
    const r=(await recipes()).find(x=>x.id===s.sel),item=r&&await preview(r);if(!item)return null;
    const mats=`${r.tags.map(t=>tr(t)).join(" + ")}: ${po(r.value)}`,work=`${tr(r.toolName)}, ${r.days} ${tr("dia(s)")}`;
    const need=r.main?[`${r.main.qty}× ${r.main.name} (${r.main.creature})`,mats,work]
      :r.ingredients?r.ingredients.map(([n,k])=>`${k}× ${n==="meat"?tr("Carne"):n==="food"?tr("Alimento de coleta"):n}`):[mats,work];
    return {craft:true,id:r.id,name:r.name,img:item.img,html:item.text,chips:[tr(r.rarity),r.category!==r.rarity?tr(r.category):null,tr(bookName(r.source))].filter(Boolean),need};
  }

  _onRender(context,options){
    super._onRender(context,options);
    const el=this.element,s=this.s;
    for(const f of el.querySelectorAll("[data-setting]"))f.addEventListener("change",async e=>{
      const t=e.target,def=DEFS[t.name];
      let value=def.type===Boolean?t.checked:def.type===Number?Number(t.value):t.value.trim();
      if(def.type===Number){if(!Number.isFinite(value)||t.value==="")return this.render();if(def.range)value=Math.min(def.range.max,Math.max(def.range.min,value));else if(!def.choices)value=Math.min(40,Math.max(1,Math.round(value)));}
      if(t.name==="drawFormula"&&!Roll.validate(value)){ui.notifications.warn(tr("Fórmula inválida. Exemplo: 1d20+5."));return this.render();}
      await set(t.name,value);
    });
    el.querySelector("[type=range]")?.addEventListener("input",e=>{const n=Number(e.target.value);el.querySelector("[data-mod]").textContent=n>0?`+${n}`:String(n).replace("-","−");});
    el.querySelector("[name=bonus]")?.addEventListener("change",e=>{s.bonus=Number(e.target.value);this.render();});
    el.querySelector("[name=source]")?.addEventListener("change",e=>{Object.assign(s,{source:e.target.value,sel:""});this.render();});
    const q=el.querySelector("[name=q]");
    if(q){
      if(this.typing){q.focus();q.setSelectionRange(q.value.length,q.value.length);this.typing=false;}
      q.addEventListener("input",()=>{s.q=q.value;clearTimeout(this.timer);this.timer=setTimeout(()=>{this.typing=true;this.render();},180);});
    }
  }
  static #tab(_e,t){this.s.tab=t.dataset.aba;this.render();}
  static async #language(_e,t){await game.settings.set(MOD,"language",t.dataset.id);foundry.applications.settings?.SettingsConfig?.reloadConfirm?.({world:false});}
  static #tool(_e,t){return run(t.dataset.tool);}
  static #pack(_e,t){game.packs.get(`${MOD}.${t.dataset.pack}`)?.render(true);}
  static #mode(_e,t){return set("dcMode",t.dataset.mode);}
  static #preset(_e,t){return set("dcMod",Number(t.dataset.value));}
  static #reseed(){return reseed();}
  static async #reset(){
    const ok=await foundry.applications.api.DialogV2.confirm({window:{title:tr("Restaurar padrão")},content:`<p>${tr("Todas as opções deste painel voltam ao valor original. Continuar?")}</p>`,rejectClose:false});
    if(ok)await resetSettings();
  }
  static async #organize(){await api().organize();ui.notifications.info(tr("Compêndios organizados."));}
  static #kind(_e,t){Object.assign(this.s,{kind:t.dataset.kind,sel:""});this.render();}
  static #pick(_e,t){this.s.sel=t.dataset.id;this.render();}
  static #harvest(){api().open(this.s.sel);}
  static async #draw(){(await game.packs.get(`${MOD}.colheita`)?.getDocument(this.s.sel))?.sheet.render(true);}
  static #table(){return api().createTable(this.s.sel);}
  static async #recipe(){return (await recipes()).find(x=>x.id===this.s.sel);}
  static async #craft(){const r=await MasterApp.#recipe.call(this);if(r)api().oficina({tab:r.rarity,source:"todas",recipe:r.id,search:"",batches:1,total:""});}
  static async #sheet(){const r=await MasterApp.#recipe.call(this);(await game.packs.get(`${MOD}.${r?.pack}`)?.getDocument(r.itemId))?.sheet.render(true);}
  static async #show(){
    const d=await this.#detail();if(!d)return;
    await ChatMessage.create({speaker:{alias:"Harvesting & Herbs"},content:`<div class="ah-chatcard"><img src="${d.img}" alt="" width="96" height="96"><h3>${esc(d.name)}</h3>${d.html}</div>`});
  }
}
export function openMaster(tab){
  if(!game.user.isGM)return void ui.notifications.warn(tr("Apenas o mestre pode abrir esta tela."));
  MasterApp.current??=new MasterApp();
  if(typeof tab==="string")MasterApp.current.s.tab=tab;
  MasterApp.current.render({force:true});
  return MasterApp.current;
}
/** O menu das configurações cria uma janela nova a cada clique; aqui ele só abre o painel único. */
export class MasterMenu extends ApplicationV2{
  static DEFAULT_OPTIONS={id:"arkhron-harvest-menu"};
  async render(){openMaster("dificuldade");return this;}
}
