// Monta os 8 compêndios a partir dos dados do módulo e dos 25 compêndios da 0.8.2.
// Uso: node tools/build.mjs <pasta com os .json extraídos da 0.8.2> <pasta de saída dos packs>   (precisa de classic-level)
import fs from "node:fs";import path from "node:path";import crypto from "node:crypto";
import {ClassicLevel} from "classic-level";
import {po,SOURCES,SKILLS,SKILL_NAMES,HERB_TIERS} from "../scripts/logic.mjs";
import {lootSource,harvestTable,herbText,card,bookName,tableLink,crNumber} from "../scripts/items.mjs";
import {artPath} from "../scripts/art.mjs";
const [OLD,OUT]=process.argv.slice(2),MOD="arkhron-harvest",ROOT=path.resolve(import.meta.dirname,"..");
const old=n=>JSON.parse(fs.readFileSync(path.join(OLD,n+".json"),"utf8"));
const read=f=>JSON.parse(fs.readFileSync(path.join(ROOT,"data",f+".json"),"utf8"));
const AB="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
const id=t=>[...crypto.createHash("sha256").update("hh090|"+t).digest().subarray(0,16)].map(b=>AB[b%62]).join("");
const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;");
const creatures=read("creatures"),herbs=read("herbs"),recipes=read("recipes");
const RAR=[["Comum","#5a6670"],["Incomum","#2c6b45"],["Raro","#28568f"],["Muito raro","#5b3a80"],["Lendário","#8a5a1c"]];
const packs={};const put=(p,k,v)=>{(packs[p]??=new Map());if(packs[p].has(k))throw new Error("chave repetida "+k);packs[p].set(k,v);};
const folder=(p,name,color,i,type="Item",parent=null)=>{const _id=id(`${p}|${parent??""}|${name}`);put(p,"!folders!"+_id,{_id,name,type,folder:parent,sorting:parent?"a":"m",sort:(i+1)*1000,color,description:"",flags:{}});return _id;};
const PACK=Object.fromEntries(["itens-criacao","equipamento","magias"].map(p=>[p,"itens"]).concat(["ervas","cozinha"].map(p=>[p,"ervas-e-comidas"])));
for(const r of recipes)r.pack=PACK[r.pack]??r.pack;
const uuid=(p,i,label,type="Item")=>`@UUID[Compendium.${MOD}.${p}.${type}.${i}]{${esc(label)}}`;
const byKey=new Map(creatures.flatMap(c=>c.parts.map(p=>[c.name+"|"+p.name,{c,p}])));
const srcOf=r=>r.source??"base";
const mainOf=r=>r.main&&creatures.filter(c=>c.name===r.main.creature&&c.parts.some(p=>p.name===r.main.name)).sort((a,b)=>(b.source===srcOf(r))-(a.source===srcOf(r)))[0];
const source=s=>({book:s==="base"?"Harvesting & Herbs":bookName(s),custom:"",page:"",license:"",rules:"2024",revision:1});

// ---- partes: um compêndio, uma pasta por tipo de criatura ----
const oldParts={},GROUPS=Object.keys(SKILLS);
for(const p of ["colheita","grim-hollow","drakkenheim","flee-mortals","where-evil-lives","tome-of-beasts-1","tome-of-beasts-2","tome-of-beasts-3"])
  for(const [k,v] of Object.entries(old(p+"-partes")))if(k.startsWith("!items!"))oldParts[v.flags[MOD].key]=v;
const partFolders=Object.fromEntries(GROUPS.map((g,i)=>[g,folder("partes",g,null,i)]));
const partId={},links={};
for(const c of creatures)for(const p of c.parts){const key=c.id+"|"+p.name,o=oldParts[key];if(!o)throw new Error("parte sem ficha "+key);partId[key]=o._id;links[key]=`Compendium.${MOD}.partes.Item.${o._id}`;}
const usedIn={};
for(const r of recipes){const c=mainOf(r);if(c)(usedIn[c.id+"|"+r.main.name]??=[]).push(r);}
[...creatures].sort((a,b)=>a.name.localeCompare(b.name)).forEach((c,ci)=>c.parts.forEach((p,pi)=>{
  const key=c.id+"|"+p.name,o=oldParts[key],used=(usedIn[key]??[]).map(r=>uuid(r.pack,r.itemId,r.name)).join(", ");
  const n=lootSource(c,p,1,{used});n.system.source=source(c.source);
  put("partes","!items!"+o._id,{...o,...n,_id:o._id,flags:{...o.flags,...n.flags},effects:o.effects??[],folder:partFolders[c.group],sort:ci*100+pi});
}));

