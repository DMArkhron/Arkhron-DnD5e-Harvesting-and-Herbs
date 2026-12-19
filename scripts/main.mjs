import {artPath,namedIcon,partIcon} from "./art.mjs";
import {lootSource} from "./items.mjs";
import {run} from "./macros.mjs";
import {openOficina,openBanquet} from "./apps.mjs";
import {organize} from "./folders.mjs";
import {SKILLS,SKILL_NAMES,STATES,STATE_INFO,TYPE_ICONS,SOURCES,effectiveDC,obtained,finalQty,po,itemPrice,fold} from "./logic.mjs";
const ID="arkhron-harvest";
const {ApplicationV2,HandlebarsApplicationMixin}=foundry.applications.api;
let data,app;
const load=async()=>data??=await foundry.utils.fetchJsonWithTimeout(`modules/${ID}/data/creatures.json`);
const actors=()=>game.actors.filter(a=>a.type==="character").sort((a,b)=>a.name.localeCompare(b.name));
const fresh=()=>({step:1,group:null,creature:null,search:"",source:"todas",state:"boa",actorId:"",minus5:false,total:"",result:null,delivered:false,mended:false});

class HarvestApp extends HandlebarsApplicationMixin(ApplicationV2){
  s=fresh();
  static DEFAULT_OPTIONS={id:"arkhron-harvest",classes:["arkhron-harvest"],window:{title:"Harvesting & Herbs — Colheita",resizable:true},position:{width:620,height:680},
    actions:{group:HarvestApp.#group,creature:HarvestApp.#creature,back:HarvestApp.#back,goto:HarvestApp.#goto,state:HarvestApp.#state,actor:HarvestApp.#actor,restart:HarvestApp.#restart,roll:HarvestApp.#roll,deliver:HarvestApp.#deliver,tool:HarvestApp.#tool}};
  static PARTS={main:{template:`modules/${ID}/templates/harvest.hbs`,scrollable:[".ah-body"]}};

  get current(){return data.find(c=>c.id===this.s.creature);}
  async _prepareContext(){
    await load();
    const s=this.s,c=this.current;
    const groups=Object.keys(SKILLS).map(name=>({name,icon:TYPE_ICONS[name],count:data.filter(x=>x.group===name).length}));
    const list=s.step===2?data.filter(x=>x.group===s.group).sort((a,b)=>a.name.localeCompare(b.name)):[];
    return {s,c,groups,list:list.map(x=>({...x,key:fold(x.name),book:SOURCES.find(y=>y[0]===x.source)?.[1]??""})),
      steps:["Tipo","Criatura","Colheita","Resultado"].map((label,i)=>({n:i+1,label,on:s.step===i+1,done:i+1<s.step&&s.step<4})),
      heroImg:artPath("colheita"),
      is1:s.step===1,is2:s.step===2,is3:s.step===3,is4:s.step===4,
      skill:c?SKILL_NAMES[SKILLS[c.group]]:"",
      states:Object.entries(STATES).map(([id,label])=>({id,label,img:artPath("carcaca-"+id),sel:s.state===id})),
      sources:[["todas","Todas as fontes"],["base","Criaturas base"],...SOURCES].map(([id,label])=>({id,label,sel:s.source===id})),
      actors:actors().map(a=>({id:a.id,name:a.name,img:a.img,sel:s.actorId===a.id})),
      actorName:game.actors.get(s.actorId)?.name,
      info:STATE_INFO[s.state],half:s.state!=="boa",
      parts:c?c.parts.map(p=>({...p,price:po(p.price),img:partIcon(p.tags),dcNow:effectiveDC(p.dc,s.state,s.minus5)})):[]};
  }

  _onRender(context,options){
    super._onRender(context,options);
    const el=this.element,s=this.s;
    const filter=()=>{const q=fold(s.search);for(const b of el.querySelectorAll("[data-key]"))b.hidden=!b.dataset.key.includes(q)||(s.source!=="todas"&&b.dataset.source!==s.source);};
    el.querySelector("[name=search]")?.addEventListener("input",e=>{s.search=e.target.value;filter();});
    if(s.step===2)filter();
    el.querySelector("[name=total]")?.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();s.total=e.target.value;el.querySelector("[data-action=roll]").click();}});
    const field=el.querySelector("[name=total]");
    if(field){
      const preview=()=>{
        s.total=field.value;
        const typed=field.value.trim()!=="",total=Number(field.value),cards=[...el.querySelectorAll("[data-dc]")];
        let count=0;
        for(const card of cards){const hit=typed&&total>=Number(card.dataset.dc);card.classList.toggle("hit",hit);card.classList.toggle("miss",typed&&!hit);if(hit)count++;}
        el.querySelector("[data-count]").textContent=typed?`${count} de ${cards.length} partes obtidas`:`${cards.length} partes possíveis`;
      };
      field.addEventListener("input",preview);preview();field.focus();
    }
    for(const input of el.querySelectorAll("select[name],input[name]:not([name=search])"))input.addEventListener("change",e=>{
      const {name,type,value,checked}=e.target;
      s[name]=type==="checkbox"?checked:value;
      if(name==="source")return filter();
      if(name==="total"||name==="actorId")return;
      this.render();
    });
  }

  static #tool(_e,t){run(t.dataset.tool);}
  static #group(_e,t){Object.assign(this.s,{group:t.dataset.group,step:2,search:""});this.render();}
  static #creature(_e,t){
    Object.assign(this.s,{creature:t.dataset.id,step:3,result:null,delivered:false,mended:false,total:""});
    this.render();
  }
  static #goto(_e,t){const n=Number(t.dataset.step);if(this.s.step<4&&n<this.s.step){this.s.step=n;this.render();}}
  static #state(_e,t){this.s.state=t.dataset.state;this.render();}
  static #actor(_e,t){if(this.s.delivered)return;this.s.actorId=t.dataset.id;this.render();}
  static #back(){this.s.step=Math.max(1,this.s.step-1);this.render();}
  static #restart(){const {actorId,source}=this.s;this.s={...fresh(),actorId,source};this.render();}

  static async #roll(){
    if(this.busy)return;this.busy=true;
    try{
      const s=this.s,c=this.current;
      const total=Number(s.total);
      if(String(s.total).trim()===""||!Number.isFinite(total))return ui.notifications.warn("Digite o resultado do teste do jogador.");
      const rows=[];
      for(const p of obtained(c.parts,total,s.state,s.minus5)){
        const r=await new Roll(p.qty).evaluate();
        const quantity=finalQty(r.total,s.state);
        rows.push({...p,quantity,value:p.price*quantity,img:partIcon(p.tags)});
      }
      const value=rows.reduce((n,r)=>n+r.value,0);
      s.result={total,rows:rows.map(r=>({...r,unit:po(r.price),sum:po(r.value)})),value:po(value),empty:!rows.length};
      s.delivered=false;s.step=4;
      const esc=foundry.utils.escapeHTML??(x=>x);
      const html=`<h3>Colheita: ${esc(c.name)}</h3><p>${SKILL_NAMES[SKILLS[c.group]]}: <strong>${total}</strong> · Carcaça ${STATES[s.state]}</p>`+(rows.length?`<ul>${rows.map(r=>`<li>${r.quantity} × ${esc(r.name)}</li>`).join("")}</ul><p>Valor total: ${po(value)}</p>`:"<p>Nenhuma parte obtida.</p>");
      const message={content:html,speaker:{alias:"Colheita"},whisper:ChatMessage.getWhisperRecipients("GM").map(u=>u.id)};
      await ChatMessage.create(message);
      this.render();
    }catch(error){console.error(ID,error);ui.notifications.error("Não foi possível concluir a colheita.");}
    finally{this.busy=false;}
  }

  static async #deliver(){
    const s=this.s,c=this.current,actor=game.actors.get(s.actorId);
    if(!actor)return ui.notifications.warn("Escolha o personagem que vai receber as partes.");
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
      ui.notifications.info(`Partes entregues a ${actor.name}.`);
      this.render();
    }catch(error){console.error(ID,error);ui.notifications.error("Não foi possível entregar as partes.");}
    finally{this.busy=false;}
  }
}

