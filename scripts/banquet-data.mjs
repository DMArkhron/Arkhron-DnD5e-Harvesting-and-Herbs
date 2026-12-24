export const PORTES={
  mesa:{name:"Mesa Farta",cost:1,meat:1,dc:10,relief:2,die:4,thp:5,level:1,honor:0,boons:0,place:"taverna, acampamento"},
  salao:{name:"Salão Nobre",cost:5,meat:2,dc:13,relief:4,die:6,thp:10,level:3,honor:0,boons:0,place:"casa senhorial, guilda"},
  real:{name:"Banquete Real",cost:25,meat:3,dc:16,relief:6,die:8,thp:20,level:5,honor:0,boons:0,place:"corte, grande vitória"},
  heroico:{name:"Banquete Heroico",cost:100,meat:4,dc:18,relief:8,die:10,thp:30,level:9,honor:5,boons:1,place:"salão dos campeões"},
  lendario:{name:"Banquete Lendário",cost:500,meat:5,dc:20,relief:10,die:12,thp:45,level:13,honor:11,boons:2,place:"palácio, santuário antigo"},
  mitico:{name:"Banquete Mítico",cost:2500,meat:6,dc:22,relief:12,die:12,thp:60,level:17,honor:17,boons:3,extraDie:1,place:"mesa dos deuses, plano distante"},
};
export const OCASIOES={
  batalha:{name:"Véspera de Batalha",icon:"fa-shield-halved",where:"Iniciativa ou salvaguarda contra medo. PV temporários pelo porte."},
  vitoria:{name:"Celebração da Vitória",icon:"fa-trophy",where:"Qualquer salvaguarda. +2 de Alívio."},
  alianca:{name:"Aliança",icon:"fa-handshake",where:"Testes de Carisma com quem esteve à mesa; os anfitriões podem pedir um favor."},
  vigilia:{name:"Vigília dos Mortos",icon:"fa-ghost",where:"Salvaguardas contra morte. Cada um pode remover 1 nível de Exaustão."},
  colheita:{name:"Festa da Colheita",icon:"fa-wheat-awn",where:"Sobrevivência ou Natureza. A próxima coleta de ervas rola a quantidade duas vezes."},
  juramento:{name:"Juramento de Irmandade",icon:"fa-hands-holding-circle",where:"Salvaguardas para não ser enfeitiçado ou amedrontado."},
  colosso:{name:"Caçada ao Colosso",icon:"fa-dragon",where:"Uma jogada de ataque contra criatura Enorme ou maior."},
  triunfo:{name:"Coroação ou Triunfo",icon:"fa-crown",where:"Testes de Carisma em público."},
  conclave:{name:"Conclave Arcano",icon:"fa-book-open",where:"Arcanismo, História ou Religião."},
};
export const BENCAOS={
  vigor:{name:"Vigor",text:"PV máximos +10 / +20 / +40 por 24 h"},
  coragem:{name:"Coragem",text:"Imunidade a Amedrontado por 24 h"},
  antidoto:{name:"Antídoto",text:"Imunidade a Envenenado e Resistência a Venenoso por 24 h"},
};
export const VIGOR={1:10,2:20,3:40};
export const INCIDENTES=["Disputa de lugar na mesa","Um brinde mal escolhido reabre uma rixa antiga","A comida acaba antes do terceiro serviço","Um duelo é desafiado sobre a mesa","Um segredo escapa de um convidado embriagado","Suspeita de veneno no cálice de honra"];
export function outcome(porte,occasion,total,dc=PORTES[porte].dc){
  const p=PORTES[porte],margin=total-dc;
  return {margin,
    relief:margin<=-5?Math.floor(p.relief/2):p.relief+(occasion==="vitoria"&&margin>=0?2:0),
    dice:margin>=5?2+(p.extraDie??0):margin>=0?1+(p.extraDie??0):0,
    boons:margin>=0?p.boons:0,incident:margin<=-5};
}
