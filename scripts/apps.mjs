import {MOD,ELEMENT,crNumber} from "./items.mjs";
import {pickMaterials,payCoins,toCp} from "./craft.mjs";
import {PORTES,OCASIOES,BENCAOS,VIGOR,INCIDENTES,outcome} from "./banquet-data.mjs";
import {po,fold,SOURCES} from "./logic.mjs";
import {artPath} from "./art.mjs";
import {tr} from "./i18n.mjs";
import {cookDC} from "./macros.mjs";
const {ApplicationV2,HandlebarsApplicationMixin}=foundry.applications.api;
const DAY=86400;
const esc=x=>foundry.utils.escapeHTML(String(x));
const flag=(i,k)=>i.getFlag(MOD,k);
const qty=i=>Number(i.system.quantity)||0;
const good=i=>qty(i)>0&&!flag(i,"spoiled")&&!(flag(i,"expiresAt")!==undefined&&flag(i,"expiresAt")<=game.time.worldTime);
const chars=()=>game.actors.filter(a=>a.type==="character").sort((a,b)=>a.name.localeCompare(b.name));
const warn=t=>{ui.notifications.warn(t);};
async function take(item,n){const left=qty(item)-n;return left>0?item.update({"system.quantity":left}):item.delete();}
const sumCp=list=>list.reduce((n,u)=>n+u.cp,0);
let recipesCache;
export const recipes=async()=>recipesCache??=await foundry.utils.fetchJsonWithTimeout(`modules/${MOD}/data/recipes.json`);

// ====================== Oficina ======================
const TABS=["Comum","Incomum","Raro","Muito raro","Lendário","Equipamento","Culinária"];
const isMeatItem=i=>!!(flag(i,"meat")||flag(i,"dried"));
const isFoodHerb=i=>!!flag(i,"herb")&&i.getFlag("arkhron-survival","provision")?.kind==="food";

const itemDoc=r=>game.packs.get(`${MOD}.${r.pack}`)?.getDocument(r.itemId);
/** Foto e texto para o jogador: a descrição sem as linhas de receita, que o painel já mostra. */
export async function preview(r){
  const doc=await itemDoc(r);if(!doc)return null;
  const data=doc.toObject();
  const text=String(data.system?.description?.value??"").replace(/<section class="ah-recipe">.*?<\/section>/gs,"").replace(/<p><strong>(Peça principal|Complemento|Ferramenta|Criação):<\/strong>.*?<\/p>/g,"");
  return {img:data.img,name:data.name,text};
}

/** O que falta e o que seria gasto para uma receita, no inventário do personagem. */
export function plan(actor,r,{coins=false,batches=1}={}){
  const items=actor?[...actor.items].filter(good):[];
  const used=new Map(),spend=(i,n)=>used.set(i,(used.get(i)??0)+n),free=i=>qty(i)-(used.get(i)??0);
  const lines=[];let ok=!!actor,cost=0;
  const need=(label,n,match)=>{
    let left=n;
    for(const i of items.filter(match).sort((a,b)=>(flag(a,"expiresAt")??Infinity)-(flag(b,"expiresAt")??Infinity))){const k=Math.min(left,free(i));if(k>0){spend(i,k);left-=k;}}
    lines.push({label,need:n,have:n-left,ok:!left});if(left)ok=false;
  };
  if(r.ingredients){
    for(const [name,n] of r.ingredients)need(name==="meat"?tr("Carne"):name==="food"?tr("Alimento de coleta"):name,n*batches,name==="meat"?isMeatItem:name==="food"?isFoodHerb:i=>i.name===name);
    cost=Math.round((r.coins??0)*100)*batches;
  }else if(r.main){
    need(`${r.main.name} (${r.main.creature})`,r.main.qty,i=>i.name===r.main.name&&(!flag(i,"creature")||flag(i,"creature")===r.main.creature));
  }
  let materials=null;
  if(r.tags?.length){
    const units=[];
    for(const i of items){
      const tags=(flag(i,"tags")??[]).filter(t=>r.tags.includes(t));if(!tags.length)continue;
      const cp=toCp(i.system.price);if(!cp)continue;
      for(let k=0;k<Math.min(free(i),500);k++)units.push({item:i,tags,cp});
    }
    const target=Math.round(r.value*100),res=pickMaterials(units,r.tags,target);
    for(const u of res.picked)spend(u.item,1);
    const covered=!res.missing.length&&!res.deficit;
    if(!covered){
      if(coins)cost+=res.deficit; // tags que faltam são compradas junto
      else ok=false;
    }
    materials={tags:r.tags.map(t=>tr(t)).join(", "),target:po(r.value),have:po(sumCp(res.picked)/100),excess:res.sum>target?po((res.sum-target)/100):"",deficit:res.deficit?po(res.deficit/100):"",missing:res.missing.map(t=>tr(t)).join(", "),ok:covered,buy:coins&&!covered};
  }
  let currency=null;
  if(cost&&actor){currency=payCoins(actor.system.currency,cost);if(!currency)ok=false;}
  return {ok,lines,materials,used,cost,costText:cost?po(cost/100):"",currency,noCoins:!!cost&&!currency};
}
function proficiency(actor,r){
  if(!actor)return null;
  if(r.tool==="extrator")return [...actor.items].some(i=>i.name==="Ferramentas de Extrator");
  return Number(actor.system.tools?.[r.tool]?.value??0)>0;
}

