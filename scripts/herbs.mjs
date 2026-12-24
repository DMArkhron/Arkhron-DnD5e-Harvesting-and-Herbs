// Coleta de ervas: ambiente → teste do jogador → loot → ficha que recebe.
import {SOURCES,herbTune,po,TERRAINS} from "./logic.mjs";
import {herbSource,MOD} from "./items.mjs";
import {rules,get} from "./settings.mjs";
import {artPath} from "./art.mjs";
import {tr} from "./i18n.mjs";
import {data} from "./macros.mjs";
import {openMaster} from "./master.mjs";
import {freshDraw,keepDraw,drawContext,characters,togglePick,decide,livePreview} from "./draws.mjs";
const {ApplicationV2,HandlebarsApplicationMixin}=foundry.applications.api;
const esc=x=>foundry.utils.escapeHTML(String(x));
const fresh=()=>({...freshDraw(),step:1,terrain:null,source:"",twice:false,extra:false});

export class ErvasApp extends HandlebarsApplicationMixin(ApplicationV2){
  static current=null;
  s=fresh();
  static DEFAULT_OPTIONS={id:"arkhron-harvest-ervas",classes:["arkhron-harvest"],window:{title:"Harvesting & Herbs",icon:"fa-solid fa-leaf",resizable:true},position:{width:640,height:720},
    actions:{terrain:ErvasApp.#terrain,goto:ErvasApp.#goto,back:ErvasApp.#back,mode:ErvasApp.#mode,pick:ErvasApp.#pick,roll:ErvasApp.#roll,actor:ErvasApp.#actor,deliver:ErvasApp.#deliver,restart:ErvasApp.#restart,master:ErvasApp.#master}};
  static PARTS={main:{template:`modules/${MOD}/templates/ervas.hbs`,scrollable:[".ah-body"]}};
  get title(){return `Harvesting & Herbs — ${tr("Coletar ervas")}`;}
  async list(){
    const s=this.s;
    return (await data("herbs")).filter(h=>h.terrain===s.terrain&&(!h.source||s.source==="todas"||h.source===s.source)).sort((a,b)=>a.dc-b.dc||a.name.localeCompare(b.name));
  }
  async _prepareContext(){
    const s=this.s,R=rules();
    // CD de erva vai a 25: um d20 puro nunca acharia as muito raras
    if(!s.formula){const f=get("drawFormula");s.formula=f==="1d20"?"1d20+5":f;}
    const all=await data("herbs"),list=s.step===2?await this.list():[];
    return {s,...drawContext(s),is1:s.step===1,is2:s.step===2,is3:s.step===3,head:artPath(s.terrain?TERRAINS[s.terrain]:"kit-de-herbalismo"),
      title:s.terrain&&s.step>1?tr(s.terrain):tr("Coletar ervas"),
      steps:["Ambiente","Coleta","Resultado"].map((label,i)=>({n:i+1,label:tr(label),on:s.step===i+1,done:i+1<s.step&&s.step<3})),
      terrains:Object.entries(TERRAINS).map(([id,art])=>({id,label:tr(id),img:artPath(art),count:all.filter(h=>h.terrain===id).length})),
      sources:[["",tr("Somente ervas base")],["todas",tr("Todos os livros")],...SOURCES.map(([id,label])=>[id,tr("Base e {book}",{book:label})])].map(([id,label])=>({id,label,sel:id===s.source})),
      parts:list.map((h,i)=>({i,name:h.name,img:artPath(h.art),use:h.use,qty:h.qty,price:po(h.price),dcNow:herbTune(h,R),picked:s.mode==="mao"&&s.picked.includes(i)})),
      actors:characters(s.actorId),actorName:game.actors.get(s.actorId)?.name};
  }
  _onRender(context,options){
    super._onRender(context,options);
    const el=this.element,s=this.s;
    livePreview(el,s);
    for(const input of el.querySelectorAll("select[name],input[name]"))input.addEventListener("change",e=>{
      const {name,type,value,checked}=e.target;s[name]=type==="checkbox"?checked:value;
      if(name==="source")s.picked=[];
      if(["source","drawKind"].includes(name))this.render();
    });
  }
  static #terrain(_e,t){Object.assign(this.s,{terrain:t.dataset.id,step:2,picked:[],total:""});this.render();}
  static #goto(_e,t){const n=Number(t.dataset.step);if(this.s.step<3&&n<this.s.step){this.s.step=n;this.render();}}
  static #back(){this.s.step=1;this.render();}
  static #mode(_e,t){this.s.mode=t.dataset.mode;this.render();}
  static #pick(_e,t){if(this.s.mode!=="mao")return;togglePick(this.s,Number(t.dataset.i));this.render();}
  static #actor(_e,t){if(this.s.delivered)return;this.s.actorId=t.dataset.id;this.render();}
  static #restart(){this.s={...fresh(),...keepDraw(this.s),source:this.s.source};this.render();}
  static #master(){openMaster("dificuldade");}
  static async #roll(){
    if(this.busy)return;this.busy=true;
    try{
      const s=this.s,R=rules(),d=await decide(s,await this.list(),h=>herbTune(h,R),`${tr("Natureza")} / ${tr("Sobrevivência")}`);
      if(!d)return;
      const rows=[];
      for(const h of d.won){
        let q=(await new Roll(h.qty).evaluate()).total;
        if(s.twice)q=Math.max(q,(await new Roll(h.qty).evaluate()).total);
        rows.push({herb:h.name,name:h.name,use:h.use,img:artPath(h.art),quantity:q,unit:po(h.price),sum:po(h.price*q),value:h.price*q});
      }
      s.result={how:d.how,total:d.total,rows,empty:!rows.length,value:po(rows.reduce((n,r)=>n+r.value,0))};
      s.delivered=false;s.step=3;
      await ChatMessage.create({speaker:{alias:tr("Coletar ervas")},whisper:get("publicResult")?[]:ChatMessage.getWhisperRecipients("GM").map(u=>u.id),
        content:`<h3>${tr("Coletar ervas")}: ${tr(s.terrain)}</h3><p><strong>${esc(d.how)}</strong></p>`+(rows.length?`<ul>${rows.map(r=>`<li>${r.quantity} × ${esc(r.name)}</li>`).join("")}</ul>`:`<p>${tr("Nada encontrado.")}</p>`)});
      this.render();
    }catch(error){console.error(MOD,error);ui.notifications.error(tr("Não foi possível concluir."));}
    finally{this.busy=false;}
  }
  static async #deliver(){
    const s=this.s,actor=game.actors.get(s.actorId);
    if(!actor)return ui.notifications.warn(tr("Escolha a ficha que vai receber."));
    if(this.busy||s.delivered)return;this.busy=true;
    try{
      const herbs=await data("herbs");
      await actor.createEmbeddedDocuments("Item",s.result.rows.map(r=>herbSource(herbs.find(h=>h.name===r.herb),r.quantity)));
      s.delivered=true;ui.notifications.info(tr("Entregue a {name}.",{name:actor.name}));this.render();
    }catch(error){console.error(MOD,error);ui.notifications.error(tr("Não foi possível entregar."));}
    finally{this.busy=false;}
  }
}
export function openErvas({actorId,extra=false}={}){
  if(!game.user.isGM)return void ui.notifications.warn(tr("Apenas o mestre pode abrir esta tela."));
  const app=ErvasApp.current??=new ErvasApp();
  if(app.s.step===3&&app.s.delivered)app.s={...fresh(),...keepDraw(app.s),source:app.s.source};
  if(actorId)app.s.actorId=actorId;
  app.s.extra=extra;
  app.render({force:true});
  return app;
}
