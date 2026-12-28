import {finales,indications,requis,rempli,validerFiche} from './final.js'
import {empreinte} from './etat.js'

// Les seuls contenus exportables restent dans draft. Les champs privés ne sont jamais des rubriques.
export const nouvelleFin=()=>({synthese:'',projet:'',suivi:'discuter',active:false})
export const enCoursDeFin=s=>!!(s.fin?.active||s.draft.synthese||s.draft.projet)
export const idsCorps=(s,items)=>Object.keys(items).filter(k=>!finales.includes(k)&&(s.draft[k]||s.rows.some(r=>r.section===k)))
export const empreinteFin=(s,k)=>empreinte(s.rows.filter(r=>r.section===k))
export const estRelu=(s,k)=>{
  const d=s.draft[k]
  return !!(d?.checked&&!d.error&&!d.perime&&d.fingerprint===empreinteFin(s,k))
}
export function corpsPret(s,items){
  const ks=idsCorps(s,items)
  return !!s.identity.name?.trim()&&!!s.classified&&JSON.stringify(s.blocks)===JSON.stringify(s.classified)&&
    !s.rows.some(r=>r.section==='revoir'||(items[r.section]?.anamnese&&r.source!==1))&&
    ks.some(k=>s.draft[k]?.text.trim())&&ks.every(k=>estRelu(s,k))
}
export const syntheseValide=s=>!!(estRelu(s,'synthese')&&s.draft.synthese.text.trim())
export const finValide=s=>syntheseValide(s)&&(s.fin?.suivi==='non'||(estRelu(s,'projet')&&!!s.draft.projet.text.trim()))
export function invaliderFin(s,k){
  const d=s.draft[k]
  if(d){d.checked=false;d.perime=true}
}
// Témoin de changement local, sans conserver une seconde copie des textes.
function repereEdition(v){
  let a=7,b=13
  const txt=JSON.stringify(v)
  for(let i=0;i<txt.length;i++){a=Math.imul(a^txt.charCodeAt(i),16777619);b=Math.imul(b,33)+txt.charCodeAt(i)|0}
  return [txt.length,a,b].join('.')
}
export function synchroniserFin(s,items){
  if(!s.fin)return
  const f=s.fin,i=s.identity
  const cle=repereEdition([i.name,i.accord,i.age,i.school,i.mask,idsCorps(s,items).map(k=>[k,s.draft[k]?.text])])
  const css=repereEdition(f.synthese),csp=repereEdition([f.projet,f.suivi,s.draft.synthese?.text])
  const modif=f.cle&&f.cle!==cle
  if(modif)delete f.analyse
  if(modif||f.css&&css!==f.css){invaliderFin(s,'synthese');invaliderFin(s,'projet')}
  if(f.csp&&csp!==f.csp)invaliderFin(s,'projet')
  f.cle=cle;f.css=css;f.csp=csp
}
export function verifierFin(s,items,contrat){
  const f=s.fin
  if(!f)return
  requis(typeof f.synthese==='string'&&typeof f.projet==='string'&&f.synthese.length<=8000&&f.projet.length<=8000&&Object.hasOwn(indications,f.suivi))
  synchroniserFin(s,items)
  if(f.analyse){
    try{
      requis(f.analyse.cle===f.cle)
      f.analyse={cle:f.cle,...validerFiche(f.analyse,new Set(idsCorps(s,items).filter(k=>s.draft[k]?.text.trim())),contrat,items)}
    }catch{delete f.analyse}
  }
}
export function filtrerFin(texte,identite){
  const cacher=[...(identite.surname||'').match(/[\p{L}\d’_-]{2,}/gu)||[],...(identite.mask||'').split('\n').map(t=>t.trim()).filter(Boolean)]
  for(const terme of cacher.sort((x,y)=>y.length-x.length)){
    const mot=terme.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
    texte=texte.replace(new RegExp('(?<![\\p{L}\\d])'+mot+'(?![\\p{L}\\d])','giu'),'[PERSONNE]')
  }
  return texte.replace(/\S+@\S+\.\S+/g,'[COURRIEL]').replace(/(?<!\d)(?:\+33\s?|0)[1-9](?:[ .-]?\d{2}){4}(?!\d)/g,'[TÉLÉPHONE]').replace(/(?<!\d)\d{1,2}[./-]\d{1,2}[./-](?:\d{4}|\d{2})(?!\d)/g,'[DATE]')
}
// Liste blanche commune à l'aperçu et à la génération. Ni rows, ni blocks, ni l'ancienne conclusion.
export function donneesFin(s,items,task,contrat){
  if(!corpsPret(s,items))throw Error('Terminez la relecture du bilan avant de poursuivre.')
  verifierFin(s,items,contrat)
  const f=s.fin,i=s.identity,filtre=t=>filtrerFin(t.trim(),i)
  const sujet={prenom:i.name.trim()}
  if(!/^[\p{L}\p{M}]+(?:[- ’'‐‑][\p{L}\p{M}]+)*$/u.test(sujet.prenom)||sujet.prenom.length>64)throw Error('Vérifiez le prénom dans Notes.')
  if(i.accord==='m'||i.accord==='f')sujet.pronom=i.accord==='m'?'il':'elle'
  if(i.age?.trim())sujet.age=filtre(i.age)
  if(i.school?.trim())sujet.classe=filtre(i.school)
  const bilan=idsCorps(s,items).map(id=>({id,texte:filtre(s.draft[id].text)})).filter(r=>r.texte)
  const p={task,sujet,bilan,relu:true}
  if(task==='analyse')return p
  requis(finales.includes(task))
  if(task==='projet'){
    if(f.suivi==='non')throw Error('Le suivi est marqué non indiqué.')
    if(!syntheseValide(s))throw Error('Validez la synthèse avant de préparer le projet.')
    Object.assign(p,{suivi:f.suivi,synthese:filtre(s.draft.synthese.text),validee:true})
  }
  p.consigne=filtre(f[task])
  if(f.analyse)p.analyse=validerFiche(f.analyse,new Set(bilan.map(r=>r.id)),contrat,items)
  return p
}
export function construireTexteFin(p,reponse){
  const synth=p.task==='synthese',blocs=synth?reponse?.paragraphes:reponse?.axes
  const cites=new Set(p.bilan.map(r=>r.id))
  const alertes=reponse?.vigilances
  requis(Array.isArray(alertes)&&alertes.length<=60&&alertes.every(a=>rempli(a,3000)))
  if(!Array.isArray(blocs)||!blocs.length)throw Error(alertes[0]||'Les éléments ne suffisent pas. Complétez le bilan ou rédigez à la main.')
  requis(blocs.length<=40)
  const avertissements=[...alertes]
  const chiffres=t=>t.match(/\d+(?:[.,/]\d+)*/g)||[]
  const valeurs=new Set(chiffres(p.bilan.map(r=>r.texte).join(' ')+' '+(p.sujet.age||'')))
  const phrases=blocs.map((x,j)=>{
    if(!rempli(x?.texte,8000)||!Array.isArray(x.sources)||!x.sources.length||!x.sources.every(id=>cites.has(id)))throw Error('Proposition sans source valide. Votre texte est conservé.')
    let texte=x.texte.trim().replace(/^[\s•–*-]+/,'').replace(/\s*\n\s*/g,' ')
    if(!texte||/\[(?:pr[ée]nom|sujet)\]/iu.test(texte))throw Error('Proposition incomplète. Vérifiez le prénom et réessayez.')
    if(chiffres(texte).some(n=>!valeurs.has(n)))avertissements.push((synth?'Paragraphe ':'Axe ')+(j+1)+' · Valeur numérique absente du bilan, à vérifier.')
    if(!synth){
      const besoin=Number.isInteger(x.besoin)&&p.analyse.besoins[x.besoin-1]
      if(!besoin||!x.sources.some(k=>besoin.sources.includes(k)))throw Error('Un axe ne correspond pas à un besoin documenté. Vérifiez la fiche avant de relancer.')
      texte='• '+texte
    }
    return {texte,ids:[...new Set(x.sources)],...(!synth?{besoin:x.besoin}:{})}
  })
  const debut=synth?'':p.suivi==='discuter'?'Si un accompagnement en psychomotricité était retenu, il pourrait s’organiser autour des axes suivants.\n\n':'Un accompagnement en psychomotricité est envisagé. Les séances pourront s’organiser autour des axes suivants.\n\n'
  return {text:debut+phrases.map(x=>x.texte).join('\n\n'),phrases,warnings:[...new Set(avertissements)],mode:'ia',checked:false,edited:false}
}
export function installerFin(s,k,proposition,items){
  const d=s.draft[k]
  s.draft[k]={...proposition,checked:false,fingerprint:empreinteFin(s,k),prev:d?{...d,prev:null}:null}
  if(k==='synthese')invaliderFin(s,'projet')
  s.fin.active=true
  synchroniserFin(s,items)
}
export function textesDuDocument(s,ids){
  return Object.fromEntries(ids.filter(k=>!(k==='projet'&&s.fin?.suivi==='non')&&s.draft[k]?.text.trim())
    .map(k=>[k,s.draft[k].text.trim()]))
}
