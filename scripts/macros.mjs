import {MOD,PERISH,ELEMENT,lootSource,herbSource,isDangerous,crNumber,tagsOf} from "./items.mjs";
import {finalQty,itemPrice,fold,po,SOURCES} from "./logic.mjs";
import {artPath} from "./art.mjs";
const DAY=86400;
const fetchJson=f=>foundry.utils.fetchJsonWithTimeout(`modules/${MOD}/data/${f}.json`);
const cache={};
export const data=async f=>cache[f]??=await fetchJson(f);
const esc=x=>foundry.utils.escapeHTML(String(x));
const flag=(i,k)=>i.getFlag(MOD,k);
const now=()=>game.time.worldTime;
const whisper=content=>ChatMessage.create({content,speaker:{alias:"Harvesting & Herbs"},whisper:ChatMessage.getWhisperRecipients("GM").map(u=>u.id).concat(game.user.id)});
const say=(actor,content)=>ChatMessage.create({content,speaker:ChatMessage.getSpeaker({actor})});
const warn=t=>{ui.notifications.warn(t);};

async function ask(title,content,ok="Confirmar"){
  return foundry.applications.api.DialogV2.prompt({window:{title},content,rejectClose:false,modal:true,
    ok:{label:ok,callback:(_e,button)=>{const out={};for(const el of button.form.elements){if(!el.name)continue;out[el.name]=el.type==="checkbox"?el.checked:el.value;}return out;}}});
}
const field=(label,inner)=>`<div class="form-group"><label>${label}</label><div class="form-fields">${inner}</div></div>`;
const select=(name,opts)=>`<select name="${name}">${opts.map(([v,l])=>`<option value="${esc(v)}">${esc(l)}</option>`).join("")}</select>`;
const number=(name,value="",extra="")=>`<input type="number" name="${name}" value="${value}" ${extra}>`;

function myActor(actor){
  return actor??canvas?.tokens?.controlled[0]?.actor??game.user.character??null;
}
async function needActor(actor){
  const a=myActor(actor);if(a)return a;
  const list=game.actors.filter(x=>x.type==="character"&&x.isOwner);
  if(!list.length)return void warn("Selecione o token de um personagem.");
  const r=await ask("Qual personagem?",field("Personagem",select("id",list.map(x=>[x.id,x.name]))));
  return r?game.actors.get(r.id):null;
}
const qtyOf=i=>Number(i.system.quantity)||0;
async function take(item,n){const left=qtyOf(item)-n;return left>0?item.update({"system.quantity":left}):item.delete();}
const perishables=a=>a.items.filter(i=>flag(i,"perish")&&!flag(i,"toast")&&!flag(i,"spoiled")&&qtyOf(i)>0);
const expiry=i=>flag(i,"expiresAt")??now()+flag(i,"perish")*DAY;
const left=i=>{const d=(expiry(i)-now())/DAY;return d<=0?"vencido":d<1?`${Math.ceil(d*24)} h`:`${Math.ceil(d)} dia(s)`;};
const weightOf=i=>(Number(i.system.weight?.value)||0)*qtyOf(i);