// ---- itens: raridade, ferramentas e magias ----
const names=new Map();
for(const [k,v] of [...Object.entries(old("ervas")),...Object.entries(old("cozinha")),...Object.entries(old("equipamento"))])if(k.startsWith("!items!"))names.set(v.name,[PACK[k]??(v.system.type?.value==="food"||herbs.some(h=>h.name===v.name)?"ervas-e-comidas":"itens"),v._id]);
const rarFolder=Object.fromEntries(RAR.map(([n,c],i)=>[n,folder("itens",`${i+1}. ${n}`,c,i)]));
const toolFolder=folder("itens","Ferramentas",null,5),spellFolder=folder("itens","Magias",null,6);
const oi=old("itens-criacao");
const effects=(o,target,_id)=>{for(const [k,v] of Object.entries(o))if(k.startsWith(`!items.effects!${_id}.`))put(target,k,v);};
const howTo=r=>{
  const c=mainOf(r),p=c?.parts.find(p=>p.name===r.main.name),tags=r.tags.length>1?`${r.tags.slice(0,-1).join(", ")} e ${r.tags.at(-1)} (pelo menos 1 de cada)`:r.tags[0];
  return [["Peça principal",c?`${r.main.qty}× @UUID[${links[c.id+"|"+p.name]}]{${esc(p.name)}}, de ${tableLink(c)} (ND ${c.cr})`:""],
    ["Completar com",r.value?`${tags}, somando <strong>${po(r.value)}</strong> em partes`:""],["Quem faz",`Alguém com ${r.toolName}`],["Tempo",r.days?`${r.days} dia${r.days>1?"s":""}`:""]];
};
const craft=r=>`<section class="ah-recipe"><h3>Como fabricar</h3>${card("",howTo(r))}</section>`;
for(const [k,v] of Object.entries(oi)){
  if(!k.startsWith("!items!"))continue;
  const r=recipes.find(r=>r.itemId===v._id);if(!r)throw new Error("sem receita "+v.name);
  const d=v.system.description.value,kind=d.match(/<em>(.*?)<\/em>/)[1],effect=d.match(/Efeito:<\/strong>(.*?)<\/p>/)[1].trim();
  r.effect=effect.replace(/<[^>]+>/g,"");
  const [type,...rest]=kind.split(" · ");
  const n=structuredClone(v);n.system.description.value=`<p class="ah-lead">${effect}</p><p><em>${[type,...rest.filter(x=>RAR.some(y=>y[0]===x)),bookName(srcOf(r))].join(" · ")}</em></p>${craft(r)}`;
  n.system.source=source(srcOf(r));n.folder=rarFolder[r.rarity];n.sort=0;put("itens",k,n);effects(oi,"itens",v._id);
}
for(const [p,f] of [["equipamento",toolFolder],["magias",spellFolder]]){const o=old(p);for(const [k,v] of Object.entries(o)){if(!k.startsWith("!items!"))continue;
  const n=structuredClone(v),r=recipes.find(r=>r.itemId===v._id);n.folder=f;n.system.source=source("base");
  if(r){r.effect=v.system.description.value.replace(/<[^>]+>/g,"");n.system.description.value=v.system.description.value.replace("<p>",'<p class="ah-lead">')+craft(r);}
  put("itens",k,n);effects(o,"itens",v._id);}}

// ---- ervas por terreno e comidas ----
const TERRAINS=[...new Set(herbs.map(h=>h.terrain))].sort((a,b)=>a.localeCompare(b));
const terFolder=Object.fromEntries(TERRAINS.map((t,i)=>[t,folder("ervas-e-comidas","Ervas: "+t,"#2f5a3c",i)])),foodFolder=folder("ervas-e-comidas","Comidas","#7a4a22",20);
const oe=old("ervas"),oc=old("cozinha"),herbId={};
for(const [k,v] of Object.entries(oe)){if(!k.startsWith("!items!"))continue;
  const h=herbs.find(h=>h.name===v.name);if(!h)throw new Error("erva "+v.name);herbId[h.name]=v._id;
  const n=structuredClone(v);n.system.description.value=herbText(h);n.system.source=source(srcOf(h));n.folder=terFolder[h.terrain];n.sort=h.dc*100;put("ervas-e-comidas",k,n);effects(oe,"ervas-e-comidas",v._id);}
