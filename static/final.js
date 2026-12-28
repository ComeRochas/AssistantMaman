// Contrats communs au navigateur et au relais. Aucun accès aux autres dossiers.
export const finales=['synthese','projet']
export const indications={discuter:'À discuter',envisage:'Suivi envisagé',non:'Non indiqué'}
export const inexact=()=>{throw Error('Données de fin de bilan incomplètes ou périmées. Vérifiez la relecture.')}
export const requis=x=>{if(!x)inexact()}
export const rempli=(s,max=95000)=>typeof s==='string'&&s.trim().length>0&&s.length<=max
export function validerFiche(a,ids,contrat,items){
  requis(a&&typeof a==='object')
  const fiche={version:2}
  for(const k of Object.keys(contrat.champs)){
    requis(Array.isArray(a[k])&&a[k].length<=60)
    fiche[k]=a[k].map(x=>{
      requis(rempli(x?.texte,5000)&&Array.isArray(x.sources)&&x.sources.length&&x.sources.every(id=>ids.has(id)))
      const r={texte:x.texte,sources:x.sources}
      if(k==='reperes'){
        requis(contrat.natures.includes(x.nature)&&contrat.categories.includes(x.categorie))
        r.nature=x.nature;r.categorie=x.categorie
      }
      if(contrat.arguments.includes(k)){
        requis(rempli(x.appuis,3000)&&typeof x.limites==='string'&&x.limites.length<=3000)
        r.appuis=x.appuis;r.limites=x.limites
      }
      if(k==='echos')requis(r.sources.some(id=>items[id].anamnese)&&r.sources.some(id=>!items[id].anamnese&&!['motif','soins','orientations'].includes(id)))
      return r
    })
  }
  for(const k of ['themes','vigilances']){
    requis(Array.isArray(a[k])&&a[k].length<=60&&a[k].every(t=>rempli(t,3000)))
    if(k==='themes')requis(a[k].every(t=>contrat.themes.includes(t)))
    fiche[k]=a[k]
  }
  return fiche
}
export function construireFin(p,items,contrat){
  const t=p.task,s=p.sujet
  requis(p.confirmed===true&&p.relu===true&&Object.hasOwn(contrat.schemas,t))
  requis(rempli(s?.prenom,64)&&/^[\p{L}\p{M}]+(?:[- ’'‐‑][\p{L}\p{M}]+)*$/u.test(s.prenom)&&[undefined,'il','elle'].includes(s.pronom))
  const sujet={prenom:s.prenom}
  for(const k of ['pronom','age','classe'])if(s[k]!==undefined){requis(rempli(s[k],80));sujet[k]=s[k]}
  const ids=new Set()
  requis(Array.isArray(p.bilan)&&p.bilan.length)
  const bilan=p.bilan.map(r=>{
    requis(typeof r?.id==='string'&&Object.hasOwn(items,r.id)&&!finales.includes(r.id)&&!ids.has(r.id)&&rempli(r.texte))
    ids.add(r.id)
    return {id:r.id,rubrique:items[r.id].label,texte:r.texte}
  })
  requis(bilan.reduce((n,r)=>n+r.texte.length,0)<=180000)
  const input={sujet,bilan}
  if(t!=='analyse'){
    const analyse=validerFiche(p.analyse,ids,contrat,items)
    requis(analyse.reperes.length&&typeof p.consigne==='string'&&p.consigne.length<=8000)
    const poids=ex=>2*analyse.themes.slice(0,4).reduce((n,m,i)=>n+(ex.themes.includes(m)?5-i:0),0)+
      (ex.regards||[]).filter(k=>analyse[k]?.length).length
    const exemples_de_style=[...contrat.exemples].sort((a,b)=>poids(b)-poids(a)).slice(0,t==='synthese'?3:2).map(ex=>ex[t])
    Object.assign(input,{analyse,consigne:p.consigne,exemples_de_style})
    if(t==='projet'){
      requis(p.validee===true&&rempli(p.synthese)&&['discuter','envisage'].includes(p.suivi)&&analyse.besoins.length)
      Object.assign(input,{synthese_validee:p.synthese,suivi:p.suivi})
    }
  }
  // Restreindre les références au seul corps relu, sans modifier le schéma partagé.
  const schema=JSON.parse(JSON.stringify(contrat.schemas[t]))
  for(const entry of Object.values(schema.properties)){
    const sources=entry.items?.properties?.sources
    if(sources)sources.items={type:'string',enum:[...ids]}
  }
  return {input,instructions:contrat.instructions[t],schema}
}
