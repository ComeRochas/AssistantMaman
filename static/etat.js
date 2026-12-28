// Ne conserver une correction que pour le même extrait de la même source.
export const empreinte=rows=>JSON.stringify(rows.map(r=>[r.source,r.text]))
export function fusion(state,rows,force=false){
  const key=r=>JSON.stringify([r.source,r.parentQuote||r.quote])
  const index=new Map()
  for(const old of state.rows){
    if(old.source===5)continue
    const k=key(old)
    if(!index.has(k))index.set(k,[])
    const queue=index.get(k)
    const paquet=queue.at(-1)
    if(old.splitKey&&paquet&&paquet[0].splitKey===old.splitKey)paquet.push(old)
    else queue.push([old])
  }
  const next=[]
  for(const r of rows){
    // Même un extrait non retouché occupe sa place parmi les doublons.
    const occurrence=index.get(key(r))?.shift()
    const same=force&&!occurrence?.[0].touched?undefined:occurrence
    if(same?.[0]?.splitKey&&(!r.issue||r.issue===same[0].parentIssue)){
      next.push(...same)
    }else if(same&&(same[0].issue===r.issue||(!r.issue&&same[0].touched))){
      const old=same[0]
      const origine=old.source===1?{initialQuote:old.initialQuote,ajout:old.ajout}:{}
      next.push({...r,...origine,section:old.section,text:old.text,touched:old.touched,id:old.id})
    }else next.push({...r,id:'r'+(++state.seq)})
  }
  return [...next,...state.rows.filter(f=>f.source===5)]
}
export function scission(state,r,position){
  const textes=[r.text.slice(0,position).trim(),r.text.slice(position).trim()]
  if(textes.some(t=>!t))throw Error('Sélectionnez une séparation entre deux mots.')
  return textes.map(t=>({...r,id:'r'+(++state.seq),text:t,parentQuote:r.parentQuote||r.quote,
    parentIssue:r.parentIssue??r.issue,splitKey:r.splitKey||r.id,quote:t,section:'revoir',
    issue:'Extrait scindé',touched:true}))
}

// Permettre une correction de frontière uniquement entre deux citations voisines non réécrites.
export function citationsVoisines(state,r){
  const i=state.rows.indexOf(r),b=state.rows[i+1]
  if(i<0||!b||state.sortMode!=='ia'||r.source>=5||r.source!==b.source||
    [r,b].some(x=>x.text!==x.quote||x.section==='ignore'||x.splitKey||!x.quote))return null
  const raw=state.blocks[r.source]
  let start=0
  for(const x of state.rows.slice(0,i)){
    if(x.source!==r.source)continue
    const pos=raw.indexOf(x.quote,start)
    if(pos<0)return null
    start=pos+x.quote.length
  }
  const a=raw.indexOf(r.quote,start)
  if(a<0)return null
  const fin=a+r.quote.length,c=raw.indexOf(b.quote,fin)
  if(c<fin||/[^•\s]/u.test(raw.slice(fin,c)))return null
  return {text:raw.slice(a,c+b.quote.length),next:b}
}
export function corrigerLimite(state,r,position=null){
  const pair=citationsVoisines(state,r)
  if(!pair)throw Error('Les extraits ne sont plus voisins.')
  const base={source:r.source,unit:r.unit,section:'revoir',issue:'Découpage corrigé',touched:true}
  const parties=position===null?[pair.text]:[pair.text.slice(0,position).replace(/[•\s]+$/u,''),pair.text.slice(position).replace(/^[•\s]+/u,'')]
  if(parties.some(x=>!x)||position!==null&&!/[•\s]/u.test(pair.text.slice(position-1,position+1)))throw Error('Placez le curseur entre deux mots.')
  const voisins=[r,pair.next]
  const rows=parties.map((text,i)=>({...base,quote:text,text,id:'r'+(++state.seq),
    suggested:parties.length===1&&r.suggested!==pair.next.suggested?'revoir':voisins[i].suggested}))
  state.rows.splice(state.rows.indexOf(r),2,...rows)
  return rows
}