const ingredient=([n,q])=>`${q}× ${n==="meat"?"Carne fresca":n==="food"?"qualquer alimento coletado":names.has(n)?uuid(...names.get(n),n):esc(n)}`;
for(const [k,v] of Object.entries(oc)){if(!k.startsWith("!items!"))continue;
  const d=v.system.description.value,relief=Number(d.match(/Alívio (\d)/)[1]),bonus=d.match(/Bônus \(8 h\): (.*?)<\/p>/)[1],r=recipes.find(r=>r.itemId===v._id),cd=d.match(/CD de cozinha (\d+)/)[1];
  const lead=[relief?`Reduz ${relief} de estresse no descanso`:"Alimenta por 1 dia",bonus==="nenhum"?"":`dá ${bonus} por 8 horas`].filter(Boolean).join(" e ")+".";
  if(r)r.effect=lead;
  const extra=d.match(/por porção: (.*?)\. CD/)[1];
  const n=structuredClone(v);n.system.description.value=`<p class="ah-lead">${lead}</p><section class="ah-recipe"><h3>Como preparar</h3>${card("",[["Por porção",r?r.ingredients.map(ingredient).join(" + ")+(r.coins?` + ${po(r.coins)} de outros ingredientes`:""):esc(extra)],["Teste",`Utensílios de Cozinheiro, CD ${cd}`],["Validade",r?"1 dia":"30 dias"]])}</section>`;
  n.system.source=source(r?srcOf(r):"base");n.folder=foodFolder;n.sort=0;put("ervas-e-comidas",k,n);effects(oc,"ervas-e-comidas",v._id);}

// ---- tabelas roláveis ----
const table=(pack,t,{_id=id(pack+"|"+t.name),folder:f=null,sort=0}={})=>{
  const results=t.results.map((r,i)=>{const rid=id(`${_id}|${i}`);put(pack,`!tables.results!${_id}.${rid}`,{_id:rid,flags:{},...r});return rid;});
  put(pack,"!tables!"+_id,{_id,flags:{},ownership:{default:0},...t,results,folder:f,sort});return _id;
};
// tipo → livro; o Manual dos Monstros vem primeiro
const cFolders={};
GROUPS.forEach((g,i)=>{const top=folder("colheita",g,null,i,"RollTable");["base",...SOURCES.map(x=>x[0])].forEach((b,j)=>{if(creatures.some(c=>c.group===g&&c.source===b))cFolders[g+"|"+b]=folder("colheita",bookName(b),b==="base"?"#5a2525":"#2d3936",j,"RollTable",top);});});
for(const c of creatures)table("colheita",harvestTable(c,{links,name:`${c.name} · ND ${c.cr}`}),{_id:c.id,folder:cFolders[c.group+"|"+c.source]});
const Q="tabelas-rapidas",fHerb=folder(Q,"Ervas","#2f5a3c",0,"RollTable"),fItem=folder(Q,"Itens e comidas","#28568f",1,"RollTable"),fPart=folder(Q,"Partes por tipo e ND","#5a2525",2,"RollTable");
const list=(name,img,description,rows,f,sort=0)=>table(Q,{name,img,description:`<p>${description}</p>`,formula:`1d${rows.length}`,replacement:true,displayRoll:true,results:rows.map((r,i)=>({weight:1,range:[i+1,i+1],drawn:false,documentUuid:null,type:r.documentUuid?"document":"text",description:"",...r}))},{folder:f,sort});
const text=(name,img,description,range)=>({type:"text",name,img:artPath(img),documentUuid:null,description:`<p>${description}</p>`,range,weight:1,drawn:false});
table(Q,{name:"Estado da carcaça",img:artPath("carcaca-ruim"),formula:"1d6",replacement:true,displayRoll:true,description:"<p>Para quando ninguém lembra como a criatura caiu.</p>",results:[text("Boa","carcaca-boa","Quantidade e CDs normais.",[1,3]),text("Ruim","carcaca-ruim","Metade da quantidade.",[4,5]),text("Destruída","carcaca-destruida","Metade da quantidade e CDs +5.",[6,6])]},{sort:100});
list("CD quebrada",artPath("olho-do-esfolador"),"Sorteia uma dificuldade que o jogador não adivinha.",[7,9,11,13,17,19,21,23].map(n=>({name:`CD ${n}`,img:artPath("colheita")})),null,200);
const herbUuid=h=>`Compendium.${MOD}.ervas-e-comidas.Item.${herbId[h.name]}`;
TERRAINS.forEach((t,i)=>{
  const hs=herbs.filter(h=>h.terrain===t&&!h.source).sort((a,b)=>a.dc-b.dc);
  const results=hs.map(h=>({type:"document",name:h.name,img:artPath(h.art),documentUuid:herbUuid(h),range:[h.dc,99],weight:1,drawn:false,description:`<p>Quantidade: [[/r ${h.qty}]] · ${esc(h.use)}</p>`}));
  results.unshift(text("Nada encontrado","colheita","O resultado não alcançou nenhuma erva.",[0,hs[0].dc-1]));
  table(Q,{name:`Ervas: ${t}`,img:artPath(hs.at(-1).art),formula:"1d20+5",replacement:true,displayRoll:true,description:"<p>O personagem leva <strong>todas</strong> as ervas que o número alcançar. A fórmula já conta um bônus de +5; troque pelo bônus do personagem.</p>",results},{folder:fHerb,sort:i});
});
SOURCES.forEach(([s,label],i)=>list(`Ervas de ${label}`,artPath("erva"),"Uma erva ao acaso deste livro.",herbs.filter(h=>h.source===s).map(h=>({name:h.name,img:artPath(h.art),documentUuid:herbUuid(h),description:`<p>${h.terrain} · ${esc(h.use)}</p>`})),fHerb,20+i));
const imgOf=r=>[...packs[r.pack].values()].find(v=>v._id===r.itemId).img;
RAR.forEach(([n],i)=>list(`Item ${n.toLowerCase()} ao acaso`,artPath(["corda-de-seda","botas-do-grifo","anel-espectral","coroa-do-devorador","lamina-do-dragao-anciao"][i]),`Um item de criação de raridade ${n.toLowerCase()}, de qualquer livro.`,
  recipes.filter(r=>r.rarity===n).sort((a,b)=>a.name.localeCompare(b.name)).map(r=>({name:r.name,img:imgOf(r),documentUuid:`Compendium.${MOD}.${r.pack}.Item.${r.itemId}`,description:`<p>${esc(r.effect)}</p>`})),fItem,i));