// ---------- ervas ----------
async function ervas({actor,extra=false}={}){
  const a=await needActor(actor);if(!a)return;
  const herbs=await data("herbs");
  const terrains=[...new Set(herbs.map(h=>h.terrain))];
  const r=await ask(extra?"Brotar Tardio — coleta extra":"Coletar ervas",
    `<p>O jogador rola <strong>Natureza</strong> ou <strong>Sobrevivência</strong> pela ficha. Digite o resultado.</p>`+
    field("Terreno",select("terrain",terrains.map(t=>[t,t])))+field("Suplemento",select("source",[["","Somente ervas base"],...SOURCES]))+field("Resultado",number("total","","required"))+
    field("Festa da Colheita (rola 2 vezes)",`<input type="checkbox" name="twice">`),"Coletar");
  if(!r||r.total==="")return;
  const rows=[];
  for(const h of herbs.filter(h=>h.terrain===r.terrain&&(!h.source||h.source===r.source)&&Number(r.total)>=h.dc)){
    let q=(await new Roll(h.qty).evaluate()).total;
    if(r.twice)q=Math.max(q,(await new Roll(h.qty).evaluate()).total);
    rows.push([h,q]);
  }
  if(rows.length)await a.createEmbeddedDocuments("Item",rows.map(([h,q])=>herbSource(h,q)));
  await say(a,`<h3>Coleta — ${esc(r.terrain)}</h3><p>Teste ${esc(r.total)}</p>`+(rows.length?`<ul>${rows.map(([h,q])=>`<li>${q} × ${esc(h.name)} <em>(${h.rarity})</em></li>`).join("")}</ul>`:"<p>Nada encontrado.</p>"));
}

