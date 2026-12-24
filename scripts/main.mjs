import {artPath,namedIcon,partIcon} from "./art.mjs";
import {lootSource,harvestTable} from "./items.mjs";
import {rules,get,registerSettings,reseed} from "./settings.mjs";
import {tr,registerHelpers} from "./i18n.mjs";
import {ErvasApp,openErvas} from "./herbs.mjs";
import {addTool,watchMenu} from "./menu.mjs";
import {freshDraw,keepDraw,drawContext,characters,togglePick,decide,livePreview} from "./draws.mjs";
import {MasterApp,openMaster,MasterMenu} from "./master.mjs";
import {run} from "./macros.mjs";
import {openOficina,openBanquet} from "./apps.mjs";
import {organize,redirects} from "./folders.mjs";
import {SKILLS,SKILL_NAMES,STATES,stateInfo,TYPE_ICONS,SOURCES,partDC,effectiveDC,finalQty,po,pct,fold} from "./logic.mjs";
const ID="arkhron-harvest";
const {ApplicationV2,HandlebarsApplicationMixin}=foundry.applications.api;
let data,app;
const load=async()=>data??=await foundry.utils.fetchJsonWithTimeout(`modules/${ID}/data/creatures.json`);
const fresh=()=>({...freshDraw(),step:1,group:null,creature:null,search:"",source:"todas",state:"boa",minus5:false,mended:false});
const book=c=>c.source==="base"?"":SOURCES.find(y=>y[0]===c.source)?.[1]??"";