export class OficinaApp extends HandlebarsApplicationMixin(ApplicationV2){
  s={actorId:"",source:"todas",tab:"Comum",search:"",recipe:null,coins:false,batches:1,total:""};
  static DEFAULT_OPTIONS={id:"arkhron-harvest-oficina",classes:["arkhron-harvest"],window:{title:"Harvesting & Herbs — Oficina",resizable:true},position:{width:760,height:700},
    actions:{actor:OficinaApp.#actor,aba:OficinaApp.#tab,recipe:OficinaApp.#recipe,make:OficinaApp.#make,show:OficinaApp.#show,sheet:OficinaApp.#sheet}};
  static PARTS={main:{template:`modules/${MOD}/templates/oficina.hbs`,scrollable:[".ah-body",".ah-recipes"]}};
  get title(){return `Harvesting & Herbs — ${tr("Oficina")}`;}
  async _prepareContext(){
    const all=await recipes(),s=this.s,actors=chars();
    if(!s.actorId&&actors.length)s.actorId=actors[0].id;
    const actor=game.actors.get(s.actorId);
    const origin=r=>s.source==="todas"||(r.source??"base")===s.source;
    const list=all.filter(r=>r.rarity===s.tab&&origin(r)).sort((a,b)=>a.category.localeCompare(b.category)||a.name.localeCompare(b.name));
    const rows=list.map(r=>({id:r.id,name:r.name,category:tr(r.category)+(r.source?" · "+(SOURCES.find(x=>x[0]===r.source)?.[1]??r.source):""),key:fold(r.name),sel:s.recipe===r.id,ready:plan(actor,r,{coins:s.coins}).ok}));
    const r=list.find(x=>x.id===s.recipe);
    let d=null,item=null;
    for(const row of rows){
      const source=list.find(x=>x.id===row.id);
      const index=await game.packs.get(`${MOD}.${source.pack}`)?.getIndex();
      row.img=index?.get(source.itemId)?.img??artPath("colheita");
    }
    if(r){
      item=await preview(r);
      const p=plan(actor,r,{coins:s.coins,batches:s.batches});
      d={...r,...p,toolName:tr(r.toolName),cd:r.cd&&cookDC(r.cd,r.id),food:!!r.ingredients,output:r.ingredients?s.batches:r.outQty,hasTool:proficiency(actor,r),actorName:actor?.name,total:s.total};
    }
    return {s,d,item,actors:actors.map(a=>({id:a.id,name:a.name,img:a.img,sel:a.id===s.actorId})),tabs:TABS.map(t=>({id:t,label:tr(t),sel:t===s.tab,n:all.filter(r=>r.rarity===t&&origin(r)).length})),sources:[["todas","Todas as fontes"],["base","Manual dos Monstros"],...SOURCES].map(([id,label])=>({id,label:tr(label),sel:id===s.source})),rows,head:artPath("ferramentas-de-extrator")};
  }
  _onRender(context,options){
    super._onRender(context,options);
    const el=this.element,s=this.s;
    const filter=()=>{const q=fold(s.search);for(const b of el.querySelectorAll("[data-key]"))b.hidden=!b.dataset.key.includes(q);};
    el.querySelector("[name=search]")?.addEventListener("input",e=>{s.search=e.target.value;filter();});filter();
    el.querySelector("[name=total]")?.addEventListener("input",e=>{s.total=e.target.value;});
    el.querySelector("[name=source]")?.addEventListener("change",e=>{Object.assign(s,{source:e.target.value,recipe:null});this.render();});
    el.querySelector("[name=coins]")?.addEventListener("change",e=>{s.coins=e.target.checked;this.render();});
    el.querySelector("[name=batches]")?.addEventListener("change",e=>{s.batches=Math.max(1,Math.floor(Number(e.target.value)||1));this.render();});
  }
  static #actor(_e,t){this.s.actorId=t.dataset.id;this.render();}
  static #tab(_e,t){Object.assign(this.s,{tab:t.dataset.aba,recipe:null,search:"",batches:1,total:""});this.render();}
  static #recipe(_e,t){Object.assign(this.s,{recipe:t.dataset.id,batches:1,total:""});this.render();}
  static async #show(){
    const r=(await recipes()).find(x=>x.id===this.s.recipe),item=r&&await preview(r);
    if(!item)return warn(tr("Escolha uma receita."));
    await ChatMessage.create({speaker:{alias:tr("Oficina")},content:`<div class="ah-chatcard"><img src="${item.img}" alt="" width="96" height="96"><h3>${esc(item.name)}</h3>${item.text}</div>`});
  }
  static async #sheet(){
    const r=(await recipes()).find(x=>x.id===this.s.recipe),doc=r&&await itemDoc(r);
    doc?.sheet?.render(true);
  }
  static async #make(){
    if(this.busy)return;this.busy=true;
    try{
      const s=this.s,actor=game.actors.get(s.actorId),r=(await recipes()).find(x=>x.id===s.recipe);
      if(!actor||!r)return warn(tr("Escolha o personagem e a receita."));
      if(r.ingredients&&String(s.total).trim()==="")return warn(tr("Digite o resultado do teste de cozinha."));
      const p=plan(actor,r,{coins:s.coins,batches:r.ingredients?s.batches:1});
      if(!p.ok)return warn(tr("Faltam ingredientes ou moedas."));
      const source=(await game.packs.get(`${MOD}.${r.pack}`).getDocument(r.itemId)).toObject();
      delete source._id;delete source.folder;
      source.system.quantity=r.ingredients?s.batches:r.outQty;
      let result="";
      if(r.ingredients){
        const cd=cookDC(r.cd,r.id),ok=Number(s.total)>=cd;
        source.flags??={};source.flags[MOD]={...source.flags[MOD],perish:1,dish:true};
        if(!ok){source.name+=" (preparo simples)";source.flags["arkhron-survival"]={provision:{kind:"food",relief:0,skill:"",bonus:0}};source.system.description.value="<p>O preparo falhou: alimenta, sem Alívio extra nem bônus.</p>";}
        result=`<p>${esc(s.total)} / ${tr("CD")} ${cd}: <strong>${tr(ok?"sucesso":"falha")}</strong></p>`;
      }
      await actor.createEmbeddedDocuments("Item",[source]);
      for(const [item,n] of p.used)await take(item,n);
      if(p.cost)await actor.update({"system.currency":p.currency});
      await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor}),content:`<h3>${tr("Oficina")}</h3><p>${esc(actor.name)}: <strong>${source.system.quantity} × ${esc(source.name)}</strong></p>${result}${r.days?`<p>${tr("Tempo de trabalho")}: ${r.days} ${tr("dia(s)")} · ${esc(tr(r.toolName))}</p>`:""}${p.costText?`<p>${tr("Moedas")}: ${p.costText}</p>`:""}`});
      s.total="";this.render();
    }catch(error){console.error(MOD,error);ui.notifications.error(tr("Não foi possível concluir."));}
    finally{this.busy=false;}
  }
}

