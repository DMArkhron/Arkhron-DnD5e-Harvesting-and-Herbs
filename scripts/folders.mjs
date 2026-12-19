// Organiza os compêndios em pastas e subpastas. O packFolders do module.json só vale para mundos novos.
const MOD="arkhron-harvest",VERSION="0.8.0";
export const TREE={"Guias e receitas":["regras","receitas","galeria-de-icones"],"Tabelas de colheita":["colheita-base","grim-hollow-colheita","drakkenheim-colheita","flee-mortals-colheita","where-evil-lives-colheita","tome-of-beasts-1-colheita","tome-of-beasts-2-colheita","tome-of-beasts-3-colheita"],"Itens":["itens-criacao","equipamento","magias"],"Natureza e cozinha":["ervas","cozinha"],"Partes de criaturas":["colheita-partes","grim-hollow-partes","drakkenheim-partes","flee-mortals-partes","where-evil-lives-partes","tome-of-beasts-1-partes","tome-of-beasts-2-partes","tome-of-beasts-3-partes"],"Macros":["macros"]};
export async function organize({auto=false}={}){
  if(!game.user.isGM)return;
  if(auto&&game.settings.get(MOD,"folders")===VERSION)return;
  const ensure=async(name,parent,color)=>game.folders.find(f=>f.type==="Compendium"&&f.name===name&&(f.folder?.id??null)===(parent?.id??null))
    ??await Folder.create({name,type:"Compendium",folder:parent?.id??null,color,sorting:"m"});
  const root=await ensure("Harvesting & Herbs",null,"#5a2525");
  for(const [name,packs] of Object.entries(TREE)){
    const folder=await ensure(name,root,"#2d3936");
    for(const p of packs){const pack=game.packs.get(`${MOD}.${p}`);if(pack)await pack.setFolder(folder);}
  }
  // pasta que sobrou das versões antigas: só sai se estiver vazia
  const old=game.folders.find(f=>f.type==="Compendium"&&f.name==="Grim Hollow"&&f.folder?.id===root.id);
  if(old&&![...game.packs].some(p=>p.folder?.id===old.id)&&!game.folders.some(f=>f.folder?.id===old.id))await old.delete();
  await game.settings.set(MOD,"folders",VERSION);
}