class HarvestApp extends HandlebarsApplicationMixin(ApplicationV2){
  s=fresh();
  static DEFAULT_OPTIONS={id:"arkhron-harvest",classes:["arkhron-harvest"],window:{title:"Harvesting & Herbs — Colheita",resizable:true},position:{width:640,height:720},
    actions:{group:HarvestApp.#group,creature:HarvestApp.#creature,back:HarvestApp.#back,goto:HarvestApp.#goto,state:HarvestApp.#state,actor:HarvestApp.#actor,restart:HarvestApp.#restart,roll:HarvestApp.#roll,deliver:HarvestApp.#deliver,tool:HarvestApp.#tool,master:HarvestApp.#master,mode:HarvestApp.#mode,pick:HarvestApp.#pick,reseed:HarvestApp.#reseed,table:HarvestApp.#table}};
  static PARTS={main:{template:`modules/${ID}/templates/harvest.hbs`,scrollable:[".ah-body"]}};

  get title(){return `Harvesting & Herbs — ${tr("Colheita")}`;}
  get current(){return data.find(c=>c.id===this.s.creature);}
  /** CD final de uma parte: regra da mesa, estado da carcaça e cutelo. */
  dcOf(p){const r=rules();return effectiveDC(partDC(this.current,p,r),this.s.state,this.s.minus5,r.destroyed);}
  async _prepareContext(){
    await load();
    const s=this.s,c=this.current,R=rules();
    s.formula||=get("drawFormula");
    const groups=Object.keys(SKILLS).map(name=>({name,label:tr(name),icon:TYPE_ICONS[name],count:data.filter(x=>x.group===name).length}));
    const list=s.step===2?data.filter(x=>x.group===s.group).sort((a,b)=>a.name.localeCompare(b.name)):[];
    return {s,c,...drawContext(s),groups,groupLabel:tr(c?.group??s.group??""),list:list.map(x=>({...x,size:tr(x.size??""),key:fold(x.name),book:book(x)})),
      steps:["Tipo","Criatura","Colheita","Resultado"].map((label,i)=>({n:i+1,label:tr(label),on:s.step===i+1,done:i+1<s.step&&s.step<4})),
      heroImg:artPath("colheita"),
      is1:s.step===1,is2:s.step===2,is3:s.step===3,is4:s.step===4,
      skill:c?tr(SKILL_NAMES[SKILLS[c.group]]):"",
      states:Object.entries(STATES).map(([id,label])=>({id,label:tr(label),img:artPath("carcaca-"+id),sel:s.state===id})),
      sources:[["todas","Todas as fontes"],["base","Manual dos Monstros"],...SOURCES].map(([id,label])=>({id,label:tr(label),sel:s.source===id})),
      actors:characters(s.actorId),
      actorName:game.actors.get(s.actorId)?.name,
      info:stateInfo(s.state,R,tr),half:s.state!=="boa"&&R.badQty!==1?tr("{pct} de",{pct:pct(R.badQty)})+" ":"",random:R.mode==="sorteada",
      parts:c?c.parts.map((p,i)=>({...p,i,price:po(p.price),img:partIcon(p.tags),dcNow:this.dcOf(p),picked:s.mode==="mao"&&s.picked.includes(i)})):[]};
  }

  _onRender(context,options){
    super._onRender(context,options);
    const el=this.element,s=this.s;
    const filter=()=>{const q=fold(s.search);for(const b of el.querySelectorAll("[data-key]"))b.hidden=!b.dataset.key.includes(q)||(s.source!=="todas"&&b.dataset.source!==s.source);};
    el.querySelector("[name=search]")?.addEventListener("input",e=>{s.search=e.target.value;filter();});
    if(s.step===2)filter();
    const any=el.querySelector("[name=any]");
    if(any){
      const box=el.querySelector("[data-any]"),grid=el.querySelector(".ah-grid"),esc=foundry.utils.escapeHTML??(x=>x);
      const find=()=>{
        const q=fold(any.value.trim());s.any=any.value;grid.hidden=q.length>1;box.hidden=q.length<2;if(q.length<2)return;
        const hits=data.filter(x=>fold(x.name).includes(q)).sort((a,b)=>fold(a.name).indexOf(q)-fold(b.name).indexOf(q)||a.name.localeCompare(b.name));
        box.innerHTML=hits.slice(0,40).map(x=>`<button type="button" class="ah-card" data-action="creature" data-id="${x.id}"><strong>${esc(x.name)}</strong><small>${tr("ND")} ${x.cr} · ${tr(x.group)}${book(x)?" · "+book(x):""}</small></button>`).join("")||`<p class="ah-empty">${tr("Nenhuma criatura com esse nome.")}</p>`;
      };
      any.addEventListener("input",find);find();
    }
    livePreview(el,s);
    for(const input of el.querySelectorAll("select[name],input[name]:not([name=search]):not([name=any])"))input.addEventListener("change",e=>{
      const {name,type,value,checked}=e.target;
      s[name]=type==="checkbox"?checked:value;
      if(name==="source")return filter();
      if(["total","actorId","formula","count"].includes(name))return;
      this.render();
    });
  }

  static #tool(_e,t){run(t.dataset.tool);}
  static #group(_e,t){Object.assign(this.s,{group:t.dataset.group,step:2,search:""});this.render();}
  static #creature(_e,t){
    this.choose(t.dataset.id);
  }
  choose(id){
    const c=data.find(x=>x.id===id);if(!c)return;
    Object.assign(this.s,{creature:id,group:c.group,step:3,result:null,delivered:false,mended:false,total:"",picked:[]});
    this.render({force:true});
  }
  static #master(){openMaster("dificuldade");}
  static #mode(_e,t){this.s.mode=t.dataset.mode;this.render();}
  static #pick(_e,t){if(this.s.mode!=="mao")return;togglePick(this.s,Number(t.dataset.i));this.render();}
  static #reseed(){return reseed();}
  static #table(){return createTable(this.current.id);}
  static #goto(_e,t){const n=Number(t.dataset.step);if(this.s.step<4&&n<this.s.step){this.s.step=n;this.render();}}
  static #state(_e,t){this.s.state=t.dataset.state;this.render();}
  static #actor(_e,t){if(this.s.delivered)return;this.s.actorId=t.dataset.id;this.render();}
  static #back(){this.s.step=Math.max(1,this.s.step-1);this.render();}
  static #restart(){this.s={...fresh(),...keepDraw(this.s),source:this.s.source};this.render();}

  static async #roll(){
    if(this.busy)return;this.busy=true;
    try{
      const s=this.s,c=this.current,R=rules();
      const d=await decide(s,c.parts,p=>this.dcOf(p),tr(SKILL_NAMES[SKILLS[c.group]]));if(!d)return;
      const {won,how,total}=d;
      const rows=[];
      for(const p of won){
        const r=await new Roll(p.qty).evaluate();
        const quantity=finalQty(r.total,s.state,R);
        rows.push({...p,quantity,value:p.price*quantity,img:partIcon(p.tags)});
      }
      const value=rows.reduce((n,r)=>n+r.value,0);
      s.result={total,how,rows:rows.map(r=>({...r,unit:po(r.price),sum:po(r.value)})),value:po(value),empty:!rows.length};
      s.delivered=false;s.step=4;
      const esc=foundry.utils.escapeHTML??(x=>x);
      const html=`<h3>${tr("Colheita")}: ${esc(c.name)}</h3><p><strong>${esc(how)}</strong> · ${tr("Carcaça")}: ${tr(STATES[s.state])}</p>`+(rows.length?`<ul>${rows.map(r=>`<li>${r.quantity} × ${esc(r.name)}</li>`).join("")}</ul><p>${tr("Valor total")}: ${po(value)}</p>`:`<p>${tr("Nenhuma parte obtida.")}</p>`);
      const message={content:html,speaker:{alias:tr("Colheita")},whisper:get("publicResult")?[]:ChatMessage.getWhisperRecipients("GM").map(u=>u.id)};
      await ChatMessage.create(message);
      this.render();
    }catch(error){console.error(ID,error);ui.notifications.error(tr("Não foi possível concluir."));}
    finally{this.busy=false;}
  }

