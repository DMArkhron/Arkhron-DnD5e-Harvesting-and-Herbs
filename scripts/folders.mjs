// Deixa os compêndios numa pasta só, na ordem de uso. O packFolders do module.json só vale para mundos novos.
const MOD="arkhron-harvest",VERSION="0.9.0",ROOT="Harvesting & Herbs";
export const ORDER=["guia","receitas","itens","ervas-e-comidas","tabelas-rapidas","colheita","partes","macros"];
const OLD=["Guias e receitas","Tabelas de colheita","Itens","Natureza e cozinha","Partes de criaturas","Macros","Grim Hollow"];
/** Compêndios antigos → novos, para que links já escritos no mundo continuem funcionando. */
const same={"regras":"guia","itens-criacao":"itens","equipamento":"itens","magias":"itens","ervas":"ervas-e-comidas","cozinha":"ervas-e-comidas","colheita-partes":"partes","grim-hollow-partes":"partes","drakkenheim-partes":"partes","flee-mortals-partes":"partes","where-evil-lives-partes":"partes","tome-of-beasts-1-partes":"partes","tome-of-beasts-2-partes":"partes","tome-of-beasts-3-partes":"partes"};
export function redirects(){
  const map=CONFIG.compendium?.uuidRedirects;if(!map)return;
  for(const [from,to] of Object.entries(same))map[`Compendium.${MOD}.${from}`]=`Compendium.${MOD}.${to}`;
}
export async function organize({auto=false}={}){
  if(!game.user.isGM)return;
  if(auto&&game.settings.get(MOD,"folders")===VERSION)return;
  const root=game.folders.find(f=>f.type==="Compendium"&&f.name===ROOT&&!f.folder)
    ??await Folder.create({name:ROOT,type:"Compendium",folder:null,color:"#5a2525",sorting:"m"});
  if(root.sorting!=="m")await root.update({sorting:"m"});
  for(const [i,name] of ORDER.entries()){
    const pack=game.packs.get(`${MOD}.${name}`);
    if(pack)await pack.configure({folder:root.id,sort:(i+1)*100000});
  }
  // subpastas das versões antigas: só saem as que são do módulo e ficaram vazias
  for(const f of game.folders.filter(f=>f.type==="Compendium"&&f.folder?.id===root.id&&OLD.includes(f.name)))
    if(![...game.packs].some(p=>p.folder?.id===f.id)&&!game.folders.some(x=>x.folder?.id===f.id))await f.delete();
  await game.settings.set(MOD,"folders",VERSION);
}