function open(){
  if(!game.user.isGM)return ui.notifications.warn("Apenas o mestre pode abrir a colheita.");
  app??=new HarvestApp();app.render({force:true});return app;
}
Hooks.once("init",()=>{
  game.settings.register(ID,"folders",{scope:"world",config:false,type:String,default:""});
  game.keybindings.register(ID,"open",{name:"Abrir colheita",editable:[{key:"KeyH",modifiers:["Shift"]}],restricted:true,onDown:()=>{open();return true;}});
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
Hooks.on("getSceneControlButtons",controls=>{
  if(!game.user.isGM||game.system.id!=="dnd5e"||!controls.tokens?.tools)return;
  const hub=game.modules.get("arkhron-hub");
  // Preserve o atalho de Tokens até o Hub ter suporte à integração.
  if(hub?.active&&foundry.utils.isNewerVersion(hub.version,"0.8.6"))return;
  controls.tokens.tools.arkhronHarvest={name:"arkhronHarvest",title:"Colheita (Harvesting & Herbs)",icon:"fa-solid fa-drumstick-bite",button:true,visible:true,order:Object.keys(controls.tokens.tools).length,onChange:()=>open()};
});
Hooks.once("ready",()=>{game.modules.get(ID).api={open,run,panel:()=>app,oficina:openOficina,banquet:openBanquet,organize,namedIcon,partIcon};
  organize({auto:true}).catch(e=>console.error(ID,e));});