// ---------- cozinha ----------
const DISH=[[4,10,1,0,"ensopado","Ensopado de"],[10,13,1,2,"espetinhos-orc","Prato exótico de"],[16,16,2,2,"espetinhos-orc","Prato exótico de"],[Infinity,19,3,2,"banquete","Banquete de"]];
const TYPE_SKILL={"Bestas":"sur","Monstruosidades":"ath","Plantas":"nat","Aberrações":"ins","Celestiais":"prc","Dragões":"itm"};
const TEMPERS={"Pimenta de Areia":"+1 de Alívio","Folha-doce":"+1 de Alívio","Alho das Alturas":"Vantagem no teste (rolada pelo jogador)","Sal de Fungo":"o prato conserva por 7 dias","Hortelã-do-lodo":"anula o risco de carne venenosa","Cebolinha Brava":"uma porção a mais a cada quatro","Baga de Inverno":"o prato também aquece"};
const LEGEND={"Roca":"Voo de 18 m por 1 hora","Verme Púrpura":"Escavação de 9 m por 1 hora e Sentido Sísmico de 18 m","Tartaruga-dragão":"Recupera 10d4+20 PV e respira na água por 8 horas","Kraken":"Respira na água, Natação de 18 m e Imunidade a dano Elétrico por 1 hora","Tarrasca":"Resistência a todo dano por 1 minuto"};
function powerText(creature,group,cr){
  if(cr<5)return "";
  if(LEGEND[creature])return LEGEND[creature];
  const tier=cr<=10?0:cr<=16?1:2;
  const el=Object.entries(ELEMENT).find(([k])=>fold(creature).includes(k))?.[1]??"do dragão";
  const t={"Dragões":[`Resistência a dano ${el} por 1 hora`,`Resistência a dano ${el} por 1 hora e um sopro (8d6, cone 9 m, Des CD 15)`,`Imunidade a dano ${el} por 1 hora e um sopro (14d6, cone 9 m, Des CD 19)`],
    "Monstruosidades":["Força 21 por 1 hora","Força 25 por 1 hora",""],"Bestas":["15 PV temporários e +3 m de Deslocamento por 1 hora","30 PV temporários e Velocidade por 1 minuto",""],
    "Aberrações":["Telepatia de 18 m por 1 hora","",""],"Plantas":["Recupera 8d4+8 PV","",""]};
  return t[group]?.[tier]??"";
}
async function cozinhar({actor}={}){
  const a=await needActor(actor);if(!a)return;
  const meats=perishables(a).filter(i=>flag(i,"meat"));
  if(!meats.length)return warn(`${a.name} não tem carne fresca.`);
  const tempers=a.items.filter(i=>TEMPERS[flag(i,"herb")]&&qtyOf(i)>0);
  const r=await ask("Cozinhar",
    field("Carne",select("meat",meats.map(i=>[i.id,`${i.name} ×${qtyOf(i)} (${left(i)})`])))+
    field("Porções",number("portions",Math.min(4,...meats.map(qtyOf)),`min="1"`))+
    field("Tempero",select("temper",[["","Nenhum"],...tempers.map(i=>[i.id,`${i.name}: ${TEMPERS[flag(i,"herb")]}`])]))+
    `<p>CD: ND 0–4 = 10 · 5–10 = 13 · 11–16 = 16 · 17+ = 19. O jogador rola <strong>Sobrevivência</strong> (ou utensílios de cozinheiro).</p>`+
    field("Resultado",number("total","","required")),"Cozinhar");
  if(!r||r.total==="")return;
  const meat=a.items.get(r.meat),temper=a.items.get(r.temper),herb=temper?flag(temper,"herb"):"";
  const n=Math.min(qtyOf(meat),Math.max(1,Math.floor(Number(r.portions)||1)));
  const cr=crNumber(flag(meat,"cr")),group=flag(meat,"group"),creature=flag(meat,"creature");
  const [,dc,baseRelief,bonus,art,prefix]=DISH.find(d=>cr<=d[0]);
  const ok=Number(r.total)>=dc;
  const creatureData=(await data("creatures")).find(c=>c.id===flag(meat,"creatureId"));
  const risky=herb!=="Hortelã-do-lodo"&&!!creatureData&&isDangerous(creatureData);
  const relief=!ok?0:Math.min(4,baseRelief+(herb==="Pimenta de Areia"||herb==="Folha-doce"?1:0));
  const skill=ok&&bonus?TYPE_SKILL[group]??"":"";
  const portions=n+(herb==="Cebolinha Brava"?Math.floor(n/4):0);
  const power=ok?powerText(creature,group,cr):"";
  const days=herb==="Sal de Fungo"?7:PERISH.meat;
  const notes=[ok?`Alívio ${relief}${skill?` · +${bonus} em ${skill} (8 h)`:""}`:"Preparo falhou: alimenta, sem Alívio extra nem bônus."];
  if(power)notes.push(`Carne de poder (guarda até o próximo descanso longo; Ação Bônus): ${power}.`);
  if(herb==="Baga de Inverno"&&ok)notes.push("Aquece: ignora frio natural até o próximo descanso.");
  if(!ok&&risky)notes.push("Carne perigosa: quem comer fica Envenenado por 1 hora e não recebe Alívio.");
  await a.createEmbeddedDocuments("Item",[{name:`${prefix} ${creature}`,type:"consumable",img:artPath(art),
    system:{quantity:portions,type:{value:"food"},weight:{value:0.5,units:"kg"},description:{value:notes.map(t=>`<p>${esc(t)}</p>`).join("")}},
    flags:{[MOD]:{perish:days,dish:true},"arkhron-survival":{provision:{kind:"food",relief,skill,bonus:skill?bonus:0}}}}]);
  await take(meat,n);
  if(temper)await take(temper,1);
  await say(a,`<h3>Cozinha</h3><p>Teste ${esc(r.total)} contra CD ${dc}: <strong>${ok?"sucesso":"falha"}</strong>. ${portions} porção(ões).</p>${notes.map(t=>`<p>${esc(t)}</p>`).join("")}`);
}

