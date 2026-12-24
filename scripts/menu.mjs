// Ícone único do Harvesting na aba do Arkhron Hub: ao clicar, o mestre escolhe a tela.
import {tr} from "./i18n.mjs";
import {run} from "./macros.mjs";
const HUB="arkhron-hub",TOOL="arkhron-hub-harvest";
export const SCREENS=[["painel","Painel do mestre","fa-dragon"],["colheita","Colheita","fa-drumstick-bite"],["ervas","Coletar ervas","fa-leaf"],["oficina","Oficina","fa-hammer"],["banquete","Banquetes","fa-champagne-glasses"]];
let menu=null,anchor=null;
export function closeMenu(){menu?.remove();anchor?.removeAttribute("aria-expanded");menu=anchor=null;}
export function toggleMenu(event){
  if(menu)return closeMenu();
  const from=event?.target?.closest?.("button");
  anchor=from?.isConnected?from:document.querySelector(`#scene-controls [data-tool="${TOOL}"]`);
  if(!anchor)return;
  menu=document.createElement("nav");menu.className="ah-launch";menu.setAttribute("aria-label","Harvesting & Herbs");
  for(const [id,label,icon] of SCREENS){
    const b=document.createElement("button"),i=document.createElement("i"),t=document.createElement("span");
    b.type="button";i.className="fa-solid "+icon;t.textContent=tr(label);b.append(i,t);
    b.addEventListener("click",e=>{e.stopPropagation();closeMenu();run(id);});menu.append(b);
  }
  document.body.append(menu);anchor.setAttribute("aria-expanded","true");
  const r=anchor.getBoundingClientRect(),m=menu.getBoundingClientRect();
  menu.style.left=`${r.right+6+m.width<=innerWidth?r.right+6:Math.max(4,r.left-6-m.width)}px`;
  menu.style.top=`${Math.max(4,Math.min(r.top,innerHeight-m.height-4))}px`;
  menu.querySelector("button").focus();
}
/** Entra no grupo do Hub quando ele existe; sem o Hub, fica nas ferramentas de token. */
export function addTool(controls){
  if(!game.user.isGM)return;
  const group=controls[HUB]??controls.tokens;if(!group)return;
  group.tools??={};
  const last=group.tools["arkhron-hub-updates"],order=last?last.order:Object.keys(group.tools).length;
  if(last)last.order=order+1;
  group.tools[TOOL]={name:TOOL,title:"Harvesting & Herbs",icon:"fa-solid fa-seedling",order,button:true,visible:true,onChange:event=>toggleMenu(event)};
}
export function watchMenu(){
  document.addEventListener("pointerdown",e=>{if(menu&&!menu.contains(e.target)&&!anchor?.contains(e.target))closeMenu();},true);
  document.addEventListener("keydown",e=>{if(menu&&e.key==="Escape"){e.stopPropagation();closeMenu();}},true);
  window.addEventListener("resize",closeMenu);Hooks.on("canvasTearDown",closeMenu);
}