list("Comida ao acaso",artPath("ensopado"),"O prato do dia na taverna.",recipes.filter(r=>r.ingredients).sort((a,b)=>a.name.localeCompare(b.name)).map(r=>({name:r.name,img:imgOf(r),documentUuid:`Compendium.${MOD}.${r.pack}.Item.${r.itemId}`,description:`<p>${esc(r.effect)}</p>`})),fItem,9);
const BANDS=[["ND 0 a 4",0,4],["ND 5 a 10",4.01,10],["ND 11 a 16",10.01,16],["ND 17 ou mais",16.01,99]];
let quick=0;
GROUPS.forEach((g,gi)=>BANDS.forEach(([label,a,b],bi)=>{
  const rows=creatures.filter(c=>c.source==="base"&&c.group===g&&crNumber(c.cr)>=a&&crNumber(c.cr)<=b).flatMap(c=>c.parts.map(p=>({c,p})));
  if(rows.length<2)return;quick++;
  list(`${g}, ${label}`,lootSource(rows[0].c,rows[0].p).img,"Uma parte ao acaso, sem precisar escolher a criatura.",rows.map(({c,p})=>({name:p.name,img:lootSource(c,p).img,documentUuid:links[c.id+"|"+p.name],description:`<p>${esc(c.name)} · quantidade: [[/r ${p.qty}]] · ${po(p.price)} cada</p>`})),fPart,gi*10+bi);
}));

