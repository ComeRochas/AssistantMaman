import {modeleWord} from './modele.js'
import {sansAnnexe} from './annexe.js'
// Les repères ne contiennent ni valeurs d'exemple ni contenu clinique.
// Lire la hiérarchie AVANT d'appliquer un tri sémantique à des lignes isolées.
const formeCabinet=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/œ/g,'oe').replace(/[^a-z0-9]+/g,' ').trim()
export const nomsCabinet={
  motif:'Motif de la demande',soins:'Autres bilans et soins',famille:'Environnement familial',
  naissance:'La grossesse et la naissance',alimentation:'Alimentation',sommeil:'Sommeil',sante:'Santé',
  developpement:'Développement psychomoteur',proprete:'Maîtrise sphinctérienne',
  sensoriel:'Sensoriel',garde:'Mode de garde',ecole:'Scolarité',social:'Habiletés sociales',
  loisirs:'Activités extra-scolaires',autonomie:'Autonomie, vie quotidienne',jeumaison:'Jeu à la maison',
  emotions:'Expression et régulation émotionnelle',posture:'OBSERVATION DE L’ORGANISATION POSTURALE',
  fond:'TONUS DE FOND',soutien:'TONUS DE SOUTIEN',action:'TONUS D’ACTION',corps:'CONNAISSANCE DES PARTIES DU CORPS',
  dessin:'DESSIN DU CORPS',dynamique:'COORDINATIONS MOTRICES GLOBALES DYNAMIQUES',
  statique:'EQUILIBRE STATIQUE',ballon:'COORDINATIONS VISUO-MOTRICES',dissociation:'DISSOCIATIONS MOTRICES',
  oculo:'COORDINATIONS OCULO-MANUELLES',graphisme:'GRAPHISME et ECRITURE'
}
export const groupesCabinet={
  entretien:'OBSERVATIONS TRANSVERSALES AU COURS DU BILAN',
  fond:'REGULATION TONIQUE et POSTURALE',corps:'INTEGRATION du SCHEMA CORPOREL',
  posture:'COMPETENCES POSTURO-MOTRICES – COORDINATIONS GLOBALES',
  dexterite:'HABILETES OCULO-MANUELLES - MOTRICITE FINE',lateralite:'LATERALITE',
  espace:'ORGANISATION SPATIALE',temps:'ORGANISATION TEMPORELLE',
  synthese:'SYNTHESE et HYPOTHESES de COMPREHENSION',projet:'PROJET DE SOIN PSYCHOMOTEUR'
}
export function planCabinet(plan){
  const copie=plan.map(g=>({...g,items:g.items.map(r=>({...r}))}))
  for(const g of copie)g.items=g.items.filter(r=>r.id!=='langage')
  const pour=id=>copie.find(g=>g.items.some(r=>r.id===id))
  const mot=pour('dynamique'),pose=pour('posture'),ana=pour('famille')
  // Les anciens plans plaçaient parfois la posture avant le tonus.
  if(mot&&pose&&mot!==pose){
    mot.items.unshift(pose.items.find(r=>r.id==='posture'))
    pose.items=pose.items.filter(r=>r.id!=='posture')
  }
  const ordre=Object.keys(nomsCabinet)
  if(ana)ana.items.sort((a,b)=>ordre.indexOf(a.id)-ordre.indexOf(b.id))
  for(const g of copie){
    const nom=modeleWord.groupes[g.items[0]?.id]||groupesCabinet[g.items[0]?.id]
    if(nom)g.title=nom
  }
  return copie.filter(g=>g.items.length)
}
const communes={regulationtoniqueetposturale:'fond',competencesposturomotricescoordinationsglobales:'posture',
  grossesseetnaissance:'naissance',santegenerale:'sante',expressionemotionnelle:'emotions',
  activitesextrascolaires:'loisirs',relationsaveclespairs:'social',maitrisesphincterienne:'proprete',
  observationsdurantlentretien:'entretien',aucoursdesepreuves:'passation',
  soins:'soins',motif:'motif',dessindubonhomme:'dessin',organisationposturale:'posture',
  coordinationoculomanuelle:'oculo',motricitefine:'dexterite',motriciteglobale:'dynamique',
  synthese:'synthese',autonomieetviequotidienne:'autonomie',acquisitiondelaproprete:'proprete'}