// ---------- conservação ----------
async function conservar({actor}={}){
  const a=await needActor(actor);if(!a)return;
  const items=perishables(a).filter(i=>!flag(i,"dish"));
  const salt=a.items.find(i=>i.name==="Sal de Conserva"&&qtyOf(i)>0);
  if(!items.length)return warn("Não há carne nem erva fresca para conservar.");
  const methods=[["teste","Secar a carne (Sobrevivência CD 10)"],...(salt?[["sal","Sal de Conserva (sem teste, até 10 porções)"]]:[]),["mares","Erva-das-marés (sem teste)"],["kit","Secar erva com kit de herbalismo"],["frasco","Frasco Selado (1 porção fresca por 3 dias)"]];
  const r=await ask("Conservar",field("Item",select("id",items.map(i=>[i.id,`${i.name} ×${qtyOf(i)} (${left(i)})`])))+field("Método",select("method",methods))+field("Resultado do teste (só para secar)",number("total")),"Conservar");
  if(!r)return;
  const item=a.items.get(r.id),meat=flag(item,"meat"),herb=flag(item,"herb");
  const clone=()=>{const o=item.toObject();delete o._id;return o;};
  if(r.method==="kit"){
    if(!herb)return warn("O kit de herbalismo só seca ervas.");
    if(!a.items.some(i=>i.type==="tool"&&(i.name==="Kit de Herbalismo"||i.system.type?.baseItem==="herb")))return warn(`${a.name} não tem Kit de Herbalismo.`);
    await item.update({[`flags.${MOD}.perish`]:PERISH.dried,[`flags.${MOD}.expiresAt`]:now()+PERISH.dried*DAY});
  }else{
    if(!meat)return warn("Esse método só serve para carne.");
    if(r.method==="frasco"){
      const jar=a.items.find(i=>i.name==="Frasco Selado"&&qtyOf(i)>0);
      if(!jar)return warn(`${a.name} não tem Frasco Selado.`);
      const o=clone();o.name=`${item.name} (no frasco)`;o.system.quantity=1;o.flags[MOD].expiresAt=now()+3*DAY;o.flags[MOD].perish=3;
      await a.createEmbeddedDocuments("Item",[o]);await take(item,1);await take(jar,1);
    }else{
      if(r.method==="teste"&&Number(r.total)<10)return say(a,`<p>Conservar ${esc(item.name)}: falha (${esc(r.total||0)} contra CD 10).</p>`);
      let extra=null;
      if(r.method==="mares"){extra=a.items.find(i=>flag(i,"herb")==="Erva-das-marés"&&qtyOf(i)>0);if(!extra)return warn(`${a.name} não tem Erva-das-marés.`);}
      if(r.method==="sal"){extra=salt;if(!extra)return warn("Sem Sal de Conserva.");}
      const n=r.method==="sal"?Math.min(10,qtyOf(item)):qtyOf(item);
      const o=clone();o.name=`Carne seca de ${flag(item,"creature")??item.name}`;o.img=artPath("carne-seca");o.system.quantity=n;
      Object.assign(o.flags[MOD],{meat:false,dried:true,perish:PERISH.dried,expiresAt:now()+PERISH.dried*DAY,key:"dried|"+flag(item,"creatureId")});
      await a.createEmbeddedDocuments("Item",[o]);await take(item,n);if(extra)await take(extra,1);
    }
  }
  await say(a,`<p>${esc(a.name)} conservou provisões.</p>`);
}
async function validade({actor}={}){
  const a=await needActor(actor);if(!a)return;
  const items=a.items.filter(i=>flag(i,"perish")&&!flag(i,"spoiled")&&qtyOf(i)>0);
  if(!items.length)return warn("Nenhum item com validade.");
  const old=items.filter(i=>expiry(i)<=now());
  const r=await ask(`Validade — ${a.name}`,`<table><tbody>${items.map(i=>`<tr><td>${esc(i.name)} ×${qtyOf(i)}</td><td>${left(i)}</td></tr>`).join("")}</tbody></table>`+
    (old.length?field("Marcar vencidos como estragados",`<input type="checkbox" name="spoil" checked>`):""),"Fechar");
  if(!r?.spoil)return;
  for(const i of old)await i.update({name:`${i.name} (estragado)`,[`flags.${MOD}.spoiled`]:true,"flags.arkhron-survival.-=provision":null});
}
async function extend(a,title,maxKg,days,mark){
  const items=perishables(a).filter(i=>expiry(i)>now()&&!(mark&&flag(i,mark)));
  if(!items.length)return warn("Nada fresco que possa receber a magia.");
  const r=await ask(title,`<p>Limite de <strong>${maxKg} kg</strong>. Ganham ${days} dia(s); pilhas maiores são divididas.</p>`+items.map(i=>field(`${esc(i.name)} ×${qtyOf(i)} (${weightOf(i).toFixed(1)} kg, ${left(i)})`,`<input type="checkbox" name="${i.id}">`)).join(""),"Conjurar");
  if(!r)return;
  // pilha maior que o limite é dividida: só as unidades que cabem recebem a magia
  let room=maxKg;const done=[];
  for(const i of items.filter(i=>r[i.id])){
    const unit=Number(i.system.weight?.value)||0,qty=qtyOf(i),n=unit?Math.min(qty,Math.floor((room+1e-9)/unit)):qty;
    if(!n)continue;
    room-=unit*n;
    const changes={expiresAt:expiry(i)+days*DAY,...(mark?{[mark]:true}:{})};
    if(n===qty)await i.update(Object.fromEntries(Object.entries(changes).map(([k,v])=>[`flags.${MOD}.${k}`,v])));
    else{
      const copy=i.toObject();delete copy._id;copy.system.quantity=n;Object.assign(copy.flags[MOD],changes);
      await a.createEmbeddedDocuments("Item",[copy]);await take(i,n);
    }
    done.push(`${n} × ${esc(i.name)}`);
  }
  if(!done.length)return warn(`Nada coube em ${maxKg} kg.`);
  await say(a,`<p><strong>${title}:</strong> ${done.join(", ")}.</p>`);
}
async function geada({actor}={}){const a=await needActor(actor);if(a)return extend(a,"Geada Conservante",5,1,"frosted");}
async function selo({actor}={}){
  const a=await needActor(actor);if(!a)return;
  const r=await ask("Selo de Conservação",field("Círculo",select("lvl",[2,3,4,5,6,7,8,9].map(n=>[n,`${n}º (${(n-1)*20} kg)`]))),"Avançar");
  if(r)return extend(a,"Selo de Conservação",(Number(r.lvl)-1)*20,10);
}