  static async #deliver(){
    const s=this.s,c=this.current,actor=game.actors.get(s.actorId);
    if(!actor)return ui.notifications.warn(tr("Escolha a ficha que vai receber."));
    if(this.busy||s.delivered)return;this.busy=true;
    try{
      const create=[],update=[];
      for(const r of s.result.rows){
        const source=lootSource(c,r,r.quantity);
        // carne fresca não se mistura: cada colheita tem a própria validade
        const old=source.flags[ID].perish?null:actor.items.find(i=>i.getFlag(ID,"key")===source.flags[ID].key);
        if(old)update.push({
          _id:old.id,"system.quantity":Number(old.system.quantity)+r.quantity,
          ...(old.img==="icons/svg/item-bag.svg"?{img:source.img}:{})
        });
        else create.push(source);
      }
      if(update.length)await actor.updateEmbeddedDocuments("Item",update);
      if(create.length)await actor.createEmbeddedDocuments("Item",create);
      s.delivered=true;
      ui.notifications.info(tr("Entregue a {name}.",{name:actor.name}));
      this.render();
    }catch(error){console.error(ID,error);ui.notifications.error(tr("Não foi possível entregar."));}
    finally{this.busy=false;}
  }
}

function open(creatureId){
  if(!game.user.isGM)return ui.notifications.warn(tr("Apenas o mestre pode abrir esta tela."));
  app??=new HarvestApp();
  if(typeof creatureId==="string")load().then(()=>app.choose(creatureId));else app.render({force:true});
  return app;
}
/** Cria no mundo uma tabela rolável da criatura com as CDs em uso agora. */
async function createTable(creatureId){
  if(!game.user.isGM)return;
  const c=(await load()).find(x=>x.id===creatureId);if(!c)return;
  const index=await game.packs.get(`${ID}.partes`).getIndex({fields:[`flags.${ID}.key`]}),links={};
  for(const e of index){const key=e.flags?.[ID]?.key;if(key?.startsWith(c.id+"|"))links[key]=e.uuid;}
  const table=await RollTable.create(harvestTable(c,{rules:rules(),formula:get("drawFormula"),links,name:`${tr("Colheita")}: ${c.name}`}));
  table?.sheet.render(true);
  return table;
}
const refresh=()=>{for(const a of [app,MasterApp.current,ErvasApp.current])if(a?.rendered)a.render();};
Hooks.once("init",()=>{
  redirects();
  registerSettings({onChange:refresh,menu:MasterMenu});
  registerHelpers();
  // registrado aqui para rodar depois do Hub, que monta o próprio grupo
  Hooks.on("getSceneControlButtons",addTool);
  game.keybindings.register(ID,"master",{name:tr("Abrir painel do mestre"),editable:[],restricted:true,onDown:()=>{openMaster();return true;}});
  game.settings.register(ID,"folders",{scope:"world",config:false,type:String,default:""});
  game.keybindings.register(ID,"open",{name:tr("Colheita"),editable:[{key:"KeyH",modifiers:["Shift"]}],restricted:true,onDown:()=>{open();return true;}});
  game.keybindings.register(ID,"herbs",{name:tr("Coletar ervas"),editable:[],restricted:true,onDown:()=>{openErvas();return true;}});
});
Hooks.on("preCreateItem",(item,source)=>{
  const icon=namedIcon(item.name);
  if(icon&&(!source.img||source.img==="icons/svg/item-bag.svg"||source.img==="icons/svg/book.svg")){
    item.updateSource({img:icon});
  }
});
// validade: começa a contar quando o item entra na ficha
Hooks.on("preCreateItem",item=>{
  const days=item.getFlag(ID,"perish");
  if(item.parent?.documentName==="Actor"&&days&&item.getFlag(ID,"expiresAt")===undefined)item.updateSource({[`flags.${ID}.expiresAt`]:game.time.worldTime+days*86400});
});
// macro vinculada: roda para quem usou o item
Hooks.on("dnd5e.postUseActivity",activity=>{
  const item=activity?.item,id=item?.getFlag(ID,"macro");
  if(id)run(id,{item,actor:item.actor,activity});
});
Hooks.once("ready",()=>{game.modules.get(ID).api={open,run,ervas:openErvas,master:openMaster,createTable,panel:()=>app,oficina:openOficina,banquet:openBanquet,organize,namedIcon,partIcon};
  watchMenu();
  organize({auto:true}).catch(e=>console.error(ID,e));});