// ---- livro de receitas: um diário, uma página por raridade ----
const page=(pack,jid,name,sort,content)=>{const _id=id(`${jid}|${name}`);put(pack,`!journal.pages!${jid}.${_id}`,{_id,name,type:"text",sort,title:{show:true,level:1},text:{format:1,content},flags:{},ownership:{default:-1}});return _id;};
const journal=(pack,_id,name,pages,sort=0)=>put(pack,"!journal!"+_id,{_id,name,sort,pages:pages.map(([n,html],i)=>page(pack,_id,n,(i+1)*1000,html)),categories:[],folder:null,flags:{}});
const row=r=>`<tr><td><img src="${imgOf(r)}" alt="" width="48" height="48"></td><td><strong>${uuid(r.pack,r.itemId,r.name)}</strong><br>${esc(r.effect??"")}</td><td>${r.ingredients?r.ingredients.map(ingredient).join("<br>")+(r.coins?`<br>${po(r.coins)} de outros ingredientes`:""):howTo(r).slice(0,2).filter(x=>x[1]).map(x=>x[1]).join("<br>+ ")}</td><td>${r.ingredients?`CD ${r.cd}`:`${r.toolName}<br>${r.days} dia${r.days>1?"s":""}`}</td></tr>`;
const book=rs=>["base",...SOURCES.map(s=>s[0])].map(s=>{const l=rs.filter(r=>srcOf(r)===s).sort((a,b)=>a.name.localeCompare(b.name));return l.length?`<h2>${esc(bookName(s))}</h2><table class="ah-book"><thead><tr><th></th><th>Item e o que faz</th><th>Precisa de</th><th>${l[0].ingredients?"Teste":"Quem faz e tempo"}</th></tr></thead><tbody>${l.map(row).join("")}</tbody></table>`:"";}).join("");
journal("receitas",id("livro"),"Livro de receitas",[
  ["Como ler",`<p>Escolha a raridade no menu ao lado. Cada linha mostra o item, o que ele faz e do que você precisa.</p><ol><li><strong>Consiga a peça principal.</strong> É uma parte de uma criatura específica.</li><li><strong>Complete o valor com partes do tipo pedido.</strong> Exemplo: “Osso, somando 5 PO” aceita ossos de qualquer criatura até juntar 5 PO.</li><li><strong>Entregue a quem sabe usar a ferramenta.</strong> O trabalho leva os dias indicados e não pede teste.</li></ol><p>Na <strong>Oficina</strong>, o módulo confere o inventário e faz a conta sozinho.</p>`],
  ...RAR.map(([n])=>[n,book(recipes.filter(r=>r.rarity===n))]),["Material de campo",book(recipes.filter(r=>r.rarity==="Equipamento"))],["Comidas",book(recipes.filter(r=>r.ingredients))]]);

// ---- guia ----
const og=old("regras"),gid=Object.values(og).find(v=>v.pages)._id,pg=Object.fromEntries(Object.entries(og).filter(([k])=>k.startsWith("!journal.pages!")).map(([,v])=>[v.name,v.text.content]));
const herbRows=(list,terrain)=>`<table><thead><tr>${terrain?"<th>Terreno</th>":""}<th>CD</th><th>Erva</th><th>Uso</th></tr></thead><tbody>${list.sort((a,b)=>terrain?a.terrain.localeCompare(b.terrain):a.dc-b.dc).map(h=>`<tr>${terrain?`<td>${h.terrain}</td>`:""}<td>${h.dc}</td><td>${uuid("ervas-e-comidas",herbId[h.name],h.name)}</td><td>${esc(h.use)}</td></tr>`).join("")}</tbody></table>`;
const byTerrain=TERRAINS.map(t=>`<h2>${t}</h2>${herbRows(herbs.filter(h=>h.terrain===t&&!h.source))}`).join("");
const byBook="<p>O mestre escolhe na coleta quais livros entram junto com as ervas base.</p>"+SOURCES.map(([b,label])=>`<h2>${esc(label)}</h2>${herbRows(herbs.filter(h=>h.source===b),true)}`).join("");
const gather=pg["Coleta de ervas"].replace(/<h2>Raridade<\/h2>.*$/s,"")+`<h2>Raridade</h2><table><thead><tr><th>CD</th><th>Raridade</th></tr></thead><tbody>${HERB_TIERS.map(([d,n])=>`<tr><td>${d}</td><td>${n}</td></tr>`).join("")}</tbody></table>`;
const im=a=>`<img src="${artPath(a)}" alt="" width="48" height="48">`;
journal("guia",gid,"Guia: Harvesting & Herbs",[
  ["Comece aqui",`<p class="ah-lead">Criaturas derrotadas viram material, comida e itens. Funciona assim:</p><table class="ah-book"><tbody><tr><td>${im("colheita")}</td><td><strong>1. Colher.</strong> A criatura caiu? Alguém faz um teste e o grupo leva tudo o que o resultado alcançar.</td></tr><tr><td>${im("erva")}</td><td><strong>2. Procurar ervas.</strong> Uma vez por dia, cada personagem pode buscar plantas no terreno.</td></tr><tr><td>${im("ensopado")}</td><td><strong>3. Cozinhar.</strong> Carne fresca e ervas viram refeições que aliviam o estresse e dão bônus.</td></tr><tr><td>${im("ferramentas-de-extrator")}</td><td><strong>4. Fabricar.</strong> Junte a peça certa e materiais para criar itens.</td></tr><tr><td>${im("banquete")}</td><td><strong>5. Festejar.</strong> Banquetes dão bênçãos ao grupo.</td></tr></tbody></table><p>As CDs deste guia são as normais. O mestre pode ter mudado os números na sua mesa.</p>`],
  ["Colheita de criaturas",pg["Colheita de criaturas"]],["Coleta de ervas",gather],["Ervas por terreno",byTerrain],["Ervas de cada livro",byBook],["Carne, cozinha e conservação",pg["Carne, cozinha e conservação"]],["Criação e banquetes",pg["Criação e banquetes"]],["Magias do ofício",pg["Magias do ofício"]],
  ["Para o mestre",`<h2>Três jeitos de dar o loot</h2><table><thead><tr><th>Jeito</th><th>Como</th></tr></thead><tbody><tr><td><strong>Teste do jogador</strong></td><td>O jogador rola pela ficha. Você digita o resultado na tela de colheita.</td></tr><tr><td><strong>Sorteio</strong></td><td>Na tela de colheita, escolha Sortear. Ou abra uma tabela rolável no compêndio e clique em rolar.</td></tr><tr><td><strong>À mão</strong></td><td>Na tela de colheita, escolha as partes que o grupo merece.</td></tr></tbody></table><h2>Tabelas roláveis</h2><ul><li><strong>Colheita por criatura:</strong> uma tabela para cada criatura. Um resultado alto entrega várias partes de uma vez.</li><li><strong>Tabelas rápidas:</strong> estado da carcaça, ervas por terreno, item ao acaso por raridade e partes por tipo e ND.</li></ul><p>As tabelas do compêndio usam as CDs normais. Para uma tabela com as CDs da sua mesa, clique em <strong>Criar tabela rolável</strong> na tela de colheita.</p><h2>Coletar ervas</h2><p>Abra <strong>Coletar ervas</strong>, escolha o ambiente, peça o teste, digite o resultado e escolha a ficha que recebe. Nenhum token precisa estar selecionado.</p><h2>Mudar a dificuldade</h2><p>Abra <strong>Configurar opções → Harvesting &amp; Herbs → Abrir painel do mestre</strong>. Lá você soma um valor em todas as CDs, usa números quebrados, sorteia ou escreve os seus.</p>`]]);

