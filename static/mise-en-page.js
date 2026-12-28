import {modeleWord} from './modele.js'
import {h} from './lib.js'
export function identiteBilan(i){
  const nom=[i.name,i.surname?.toUpperCase()].filter(Boolean).map(s=>s.trim()).join(' ')
  const genre=['m','f'].includes(i.accord),e=i.accord==='f'?'e':''
  const age=i.age?.trim(),naissance=i.birth?.trim()
  const precision=(age?(genre?', âgé'+e+' de ':' · ')+age:'')+
    (naissance?' ('+(genre?'né'+e+' le ':'naissance le ')+naissance+')':'')
  const classe=i.school?.trim()?'En classe de '+i.school.trim():''
  return {nom,precision,classe,date:i.date?.trim()||''}
}
export const introAnamnese=cadre=>cadre?.intro||'L’entretien a permis de recueillir les éléments suivants :'
export function enteteHTML(i,cabinet){
  const n=identiteBilan(i)
  const haut=(cabinet?.lignes||[]).map(([a,b],k)=>k===3||k===4?'<div>'+h(a)+' <u>'+h(b)+'</u></div>':'<div>'+h(a)+'<span>'+h(b)+'</span></div>').join('')
  return '<div class="letterhead">'+(haut?'<div class="cabinet">'+haut+'</div>':'')+
    '<div class="cartouche"><h2>'+h(modeleWord.titre)+'</h2>'+h(n.date)+'<div><strong>'+h(n.nom)+'</strong>'+h(n.precision)+'</div>'+h(n.classe)+'</div>'+
    (i.to?'<div class="to">Destinataire(s) · '+h(i.to)+'</div>':'')+'</div>'
}
export function finHTML(cabinet){
  return '<div class="finBilan"><p>'+h(modeleWord.fin)+'</p>'+(cabinet?.signature?'<div class="signature">'+h(cabinet.signature)+'</div>':'')+'</div>'
}
export function lignesModele(i,textes,plan,cabinet,cadre={}){
  const data=[]
  const ligne=(type,a,b='')=>{if(a||b)data.push([type,a,b])}
  const lignes=id=>(textes[id]||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean)
  const nom=r=>modeleWord.titres[r.id]||r.label
  const n=identiteBilan(i)
  for(const [k,[a,b]] of (cabinet?.lignes||[]).entries())ligne(k===3||k===4?'contact':'cabinet',a,b)
  ligne('titre',modeleWord.titre)
  ligne('date',n.date)
  ligne('identite',n.nom,n.precision)
  ligne('classe',n.classe)
  ligne('espace',' ')
  const rubrique=(t,ps)=>ps.forEach((v,j)=>j?ligne('texte',v):ligne('label',t+' : ',v))
  rubrique(modeleWord.titres.motif,lignes('motif'))
  rubrique('Destinataire(s)',(i.to||'').split(/\r?\n/).filter(Boolean))
  if(lignes('soins').length){
    ligne('seul',modeleWord.titres.soins+' :')
    for(const v of lignes('soins'))ligne('tiret','-    '+v.replace(/^[-•] */,''))
  }
  let anamnese=false
  for(const g of plan){
    const pre=g.items[0].id,selection=g.items.filter(r=>!['motif','soins','principes','epreuves'].includes(r.id)&&lignes(r.id).length)
    if(!selection.length)continue
    if(!selection[0].anamnese){
      ligne('chapitre',pre==='projet'&&!lignes('projet').length?'ORIENTATIONS':g.title)
      if(['modulation','lateralite','espace','temps','regulation','jeu'].includes(pre))ligne('italique',modeleWord.defs[pre])
    }
    for(const r of selection){
      const k=r.id
      if(r.anamnese){
        if(!anamnese)ligne('label','Anamnèse : ',introAnamnese(cadre))
        anamnese=true
        rubrique(nom(r),lignes(k));continue
      }
      const retenir=k.startsWith('retenir_')
      if(retenir)ligne('retenir','Ce que l’on retient :')
      else if(g.items.length>1&&!(k==='orientations'&&!lignes('projet').length)&&!['entretien','passation','espace','temps','rythme','projet'].includes(k)){
        const d=modeleWord.defs[k]||''
        ligne('definition',modeleWord.titres[k]||r.label.toUpperCase(),d?' : '+d:'')
      }
      for(const v of lignes(k))ligne(retenir?'fort':k==='projet'&&/^[•-] /.test(v)?'tiret':'texte',v)
    }
  }
  ligne('merci',modeleWord.fin)
  for(const t of (cabinet?.signature||'').split('\n'))ligne('signature',t)
  return data
}