// ====================== Banquetes ======================
const TYPE_SKILL={"Bestas":"sur","Monstruosidades":"ath","Plantas":"nat","Aberrações":"ins","Celestiais":"prc","Dragões":"itm"};
const DR={"Ígneo":"fire","Elétrico":"lightning","Gélido":"cold","Venenoso":"poison","Ácido":"acid","Necrótico":"necrotic"};
export function effectSource(name,img,changes,seconds){
  const data={name,img,flags:{[MOD]:{banquet:true}}};
  if(game.release?.generation>=14)return {...data,system:{changes},duration:{value:seconds,units:"seconds"}};
  const modes={add:CONST.ACTIVE_EFFECT_MODES.ADD,upgrade:CONST.ACTIVE_EFFECT_MODES.UPGRADE};
  return {...data,duration:{seconds},changes:changes.map(({type,...c})=>({...c,mode:modes[type]}))};
}
const lastBanquet=a=>a.getFlag(MOD,"lastBanquet");
const fed=a=>lastBanquet(a)!==undefined&&game.time.worldTime-lastBanquet(a)<7*DAY;
const fresh=()=>({porte:"mesa",occasion:"batalha",guests:null,hunt:false,honorId:"",npcHonor:false,boons:[],payer:"",total:"",override:false,done:null});