// ---------- carcaça ----------
async function olho(){
  const creatures=await data("creatures");
  const target=[...(game.user.targets??[])][0]??canvas?.tokens?.controlled[0];
  const name=target?.actor?.name??target?.name;
  let c=creatures.find(x=>fold(x.name)===fold(name??""));
  if(!c){
    const r=await ask("Olho do Esfolador",field("Criatura",`<input type="text" name="n" list="hh-criaturas" required><datalist id="hh-criaturas">${creatures.map(x=>`<option value="${esc(x.name)}">`).join("")}</datalist>`),"Revelar");
    c=r&&creatures.find(x=>fold(x.name)===fold(r.n));
    if(!c)return r?warn("Criatura não encontrada."):undefined;
  }
  await whisper(`<h3>Olho do Esfolador: ${esc(c.name)}</h3><table><thead><tr><th>CD</th><th>Parte</th><th>Qtd.</th></tr></thead><tbody>${c.parts.map(p=>`<tr><td>${p.dc}</td><td>${esc(p.name)}</td><td>${p.qty}</td></tr>`).join("")}</tbody></table>${isDangerous(c)?"<p><strong>Carne perigosa.</strong></p>":""}`);
}
function panel(){return game.modules.get(MOD).api.panel();}
async function askGM(actor,text){await whisper(`<p><strong>${esc(actor?.name??game.user.name)}</strong> usou ${text}</p>`);}
async function recompor({actor}={}){
  if(!game.user.isGM)return askGM(actor,"<em>Recompor Carcaça</em>. Mestre: use a macro Recompor Carcaça na tela de colheita.");
  const app=panel();
  if(!app?.rendered||app.s.step!==3)return warn("Abra a colheita no passo 3 (carcaça) e use a macro de novo.");
  if(app.s.mended)return warn("Esta carcaça já foi recomposta.");
  const next={destruida:"ruim",ruim:"boa"}[app.s.state];
  if(!next)return warn("A carcaça já está em bom estado.");
  Object.assign(app.s,{state:next,mended:true});app.render();
}
async function cutelo({actor}={}){
  if(!game.user.isGM)return askGM(actor,"o <em>Cutelo do Mestre Extrator</em>. Mestre: marque a opção na tela de colheita.");
  const app=panel();
  if(!app?.rendered||app.s.step!==3)return warn("Abra a colheita no passo 3 e use a macro de novo.");
  app.s.minus5=true;app.render();
}
async function faca({actor}={}){
  if(!game.user.isGM)return askGM(actor,"a <em>Faca do Esfolador</em>. Mestre: use a macro Faca do Esfolador no resultado da colheita.");
  const app=panel(),result=app?.s.result;
  if(!app?.rendered||app.s.step!==4||!result?.rows.length)return warn("Gere o loot primeiro e use a macro na tela de resultado.");
  if(app.s.delivered)return warn("Use a faca antes de entregar as partes.");
  const r=await ask("Faca do Esfolador",field("Rolar de novo",select("i",result.rows.map((x,i)=>[i,`${x.name} ×${x.quantity}`]))),"Rolar");
  if(!r)return;
  const row=result.rows[Number(r.i)],q=finalQty((await new Roll(row.qty).evaluate()).total,app.s.state);
  if(q>row.quantity){row.quantity=q;row.sum=po(row.price*q);result.value=po(result.rows.reduce((n,x)=>n+x.price*x.quantity,0));app.render();}
  ui.notifications.info(`${row.name}: rolou ${q}, fica ${row.quantity}.`);
}