// Les lignes sont conservées dans l’ordre des sources, quelle que soit la vue affichée.
// Rechercher chaque occurrence dans cet ordre pour distinguer deux citations identiques.
function positionParent(s,r){
  const brut=s.blocks[1]
  let curseur=0
  for(const x of s.rows){
    if(x.source!==1)continue
    const ancre=Number.isInteger(x.anaDebut)&&x.anaDebut>=curseur&&brut.startsWith(x.quote,x.anaDebut)
    const debut=ancre?x.anaDebut:brut.indexOf(x.quote,curseur)
    if(debut<0)break
    if(x===r)return debut
    curseur=debut+x.quote.length
  }
  throw Error('Extrait introuvable dans l’anamnèse. Vérifiez le bloc dans Notes.')
}
function actualiserParent(s,texte){
  if(s.classified&&s.classified[1]!==s.blocks[1])throw Error('Actualisez le classement des notes avant de modifier l’anamnèse.')
  if(s.blocks.reduce((n,t,i)=>n+(i===1?texte:t).length,0)>95000)throw Error('Le dossier dépasse 95 000 caractères.')
  s.blocks[1]=texte
  if(s.classified)s.classified[1]=texte
}
export function modifierObservation(s,r,texte){
  if(!s.rows.includes(r))throw Error('Observation introuvable.')
  if(r.source===1){
    const brut=s.blocks[1],a=positionParent(s,r),fin=a+r.quote.length
    const delta=texte.length-r.quote.length
    actualiserParent(s,brut.slice(0,a)+texte+brut.slice(fin))
    r.initialQuote??=r.quote
    r.anaDebut=a
    for(const x of s.rows.slice(s.rows.indexOf(r)+1)){
      if(x.source===1&&Number.isInteger(x.anaDebut))x.anaDebut+=delta
    }
    r.quote=texte
    // Les anciennes citations parentes ne représentent plus le passage corrigé.
    if(r.splitKey){
      const cle=r.splitKey
      for(const x of s.rows.filter(y=>y.splitKey===cle)){
        delete x.splitKey;delete x.parentQuote;delete x.parentIssue
      }
    }
  }
  r.text=texte
  r.touched=true
}
export function ajouterObservation(s,rubrique,valeur){
  const text=valeur.trim()
  if(!text||!rubrique?.id)throw Error('Choisissez une rubrique et saisissez un texte.')
  const source=rubrique.anamnese?1:5
  const row={section:rubrique.id,source,quote:text,text,issue:'',suggested:rubrique.id,touched:true,ajout:true}
  if(source===1){
    const bloc=s.blocks[1]
    const debut=bloc+(bloc&&!bloc.endsWith('\n')?'\n':'')+(s.sortMode==='reprise'?rubrique.label+' : ':'• ')
    row.anaDebut=debut.length
    actualiserParent(s,debut+text)
  }
  row.id='r'+(++s.seq)
  s.rows.push(row)
  return row
}
export function memoriserClassement(s){
  return JSON.stringify({rows:s.rows,anamnese:s.blocks[1],classe:s.classified?.[1]})
}
export function retablirClassement(s,precedent){
  const copie=JSON.parse(precedent)
  s.rows=copie.rows
  s.blocks[1]=copie.anamnese
  if(s.classified)s.classified[1]=copie.classe
}

// Les extraits sont déjà en ordre de lecture dans chaque bloc, y compris les
// doublons, les scissions et les corrections. Ne pas les retrier par catégorie.
export function parSource(rows){
  return [1,0,2,3,4,5].map(source=>({source,rows:rows.filter(r=>r.source===source)})).filter(lot=>lot.rows.length)
}