const texteNet=t=>t.replace(/\s+/gu,' ').trim()
const logique=(lignes)=>{
  const parties=[]
  for(const s of lignes){
    const prev=parties.at(-1)
    if(!prev||!s||/[.!?…]\s*$/.test(prev)||/^[•–-]\s/.test(s)||/^\p{Lu}{3,}/u.test(s))parties.push(s)
    else parties[parties.length-1]=prev+'\n'+s
  }
  return parties.map(s=>s.trim()).filter(Boolean)
}
export function analyserBilan(blocks,rubriques){
  const rows=[],meta={defs:{},intro:'',nombre:0}
  const index=new Map()
  const cle=s=>formeCabinet(s).replaceAll(' ','')
  for(const r of Object.values(rubriques))if(!r.id.startsWith('retenir_'))index.set(cle(r.label),r.id)
  for(const [k,s] of [...Object.entries(groupesCabinet),...Object.entries(nomsCabinet)])index.set(cle(s),k)
  for(const [k,t] of [...Object.entries(modeleWord.groupes),...Object.entries(modeleWord.titres)])index.set(cle(t),k)
  for(const [s,k] of Object.entries(communes))index.set(s,k)
  // Un intertitre de groupe seul ne doit pas créer de contenu ni doubler son sous-titre.
  index.set('langage','developpement')
  index.set('developpementdulangage','developpement')
  index.set('principesdubilanpsychomoteur','noticeImportee')
  index.set('epreuvesutilisespourcebilan','noticeImportee')
  index.set('epreuvesutiliseespourcebilan','noticeImportee')
  function ajouter(text,id,source,issue='',role='corps'){
    const brut=text.trim()
    if(!brut)return
    if(!Object.hasOwn(rubriques,id)||(rubriques[id].anamnese&&source!==1))id='revoir'
    if(source===4)issue='Trame à confirmer'
    if(/[?]|_{2,}|\.{3}|\b(?:à vérifier|à confirmer|ou non|à compléter|prénom)\b/i.test(brut))issue='Extrait à vérifier'
    if(id==='revoir'&&!issue)issue='Classement à préciser'
    if(rubriques[id]?.manual||id.startsWith('retenir_'))issue='Texte de la praticienne à confirmer'
    const unit=rows.length+1
    rows.push({id:'n'+unit,unit,text:brut,quote:brut,source,issue,role,section:issue?'revoir':id,suggested:id,originalSection:id})
  }
  blocks.forEach((b,source)=>{
    b=sansAnnexe(b)
    if(!b.trim())return
    const lignes=b.split(/\r?\n/),segs=[]
    let segment={k:null,lines:[]}
    let recap='revoir'
    const resumes={fond:'tonus',corps:'corps',posture:'global',dexterite:'fin',espace:'espace',temps:'temps'}
    const fin=()=>{if(segment.lines.length||segment.titre)segs.push(segment)}
    for(const ligne of lignes){
      const t=ligne.trim(),pos=t.indexOf(':'),debut=pos>=0?t.slice(0,pos):t
      const retient=cle(debut)==='cequelonretient'
      const rubrique=retient?recap:cle(debut)==='anamnese'?'intro':index.get(cle(debut))
      if(!retient&&rubrique){
        const g=Object.keys(modeleWord.groupes).find(k=>cle(modeleWord.groupes[k])===cle(debut))
        if(g)recap=resumes[g]?'retenir_'+resumes[g]:'revoir'
        else if(rubrique!=='orientation'&&rubrique!=='rythme'){
          const blocs={tonus:'fond soutien action',corps:'corps dessin puzzle imitation postures gnosies',global:'posture dynamique statique ballon dissociation reflexes',fin:'dexterite oculo graphisme habillage bucco',espace:'espace',temps:'temps'}
          const d=Object.keys(blocs).find(o=>blocs[o].split(' ').includes(rubrique))
          recap=d?'retenir_'+d:'revoir'
        }
      }
      const majuscules=/^[\p{Lu}]{3}/u.test(t)
      if(rubrique&&(retient||pos>=0||majuscules||rubrique==='intro'||rubriques[rubrique]?.anamnese)){
        fin();segment={k:rubrique,titre:debut.trim(),lines:[],colon:pos>=0}
        if(pos>=0&&t.slice(pos+1).trim())segment.lines.push(ligne.slice(ligne.indexOf(':')+1))
        meta.nombre++
      }else segment.lines.push(ligne)
    }
    fin()
    for(const seg of segs){
      let id=seg.k
      const parts=logique(seg.lines)
      if(!id){for(const x of parts)ajouter(x,'revoir',source);continue}
      if(id==='intro'){
        if(source===1&&parts.length&&/entretien/i.test(parts[0])&&parts[0].endsWith(':')){
          meta.intro=texteNet(parts.shift())
        }
        for(const x of parts)ajouter(x,'revoir',source)
        continue
      }
      if(parts[0]&&modeleWord.defs[id]&&cle(parts[0])===cle(modeleWord.defs[id]))meta.defs[id]=texteNet(parts.shift())
      const def=parts[0]&&/^(c.est l.etat |il correspond |capacite |aptitude |ensemble des? |coordination de la motricite )/.test(formeCabinet(parts[0]))
      if(def&&source!==4&&['fond','soutien','action','dynamique','statique','ballon','dissociation','oculo','lateralite','temps','espace'].includes(id)){
        meta.defs[id]=texteNet(parts.shift())
      }
      for(const x of parts){
        const t=formeCabinet(x)
        if(id==='entretien'&&/^(tout au long de la passation|durant (?:la passation|le bilan)|au cours (?:des epreuves|de la passation)|pendant les epreuves)/.test(t))id='passation'
        if(id==='developpement'&&/^(?:l acquisition de la proprete|la proprete|la maitrise sphincterienne)/.test(t))id='proprete'
        if(id==='autonomie'&&/^(?:dans ses temps de jeux?|en jeu libre|a la maison (?:il|elle) joue)/.test(t))id='jeumaison'
        if(id==='temps'&&/rythm|metronome|frappes/.test(t))id='rythme'
        ajouter(x,id,source)
      }
    }
  })
  return {rows,meta,detecte:meta.nombre>=2&&rows.length>0}
}
export function texteConserve(fs){
  const phrases=fs.map(f=>({ids:[f.id],texte:texteNet(f.text)}))
  return {text:assemblerTexte(phrases,fs),phrases,warnings:[],mode:'reprise'}
}

// Un retour en fin de ligne copié d’un PDF peut couper un paragraphe en deux.
// La citation reste inchangée, seules les séparations de l’édition évoluent.
export function assemblerTexte(phrases,fs){
  const sources=new Map(fs.map(f=>[f.id,f.text.trim()]))
  return phrases.map((q,i)=>{
    if(!i)return q.texte.trim()
    const avant=phrases[i-1].ids[0],source=sources.get(avant)||''
    const lignePleine=!source.includes('\n')&&source.length>=108&&source.length<=130&&!/^[•–-]/.test(q.texte)
    return (avant===q.ids[0]||lignePleine?' ':'\n')+q.texte.trim()
  }).join('')
}