// ---------- remédios ----------
async function estresse({actor}={}){
  const a=await needActor(actor);if(!a)return;
  if(!game.modules.get("arkhron-survival")?.active)return say(a,`<p>${esc(a.name)} reduz 1 de estresse.</p>`);
  const before=Number(a.getFlag("arkhron-survival","stress")??0);
  await a.setFlag("arkhron-survival","stress",Math.max(0,before-1));
  await say(a,`<p>${esc(a.name)}: estresse ${before} → ${Math.max(0,before-1)}.</p>`);
}
async function envenenado({actor}={}){const a=await needActor(actor);if(a)await a.toggleStatusEffect("poisoned",{active:false});}
async function exaustao({actor}={}){
  const a=await needActor(actor);if(!a)return;
  const n=Number(a.system.attributes?.exhaustion??0);
  if(n>0)await a.update({"system.attributes.exhaustion":n-1});
}

// ---------- telas ----------
async function banquete(){return game.modules.get(MOD).api.banquet();}
// copia o handout para o mundo (uma vez) e abre para todos
async function handout(){
  if(!game.user.isGM)return warn("Só o mestre entrega o handout.");
  let entry=game.journal.find(j=>j.getFlag(MOD,"handout"));
  if(!entry){
    const pack=game.packs.get(`${MOD}.regras`),source=(await pack.getDocuments())[0].toObject();
    delete source._id;delete source.folder;
    source.ownership={default:2};source.flags={...source.flags,[MOD]:{handout:true}};
    entry=await JournalEntry.create(source);
  }
  await entry.show(true);
  ui.notifications.info("Handout entregue: está nos diários e foi aberto para os jogadores.");
}
async function oficina(){return game.modules.get(MOD).api.oficina();}

async function brotar({actor}={}){return ervas({actor,extra:true});}
async function colheita(){return game.modules.get(MOD).api.open();}

export const MACROS={colheita,handout,oficina,ervas,cozinhar,conservar,validade,banquete,geada,olho,selo,recompor,brotar,faca,cutelo,estresse,envenenado,exaustao};
export async function run(id,context={}){
  const fn=MACROS[id];
  if(!fn)return warn(`Macro desconhecida: ${id}`);
  try{return await fn(context);}catch(error){console.error(MOD,error);ui.notifications.error("A macro falhou. Veja o console (F12).");}
}