export class BanquetApp extends HandlebarsApplicationMixin(ApplicationV2){
  s=fresh();
  static DEFAULT_OPTIONS={id:"arkhron-harvest-banquete",classes:["arkhron-harvest"],window:{title:"Harvesting & Herbs — Banquetes",resizable:true},position:{width:720,height:760},
    actions:{porte:BanquetApp.#porte,occasion:BanquetApp.#occasion,guest:BanquetApp.#guest,boon:BanquetApp.#boon,serve:BanquetApp.#serve,restart:BanquetApp.#restart}};
  static PARTS={main:{template:`modules/${MOD}/templates/banquete.hbs`,scrollable:[".ah-body"]}};
  state(){
    const s=this.s,all=chars(),p=PORTES[s.porte];
    s.guests??=all.filter(a=>!fed(a)).map(a=>a.id);
    const guests=all.filter(a=>s.guests.includes(a.id)&&(s.override||!fed(a)));
    const meats=guests.flatMap(a=>[...a.items].filter(i=>isMeatItem(i)&&good(i)).map(i=>({actor:a,item:i})));
    const honors=p.honor?meats.filter(m=>crNumber(flag(m.item,"cr")??0)>=p.honor):[];
    const honor=honors.find(m=>m.item.id===s.honorId)??null;
    const portions=meats.reduce((n,m)=>n+qty(m.item),0)-(honor?1:0),need=p.meat*guests.length;
    const cost=p.cost*guests.length*(s.hunt?0.5:1);
    const payer=game.actors.get(s.payer);
    const problems=[];
    if(!guests.length)problems.push("Escolha os convidados.");
    if(p.honor&&!s.npcHonor&&!honor)problems.push(`Falta a peça de honra (carne de criatura com ND ${p.honor} ou mais).`);
    if(s.hunt&&portions<need)problems.push(`Caça própria: faltam ${need-portions} porções de carne.`);
    if(payer&&!payCoins(payer.system.currency,Math.round(cost*100)))problems.push(`${payer.name} não tem moedas suficientes.`);
    const levels=guests.map(a=>Number(a.system.details?.level??0)).filter(Boolean);
    const level=levels.length?Math.round(levels.reduce((n,v)=>n+v,0)/levels.length):0;
    return {s,p,all,guests,meats,honors,honor,portions,need,cost,payer,problems,level};
  }
  async _prepareContext(){
    const x=this.state(),{s,p}=x;
    const suggested=Object.entries(PORTES).filter(([,v])=>v.level<=(x.level||1)).at(-1)?.[0];
    const o=s.total===""?null:outcome(s.porte,s.occasion,Number(s.total),cookDC(PORTES[s.porte].dc,s.porte));
    s.boons=s.boons.slice(0,p.boons);
    return {s,p,done:s.done,head:artPath("banquete"),level:x.level,cost:po(x.cost),need:x.need,portions:Math.max(0,x.portions),problems:x.problems,ready:!x.problems.length,
      portes:Object.entries(PORTES).map(([id,v])=>({id,...v,dc:cookDC(v.dc,id),cost:po(v.cost),sel:id===s.porte,suggested:id===suggested,high:v.boons>0})),
      occasions:Object.entries(OCASIOES).map(([id,v])=>({id,...v,sel:id===s.occasion})),
      where:OCASIOES[s.occasion].where,
      guests:x.all.map(a=>({id:a.id,name:a.name,img:a.img,level:a.system.details?.level,fed:fed(a),sel:x.guests.includes(a)})),
      honors:x.honors.map(m=>({id:m.item.id,label:`${m.item.name} (${m.actor.name}, ND ${flag(m.item,"cr")})`,sel:m.item.id===s.honorId})),
      advantage:!!x.honor&&crNumber(flag(x.honor.item,"cr"))>=11,
      boons:p.boons?Object.entries(BENCAOS).map(([id,v])=>({id,...v,sel:s.boons.includes(id)})):[],
      payers:x.all.map(a=>({id:a.id,name:a.name,sel:a.id===s.payer})),
      preview:o&&{relief:o.relief,dice:o.dice?`${o.dice}d${p.die}`:"",incident:o.incident,boons:o.boons,success:o.margin>=0}};
  }
  _onRender(context,options){
    super._onRender(context,options);
    const el=this.element,s=this.s;
    for(const input of el.querySelectorAll("input[name],select[name]"))input.addEventListener("change",e=>{const {name,type,value,checked}=e.target;s[name]=type==="checkbox"?checked:value;this.render();});
  }
  static #porte(_e,t){Object.assign(this.s,{porte:t.dataset.id,honorId:"",boons:[]});this.render();}
  static #occasion(_e,t){this.s.occasion=t.dataset.id;this.render();}
  static #guest(_e,t){const g=new Set(this.s.guests),id=t.dataset.id;g.has(id)?g.delete(id):g.add(id);this.s.guests=[...g];this.render();}
  static #boon(_e,t){
    const b=new Set(this.s.boons),id=t.dataset.id,max=PORTES[this.s.porte].boons;
    if(b.has(id))b.delete(id);else if(b.size<max)b.add(id);else return warn(`Este porte permite ${max} bênção(ões).`);
    this.s.boons=[...b];this.render();
  }
  static #restart(){this.s=fresh();this.render();}
  static async #serve(){
    if(this.busy)return;this.busy=true;
    try{
      const x=this.state(),{s,p,guests,honor}=x;
      if(x.problems.length)return warn(x.problems[0]);
      if(s.total==="")return warn("Digite o resultado do teste do anfitrião.");
      const o=outcome(s.porte,s.occasion,Number(s.total),cookDC(PORTES[s.porte].dc,s.porte));
      if(o.boons&&s.boons.length<o.boons)return warn(`Escolha ${o.boons} bênção(ões).`);
      const incident=o.incident?INCIDENTES[(await new Roll("1d6").evaluate()).total-1]:"";
      // a peça de honra é escolhida antes das porções comuns
      const element=honor&&flag(honor.item,"group")==="Dragões"?Object.entries(ELEMENT).find(([k])=>fold(flag(honor.item,"creature")).includes(k))?.[1]:null;
      const skill=honor?TYPE_SKILL[flag(honor.item,"group")]:null;
      const honorName=honor?flag(honor.item,"creature"):"";
      // soma tudo antes de gastar, para nunca mexer duas vezes na mesma pilha
      const used=new Map();
      if(honor)used.set(honor.item,1);
      if(s.hunt){let left=x.need;for(const m of x.meats){if(!left)break;const prev=used.get(m.item)??0,n=Math.min(left,qty(m.item)-prev);if(n>0){used.set(m.item,prev+n);left-=n;}}}
      for(const [item,n] of used)await take(item,n);
      if(x.payer)await x.payer.update({"system.currency":payCoins(x.payer.system.currency,Math.round(x.cost*100))});
      const stressOn=game.modules.get("arkhron-survival")?.active;
      for(const a of guests){
        if(stressOn)await a.setFlag("arkhron-survival","stress",Math.max(0,Number(a.getFlag("arkhron-survival","stress")??0)-o.relief));
        if(s.occasion==="batalha"&&o.margin>=0&&Number(a.system.attributes?.hp?.temp??0)<p.thp)await a.update({"system.attributes.hp.temp":p.thp});
        const old=[...(a.effects??[])].filter(e=>e.getFlag(MOD,"banquet")).map(e=>e.id);
        if(old.length)await a.deleteEmbeddedDocuments("ActiveEffect",old);
        const effects=[];
        if(o.boons){
          const changes=[];
          for(const b of s.boons){
            if(b==="vigor")changes.push({key:"system.attributes.hp.tempmax",type:"add",value:String(VIGOR[p.boons])});
            if(b==="coragem")changes.push({key:"system.traits.ci.value",type:"add",value:"frightened"});
            if(b==="antidoto")changes.push({key:"system.traits.ci.value",type:"add",value:"poisoned"},{key:"system.traits.dr.value",type:"add",value:"poison"});
          }
          if(element)changes.push({key:"system.traits.dr.value",type:"add",value:DR[element]});
          if(skill)changes.push({key:`system.skills.${skill}.bonuses.check`,type:"add",value:"+2"});
          if(changes.length)effects.push(effectSource(`${p.name}: ${s.boons.map(b=>BENCAOS[b].name).join(", ")}`,artPath("banquete"),changes,DAY));
        }
        if(effects.length)await a.createEmbeddedDocuments("ActiveEffect",effects);
        if(o.dice){
          const id=foundry.utils.randomID();
          await a.createEmbeddedDocuments("Item",[{name:`Dado de Brinde (d${p.die})`,type:"consumable",img:artPath("banquete"),
            system:{quantity:o.dice,type:{value:"trinket"},uses:{max:"1",spent:0,recovery:[],autoDestroy:true},
              description:{value:`<p><strong>${OCASIOES[s.occasion].name}.</strong> ${OCASIOES[s.occasion].where}</p><p>Role depois de ver o d20 e some ao teste. Vale 7 dias.</p>`},
              activities:{[id]:{_id:id,type:"utility",name:"Brindar",activation:{type:"special"},consumption:{targets:[{type:"itemUses",value:"1",target:""}]},roll:{formula:`1d${p.die}`,name:"Brinde",prompt:false,visible:true}}}},
            flags:{[MOD]:{perish:7,toast:true}}}]);
        }
        await a.setFlag(MOD,"lastBanquet",game.time.worldTime);
      }
      const boonText=o.boons?s.boons.map(b=>BENCAOS[b].name):[];
      if(o.boons&&element)boonText.push(`Resistência a ${element}`);
      if(o.boons&&skill)boonText.push("+2 na perícia da peça de honra");
      s.done={porte:p.name,occasion:OCASIOES[s.occasion].name,cost:po(x.cost),relief:o.relief,dice:o.dice?`${o.dice}d${p.die}`:"",incident,honor:honorName,boons:boonText.join(" · "),names:guests.map(a=>a.name).join(", "),total:s.total,dc:cookDC(p.dc,s.porte)};
      const d=s.done;
      await ChatMessage.create({speaker:{alias:"Banquete"},content:`<h3>${d.porte} — ${d.occasion}</h3><p>Anfitrião ${esc(d.total)} contra CD ${d.dc} · Custo: ${d.cost}</p>${d.honor?`<p>Peça de honra: ${esc(d.honor)}</p>`:""}<p>Alívio de estresse: <strong>${d.relief}</strong>${d.dice?` · Brinde: <strong>${d.dice}</strong>`:""}</p>${d.boons?`<p>Bênçãos (24 h): ${d.boons}</p>`:""}${d.incident?`<p><strong>Incidente:</strong> ${d.incident}</p>`:""}<p>Convidados: ${esc(d.names)}</p>`});
      this.render();
    }catch(error){console.error(MOD,error);ui.notifications.error("Não foi possível servir o banquete.");}
    finally{this.busy=false;}
  }
}
const open=(Cls)=>{let app;return(setup)=>{if(!game.user.isGM)return warn(tr("Apenas o mestre pode abrir esta tela."));app??=new Cls();if(setup&&typeof setup==="object")Object.assign(app.s,setup);app.render({force:true});return app;};};
export const openOficina=open(OficinaApp);
export const openBanquet=open(BanquetApp);