// ---- macros: sem pastas, na ordem de uso ----
const om=Object.values(old("macros")).filter(v=>v.command);
const cmd=m=>m.command.match(/run\("(\w+)"\)/)?.[1]??"artes";
const MN=[["painel","Painel do mestre"],["colheita","Abrir colheita"],["oficina","Abrir oficina"],["ervas","Coletar ervas"],["cozinhar","Cozinhar"],["banquete","Organizar banquete"],["conservar","Conservar provisões"],["validade","Conferir validade"],["handout","Entregar guia aos jogadores"],["faca","Ferramenta: Faca do Esfolador"],["cutelo","Ferramenta: Cutelo do Mestre Extrator"],["geada","Magia: Geada Conservante"],["olho","Magia: Olho do Esfolador"],["selo","Magia: Selo de Conservação"],["recompor","Magia: Recompor Carcaça"],["brotar","Magia: Brotar Tardio"],["artes","Manutenção: atualizar artes"]];
om.push({...structuredClone(om.find(m=>cmd(m)==="colheita")),_id:id("macro|painel"),command:`game.modules.get("${MOD}").api.run("painel");`});
MN.forEach(([c,name],i)=>{const m=om.find(m=>cmd(m)===c);if(!m)throw new Error("macro "+c);put("macros","!macros!"+m._id,{...m,name,folder:null,sort:i*100});});
if(MN.length!==om.length)throw new Error("macros sobrando");

// ---- grava ----
fs.writeFileSync(path.join(ROOT,"data/recipes.json"),JSON.stringify(recipes));
fs.rmSync(OUT,{recursive:true,force:true});
for(const [name,map] of Object.entries(packs)){
  const db=new ClassicLevel(path.join(OUT,name),{valueEncoding:"json"});await db.open();
  let batch=db.batch();let n=0;for(const [k,v] of map){batch.put(k,v);if(++n%2000===0){await batch.write();batch=db.batch();}}await batch.write();
  await db.compactRange("!","~");await db.close();
  const kinds={};for(const k of map.keys()){const t=k.split("!")[1];kinds[t]=(kinds[t]??0)+1;}console.log(name,JSON.stringify(kinds));
}
console.log("tabelas por tipo e ND:",quick);