// Avant validation d’un ancien dossier, réunir les deux rubriques. Conserver
// les textes obsolètes dans les archives, jamais dans l’export.
export function migrerLangage(s){
  if(!s?.draft||!Array.isArray(s.rows))return
  const domaines=['developpement','langage']
  const avant=domaines.map(k=>({k,fs:s.rows.filter(r=>r?.section===k),d:s.draft[k]}))
  const archiver=t=>{
    if(!t)return
    s.archives??={}
    s.archives.developpement=[...new Set([s.archives.developpement,t].filter(Boolean))].join('\n')
  }
  if(s.archives?.langage!==undefined){archiver(s.archives.langage);delete s.archives.langage}
  for(const r of s.rows){
    if(!r)continue
    for(const k of ['section','suggested','originalSection'])if(r[k]==='langage')r[k]='developpement'
    if(/hors anamn[eè]se|revenez aux notes pour modifier l.anamn[eè]se/i.test(r.issue||''))r.issue=''
  }
  if(!avant[1].fs.length&&!avant[1].d)return
  const fs=s.rows.filter(r=>r?.section==='developpement'),versions=avant.filter(x=>x.d)
  delete s.draft.langage
  if(!versions.length)return
  const valide=fs.length&&fs.every(r=>r.source===1&&r.text===r.quote&&s.blocks?.[1]?.includes(r.text))&&
    avant.every(({d,fs})=>d?fs.length&&d.fingerprint===empreinte(fs)&&!d.error:!fs.length)
  if(!valide){
    for(const {d} of versions)archiver(d.text)
    delete s.draft.developpement
    return
  }
  const anciens=versions.map(x=>x.d)
  const fusionner=ds=>({text:ds.map(d=>d.text).filter(Boolean).join('\n'),edited:true,checked:false,
    fingerprint:empreinte(fs),phrases:[],mode:'manuel',warnings:[...new Set(['Le développement et le langage ont été réunis. Relisez le paragraphe.',...ds.flatMap(d=>d.warnings||[])])]})
  const d=fusionner(anciens)
  if(anciens.some(x=>x.prev))d.prev=fusionner(anciens.map(x=>x.prev||x))
  s.draft.developpement=d
}

// Les anciens textes de synthèse par domaine restent consultables hors du rapport.
export function migrerPlan9(s){
  if(!s?.draft||!Array.isArray(s.rows))return
  const retire=k=>/^retenir_(tonus|corps|global|fin|espace|temps)$/.test(k)
  const archives=new Set([s.archivesPlan].filter(Boolean))
  const conserver=t=>{if(typeof t==='string'&&t.trim())archives.add(t)}
  for(const stockage of [s.draft,s.archives]){
    if(!stockage)continue
    for(const k of Object.keys(stockage))if(retire(k)){
      const d=stockage[k]
      conserver(typeof d==='string'?d:d?.text);conserver(d?.prev?.text)
      delete stockage[k]
    }
  }
  const anciens=['posture','reflexes'].map(k=>({d:s.draft[k],fs:s.rows.filter(r=>r?.section===k)}))
  s.rows=s.rows.filter(r=>{
    if(!r)return true
    if(retire(r.section)||(r.section==='revoir'&&retire(r.suggested))){conserver(r.text);return false}
    for(const k of ['section','suggested','originalSection']){
      if(r[k]==='reflexes')r[k]='posture'
      if(retire(r[k]))r[k]='revoir'
    }
    return true
  })
  if(s.archives?.reflexes){conserver(s.archives.reflexes);delete s.archives.reflexes}
  if(anciens[1].fs.length||anciens[1].d){
    const actuels=anciens.filter(({d})=>d)
    delete s.draft.reflexes
    const texte=actuels.map(({d})=>d.text).filter(Boolean).join('\n\n')
    const fs=s.rows.filter(r=>r.section==='posture')
    if(actuels.length&&anciens.every(({d,fs})=>d?!d.error&&d.fingerprint===empreinte(fs):!fs.length)){
      const fusionner=versions=>({text:versions.map(d=>d.text).filter(Boolean).join('\n\n'),checked:false,
        edited:true,mode:'manuel',phrases:[],fingerprint:empreinte(fs),warnings:['Les observations de posture et les réflexes ont été réunis. Relisez le texte.']})
      s.draft.posture=fusionner(actuels.map(({d})=>d))
      if(actuels.some(({d})=>d.prev))s.draft.posture.prev=fusionner(actuels.map(({d})=>d.prev||d))
    }else if(actuels.length){
      conserver(texte)
      delete s.draft.posture
    }
  }
  if(archives.size)s.archivesPlan=[...archives].join('\n\n')
  // Les fiches de l’ancienne génération ne doivent pas être réutilisées comme analyse intégrative.
  if(s.fin?.analyse&&s.fin.analyse.version!==2)delete s.fin.analyse
}

export function rubriquesARediger(s,items,recalcul){
  return Object.keys(items).filter(id=>s.rows.some(r=>r.section===id)&&(!s.draft[id]||recalcul&&!items[id].manual))
}
export function remplacerBrouillon(s,k,suite){
  const precedent=s.draft[k]
  if(precedent){
    if(suite.error){
      s.draft[k]={...precedent,checked:false,error:suite.error}
      return
    }
    suite.prev={...precedent,prev:null}
  }
  s.draft[k]=suite
}
