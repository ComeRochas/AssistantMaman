// Le mode sans IA, l'export et la minimisation sont entièrement exécutés dans cet onglet.
const wr=WEBREGLES, origines=[...WEBPLAN.sources,'Ajout de la praticienne']
const norm=t=>t.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('œ','oe').replaceAll('’',"'")
const indicateurs=Object.entries(wr.indices).map(([k,re])=>[k,new RegExp(re)])
const indiceReflexe=new RegExp(wr.reflexes)
const indicesLangage=new RegExp(wr.langue),suiviCourant=new RegExp(wr.suivi),risque=new RegExp(wr.risk),reserve=new RegExp(wr.protege),pref=new RegExp(wr.pref),absent=new RegExp(wr.absent)
async function demarrer(){
  if(!HORS_LIGNE){
    const res=await fetch('/api/config',{cache:'no-store'})
    if(res.ok){const {ready,cabinet,espace}=await res.json();Object.assign(WEBPLAN,{ready:ready===true,cabinet,espace})}
  }
  return WEBPLAN
}
// En classement, le masquage conserve un repère par mot, y compris pour un alias composé.
function masquerWeb(texte,prive={},positions=false){
  const rep=[...((positions&&prive.prenomDirect?'':prive.name||'')+' '+(prive.surname||'')).matchAll(/[\p{L}\d’_-]{2,}/gu)].map(x=>x[0])
  rep.push(...(prive.mask||'').split('\n').map(x=>x.trim()).filter(Boolean))
  const cacher=val=>match=>positions?match.replace(/\S+/gu,val):val
  for(const x of rep.sort((a,b)=>b.length-a.length)){
    const mot=positions?x.replace(/[•\s]+/gu,' ').trim():x
    if(mot)texte=texte.replace(new RegExp('(?<![\\p{L}\\d])'+mot.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\p{L}\\d])','giu'),cacher('[PERSONNE]'))
  }
  return texte.replace(/\S+@\S+\.\S+/g,cacher('[COURRIEL]')).replace(/(?<!\d)(?:\+33\s?|0)[1-9](?:[ .-]?\d{2}){4}(?!\d)/g,cacher('[TÉLÉPHONE]')).replace(/(?<!\d)\d{1,2}[./-]\d{1,2}[./-](?:\d{4}|\d{2})(?!\d)/g,cacher('[DATE]'))
}
function unites(blocs,documents=false){
  const u=[]
  if(blocs.join('').length>95000)throw Error('Le dossier dépasse 95 000 caractères.')
  blocs.forEach((b,source)=>{
    b=sansAnnexe(b)
    // Aucune coupure en mode IA. Le mode de secours hors ligne reste ponctuation + lexique.
    const fragments=documents?[b]:b.split(/(?<=[;!?…])\s+|(?<=\.)\s+(?=[A-ZÀ-ÜŒ0-9])|[•]+/)
    for(const text of fragments.map(x=>x.trim()).filter(x=>/[^•\s]/u.test(x)))
      u.push({source,text,id:u.length+1})
  })
  if(!u.length)throw Error('Saisissez quelques observations.')
  return u
}
function documentWeb(u,p){
  const texte=masquerWeb(u.text.replace(/[•\s]+/gu,' ').trim(),p.private,true)
  return {id:u.id,origine:origines[u.source],texte}
}
function textePourEcrire(s,p){
  if(p.private?.name?.trim()){
    const prenom=p.private.name.trim().replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
    s=s.replace(new RegExp('(?<![\\p{L}\\d])'+prenom+'(?![\\p{L}\\d])','giu'),'[SUJET]')
  }
  const masque=masquerWeb(s,p.private)
  return masque.replaceAll('[SUJET]',()=>sujetWeb(p.private).prenom||'[SUJET]')
}
function donner(u,p){
  return {id:u.id,origine:origines[u.source],texte:textePourEcrire(u.text,p)}
}
function deposerPrenom(t,nom){
  const prenom=nom?.trim()||''
  t=t.replaceAll('[SUJET]',()=>prenom||'l’enfant')
  if(!/^[aeiouœæ]/iu.test(prenom.normalize('NFD')))return t
  const nomEchappe=prenom.replace(/[.*+?^\x24{}()|[\]\\]/g,'\\$&')
  const avant=new RegExp("(?<![\\p{L}\\d])(de|que|lorsque|puisque|quoique|jusque|parce que)\\s+(?="+nomEchappe+"(?![\\p{L}\\d]))","giu")
  return t.replace(avant,(_,mot)=>mot.slice(0,-1)+'’')
}
function styleDirect(t){
  const direct=t.replace(/^\s*(?:d[’']après|selon) les éléments recueillis\s*[,.:–—]\s*/iu,'')
  return direct&&direct!==t?direct.charAt(0).toUpperCase()+direct.slice(1):t
}
// Écarter une copie de la version déjà affichée, même si les espaces ou la ponctuation diffèrent.
function choisirVersion(resultat,actuel,nom,ids){
  const cle=t=>deposerPrenom(styleDirect(t),nom).toLowerCase().replace(/[^\p{L}\d]/gu,'')
  const avant=cle(actuel)
  const valides=[resultat.phrases,resultat.alternative].filter(tab=>Array.isArray(tab)&&tab.length&&
    tab.every(q=>typeof q?.texte==='string'&&q.texte.trim()&&Array.isArray(q.ids)&&q.ids.length&&q.ids.every(i=>ids.has(i)))&&
    cle(tab.map(q=>q.texte).join(' '))!==avant)
  if(!valides.length)throw Error('Aucune reformulation différente et sourcée n’a été proposée.')
  const couverts=tab=>new Set(tab.flatMap(q=>q.ids)).size
  return valides.sort((a,b)=>couverts(b)-couverts(a))[0]
}
function contenuWeb(k,fs,p){
  if(!Object.hasOwn(rubriques,k)||!fs.length)throw Error('Rubrique sans observation.')
  for(const f of fs){
    if(f.section!==k||!f.text.trim()||!permis(k,f.source)||!origines[f.source]||
       (rubriques[k].anamnese&&(!p.anamnese?.includes(f.text)||f.text!==f.quote)))
      throw Error('Vérifiez les sources de la rubrique dans le classement.')
  }
  return fs.map(f=>donner(f,p))
}
async function envoyerIA(objet,signal){
  if(HORS_LIGNE||!config.ready||!objet.confirmed)throw Error('Envoi non autorisé.')
  const res=await fetch('/api/ia',{signal,method:'POST',headers:{'X-Plume':'v2','Content-Type':'application/json'},body:JSON.stringify(objet)})
  const out=await res.json()
  if(!res.ok)throw Object.assign(Error(out.error||'Erreur du service.'),{status:res.status})
  return out
}
function repereWeb(text,source){
  const t=norm(text),hits=new Set(indicateurs.filter(([,re])=>re.test(t)).map(([k])=>k))
  if(indiceReflexe.test(t))return 'posture'
  if(indicesLangage.test(t)&&(source===1||/premiers? mots?|premieres? phrases?|a parle (?:a|vers) \d/.test(t))&&!['motif','soins','entretien'].some(id=>hits.has(id))){
    hits.delete('communication');hits.add('developpement')
  }
  if(hits.has('proprete')&&!/sommeil|endorm|reveille/.test(t))hits.delete('sommeil')
  if(hits.has('habillage')&&(/maison|parents/.test(t)||source===1)&&!t.includes('seance')){hits.delete('habillage');hits.add('autonomie')}
  if(hits.has('graphisme')&&hits.has('dessin')&&/tenue|crayon|prise/.test(t))return 'revoir'
  if(hits.has('action'))hits.delete('bucco')
  if(hits.has('dynamique')&&hits.has('statique')&&!t.includes('saut'))return 'revoir'
  if([...hits].filter(k=>!['passation','famille','sensoriel','posture','emotions','ecole'].includes(k)).length>1&&/\bet (?:a |en |la |le )/.test(t))return 'revoir'
  for(const k of wr.priorites.flat())if(hits.has(k))return k
  if(hits.size>1)hits.delete('passation')
  return hits.size===1?[...hits][0]:'revoir'
}
function segmentsWeb(u){
  const parts=[]
  let start=0
  const dec=x=>risque.test(norm(x))?'revoir':repereWeb(x,u.source)
  for(const m of u.text.matchAll(/,\s+|\s+[—–]\s+|\s+(?=et (?:ensuite|en s[ée]ance|pour le|[àa] la maison)\b)/gi)){
    const a=u.text.slice(start,m.index).trim(),b=u.text.slice(m.index+m[0].length).split(/,\s+/)[0].trim()
    if(dec(a)===dec(b)||dec(b)==='revoir'||(dec(a)==='revoir'&&!risque.test(norm(a)))||a.split(/\s+/).length<2||b.split(/\s+/).length<2)continue
    if(/^(avec|malgre|sans|sauf|a condition|notamment|surtout|par exemple|si |mais avec)/.test(norm(b)))continue
    if(/^(pendant|durant|sur le plan|a la maison|en seance|au cours|lors de)/.test(norm(a))&&a.split(/\s+/).length<5)continue
    parts.push(a);start=m.index+m[0].length
  }
  parts.push(u.text.slice(start).trim())
  return parts.map(extrait=>({extrait,statut:'fait',rubrique:repereWeb(extrait,u.source)}))
}
// Les indices sont inclusifs, commencent à 1 et portent sur les mots, jamais sur les lignes.
function plagesWeb(u,rs){
  const mots=[...u.text.matchAll(/[^•\s]+/gu)]
  const lire=(a,b)=>u.text.slice(mots[a-1].index,mots[b-1].index+mots[b-1][0].length)
  const erreur={statut:'limites',rubrique:'revoir'}
  const complet=()=>[[lire(1,mots.length),erreur]]
  const plages=[]
  let pos=1
  for(const r of rs){
    if(!Number.isInteger(r.debut)||!Number.isInteger(r.fin)||r.debut<pos||r.fin<r.debut||r.fin>mots.length)return complet()
    // Préserver les mots oubliés avec leur contexte, sans les valider automatiquement.
    if(r.debut!==pos){
      if(!plages.length)plages.push({debut:1,fin:r.fin,...erreur})
      else Object.assign(plages.at(-1),{fin:r.debut-1,...erreur})
    }
    if(!plages.length||plages.at(-1).fin<r.debut)plages.push({...r})
    pos=r.fin+1
  }
  if(!plages.length)return complet()
  if(pos<=mots.length)Object.assign(plages.at(-1),{fin:mots.length,...erreur})
  const morceaux=[]
  for(const r of plages){
    const t=lire(r.debut,r.fin),avant=morceaux.at(-1)
    if(avant&&precisionLiee(avant[0],t)){
      avant[0]=lire(avant[1].debut,r.fin)
      avant[1].fin=r.fin
      if(avant[1].rubrique!==r.rubrique||r.statut!=='fait')avant[1].statut='limites'
    }else morceaux.push([t,r])
  }
  return morceaux
}
function precisionLiee(avant,t){
  const n=norm(t).trim()
  return /^(?:[.,!?…;:)\]]+$|\([^()]*\)[.,;!?]?$|\[[^\[\]]*\][.,;!?]?$)/u.test(n)||
    /^(?:(?:ce qui (?:est|semble) )?(?:habituel|normal|attendu|classique|frequent|adapte|coherent|courant)e?s? (?:a|pour|vu|compte tenu de) (?:cet |son |l[' ]|leur )?age\b|(?:ce qui|notamment|en particulier|c'est.a.dire)\b)/.test(n)||
    (avant.match(/\(/g)||[]).length>(avant.match(/\)/g)||[]).length
}
function verifierWeb(quote,src,r,contexte){
  quote=quote.replace(/[•\s]+/gu,' ').trim()
  const t=norm(quote),local=repereWeb(quote,src)
  let k=Object.hasOwn(rubriques,r.rubrique)?r.rubrique:'revoir',statut=r.statut,issue=''
  if(r.rubrique==='reflexes'||indiceReflexe.test(t)&&!rubriques[k]?.manual)k='posture'
  if(src===1&&(r.rubrique==='langage'||(['communication','revoir'].includes(k)&&local==='developpement'&&indicesLangage.test(t))))k='developpement'
  if(!permis(k,src)||(!permis(local,src)&&!(k==='entretien'&&/\bentretien\b/.test(t))&&['revoir','passation','entretien','posture','dynamique','regulation','modulation','habillage','jeu','graphisme','communication'].includes(k)))return ['revoir',wr.motifs.sans]
  if(statut==='limites')return [k,'Découpage incertain · vérifier le passage complet']
  if(k==='posture'&&!indiceReflexe.test(t)&&pref.test(t)&&!/appui|axial|axe|stabil|voute|pieds|genoux|tronc/.test(t))k='passation'
  if(statut==='sans'&&k===local&&absent.test(t))statut='fait'
  if(src===4)issue='Trame mixte · confirmer que ce passage concerne l’enfant'
  else if(risque.test(t)||/\b(ou bien|a choisir|reussi ou|echoue ou|a trancher|(?:im)?mature ou|(?:non )?acquis ou|present ou|bon ou|stable ou|droite ou gauche)\b/.test(t))issue='Question, option ou texte à vérifier'
  else if(rubriques[k]?.manual||reserve.test(t))issue=wr.motifs.clinique
  else if(statut!=='fait'||k==='revoir')issue=wr.motifs[statut]||wr.motifs.sans
  else if(src===1&&k==='soins'&&suiviCourant.test(t))issue=wr.avisSuivi
  else if(quote.length>600)issue='Passage long à scinder'
  else if(src===0&&/\b(ecg|courrier au medecin)\b/.test(t))issue=wr.motifs.dossier
  else if(src===1&&'posture dynamique statique habillage jeu modulation ballon oculo lateralite graphisme fond action soutien gnosies imitation dexterite regulation'.split(' ').includes(k))issue='Distinguer ce qui est rapporté de ce qui est observé'
  else if(k==='lateralite'&&/crayon|sur soi|autrui|ligne mediane/.test(t))issue='Vérifier le côté et la tâche'
  else if(k==='dynamique'&&src!==1&&/postur|axial|bassin|appui palmaire/.test(contexte)&&/\b(ramper|ramp[ée]|quatre pattes|propulsion des (orteils|pieds))\b/.test(t))issue='Vérifier le contexte · posture ou coordinations dynamiques'
  else if(k==='regulation'&&/\b(epreuves|passation|rires de gene|avant de commencer|echec anticipe|discours spontane)\b/.test(t))issue='Distinguer la passation de la régulation émotionnelle'
  else if(src===1&&['sante','soins','naissance'].includes(k)&&/\b(frein de langue|morceaux|textures alimentaires|deglutition|aliments)\b/.test(t))issue='Distinguer les antécédents de l’histoire alimentaire'
  else if(src===1&&k==='emotions'&&/\b(tenir en place|mouvements parasites|balancements)\b/.test(t))issue='Revoir les éléments de développement psychomoteur'
  else if(local!==k&&'ballon gnosies puzzle graphisme soutien rythme imitation statique dynamique orientation developpement'.split(' ').includes(local))issue='Autre classement possible · '+rubriques[local].label
  return [k,issue]
}
function conflitsWeb(rows){
  const vus=new Set(),tests=new Map()
  for(const r of rows){
    const t=norm(r.quote.replace(/[•\s]+/gu,' ')).replace(/[.; ]+$/g,'')
    if(vus.has(t))r.issue=wr.motifs.doublon
    vus.add(t)
    for(const [pat,nom] of [[/\bplan\b/,'plan'],[/\b(doigts?|mains?|distale?)\b.*\d+\s*\/|\b(imit|gest)\w*.*\d+\s*\/.*doigts/,'doigts'],[/\bbras\b.*\d+\s*\//,'bras'],[/\b(balle|rebond)\b/,'balle'],[/\bsac leste\b/,'sac'],[/oeil (directeur|dominant)/,'œil']]){
      if(!pat.test(t))continue
      const val=(t.match(/\b\d+\s*\/\s*\d+\b/g)||[]).join(',').replaceAll(' ','')
      if(new Set(val.split(',')).size>1)r.issue='Plusieurs scores à comparer · '+nom
      const cote=nom==='œil'?(t.match(/\b(d|g|droite?|gauche)\b/g)||[]).join(','):''
      const sens=/sans erreur/.test(t)?'+':/echou|echec|erreur|ne .*pas|non (acqui|reussi)|rate/.test(t)?'-':/reuss|sans faute|acqui|correct|parfait/.test(t)?'+':''
      if(!tests.has(nom))tests.set(nom,[])
      tests.get(nom).push([r,val,cote,sens])
    }
  }
  for(const [nom,tab] of tests)if([1,2,3].some(i=>new Set(tab.map(x=>x[i]).filter(Boolean)).size>1))for(const [r] of tab)r.issue='Résultats à confronter · '+nom
  for(const r of rows)if(r.issue)r.section='revoir'
}
async function classerWeb(p){
  const units=unites(p.blocks,p.ai),answer=new Map(),rows=[]
  if(p.ai)for(const parents of [true,false]){
    const groupe=units.filter(u=>(u.source===1)===parents)
    if(!groupe.length)continue
    const notes=groupe.map((u,j)=>({...documentWeb(u,p),id:j+1}))
    const result=await envoyerIA({task:'sort',parents,notes,confirmed:p.confirmed,sujet:sujetWeb(p.private)})
    if(!Array.isArray(result.extraits)||result.extraits.some(r=>!r||!Number.isInteger(r.id)||!groupe[r.id-1]))continue
    for(const r of result.extraits){
      const id=groupe[r.id-1].id
      if(!answer.has(id))answer.set(id,[])
      answer.get(id).push(r)
    }
  }
  for(const u of units){
    const morceaux=p.ai?plagesWeb(u,answer.get(u.id)||[]):segmentsWeb(u).map(r=>[r.extrait,r])
    for(const [quote,r] of morceaux){
      const [suggested,issue]=verifierWeb(quote,u.source,r,norm(quote.replace(/[•\s]+/gu,' ')))
      rows.push({id:'n'+(rows.length+1),unit:u.id,source:u.source,text:quote,quote,issue,section:suggested,suggested})
    }
  }
  for(const a of [false,true])conflitsWeb(rows.filter(r=>(r.source===1)===a))
  return rows
}
function propreWeb(text){
  let s=text.trim().replace(/;$/,'').replace(/\b\w+\b/g,u=>wr.abrev[u.toLowerCase()]||u)
  s=s.replace(/\bMD\b/g,'main droite').replace(/(?<!\d )\bMG\b/g,'main gauche').replace(/\bD\s*\/\s*G\b/g,'droite et gauche')
    .replace(/\b(main|jambe|cheville|épaule) D\b/g,'$1 droite').replace(/\b(pied|bras|œil directeur|appui|doigt|côté) D\b/g,'$1 droit')
    .replace(/\b(main|jambe|cheville|épaule|pied|bras|œil directeur|appui|doigt|côté) G\b/g,'$1 gauche')
  return s.charAt(0).toUpperCase()+s.slice(1)+(/[.!?…]$/.test(s)?'':'.')
}
function retoucheSure(avant,apres){
  const marqueurs=t=>JSON.stringify(norm(t).match(new RegExp(wr.marqueurs,'g'))||[])
  const mots=t=>new Set(norm(t).match(/\b\w{4,}\b/g)||[])
  const difference=(a,b)=>[...a].filter(v=>!b.has(v)).length
  return Array.isArray(apres)&&apres.length===avant.length&&avant.every((q,i)=>{
    const x=apres[i],a=q.texte.trim(),b=typeof x?.texte==='string'?x.texte.trim():''
    if(!b||JSON.stringify(q.ids)!==JSON.stringify(x.ids)||b.length>1.45*a.length+12||b.length<.56*a.length||marqueurs(a)!==marqueurs(b))return false
    const u=mots(a),v=mots(b)
    return difference(u,v)<=Math.max(1,u.size*.42)&&difference(v,u)<=Math.max(2,v.size*.45)
  })
}
async function redigerWeb(p){
  const {section,facts,confirmed}=p
  const notes=contenuWeb(section,facts,p),manuel=rubriques[section].manual
  if(!p.ai||manuel){
    const phrases=facts.map(f=>({ids:[f.id],texte:manuel?f.text.trim():deposerPrenom(propreWeb(f.text),p.private?.name)}))
    return {text:phrases.map(x=>x.texte).join('\n'),phrases,warnings:[],mode:manuel?'manuel':'local'}
  }
  const warnings=[],ids=new Map(notes.map(n=>[n.id,n.texte])),cites=new Set()
  const sujet=sujetWeb(p.private),actuel=p.actuel?.trim()?textePourEcrire(p.actuel,p):''
  const reprise=!!p.reprise&&!actuel
  const resultat=await envoyerIA({task:'write',section,notes,confirmed,sujet,reprise,
    ...(actuel?{texte_actuel:actuel}:{})},p.signal)
  let phrases=actuel?choisirVersion(resultat,actuel,p.private?.name,ids):resultat.phrases
  if(!Array.isArray(phrases)||!phrases.length)throw Error('Aucune phrase rédigée. Vérifiez les sources.')
  for(const q of phrases){
    if(typeof q?.texte!=='string'||!q.texte.trim()||!Array.isArray(q.ids)||!q.ids.length||!q.ids.every(id=>ids.has(id)))throw Error('Une phrase est sans source valide.')
    q.texte=styleDirect(q.texte)
    if(sujet.prenom)q.texte=deposerPrenom(q.texte,sujet.prenom)
  }
  let premiere='',retouche='simple'
  if(p.audit)try{
    if(p.signal?.aborted)throw p.signal.reason
    const res=await envoyerIA({task:'style',notes,section,phrases,confirmed,sujet},p.signal)
    if(retoucheSure(phrases,res?.phrases)){
      const texte=tab=>deposerPrenom(tab.map(q=>q.texte.trim()).join(' '),p.private?.name)
      const cle=t=>norm(t).replace(/[^a-z0-9]/g,'')
      const a=texte(phrases),b=texte(res.phrases)
      retouche='identique'
      if(a!==b&&(!actuel||cle(b)!==cle(deposerPrenom(actuel,p.private?.name)))){
        premiere=a;phrases=res.phrases;retouche='retouche'
      }
    }else retouche='conserve'
  }catch(e){
    if(p.signal?.aborted)throw p.signal.reason
    retouche='indisponible'
  }
  const scores=t=>(t.match(/[+-]?\d+(?:[,.]\d+)?(?:\s*\/\s*\d+)?/g)||[]).map(x=>x.replace(/\s+/g,'').replace(',','.')).sort().join(';')
  const cotesWeb=t=>[...new Set((t.match(/\b(?:[MG]?G|M?D|droite?|gauche)\b(?!['’])/g)||[]).map(x=>/G|gauche/.test(x)?'G':'D'))].sort().join('')
  for(const q of phrases){
    if(!q.texte?.trim()||!q.ids.length||!q.ids.every(id=>ids.has(id)))throw Error('Une phrase est sans source valide.')
    q.texte=styleDirect(q.texte)
    if(sujet.prenom)q.texte=deposerPrenom(q.texte,sujet.prenom)
    q.ids.forEach(id=>cites.add(id))
    const origine=q.ids.map(id=>ids.get(id)).join(' ')
    for(const [msg,motifs] of wr.vigilance){
      for(const motif of motifs){
        const motifRe=new RegExp('\\b(?:'+motif+')\\b'),a=motifRe.test(norm(origine)),b=motifRe.test(norm(q.texte))
        if((b&&!a)||(msg.startsWith('Moment')&&a&&!b)){warnings.push(msg);break}
      }
    }
    if(reprise)continue
    if(scores(q.texte)!==scores(origine))warnings.push('Vérifier les chiffres et les dénominateurs.')
    if(cotesWeb(q.texte)!==cotesWeb(origine)||cotesWeb(origine)==='DG')warnings.push('Vérifier les côtés.')
    for(const re of [/\b(pas|jamais|sans|aucun\w*|non|ni|echec)\b/,/\b(aide|appui|soutien|guidage)\b/,/\b(parfois|semble|occasionnel\w*)\b/,/\b(mere|maman)\b/,/\b(pere|papa)\b/])
      if(re.test(norm(origine))!==re.test(norm(q.texte)))warnings.push('Vérifier les nuances, les aides, les négations et les attributions.')
    if(/\[[A-ZÉÈ]+\]|diagnosti|suggère|préconis|pour son âge|en raison|recommand|hypothèse|dans la norme/.test(q.texte.replaceAll('[SUJET]','')))warnings.push('Interprétation ou mention à vérifier.')
  }
  if(reprise){
    // Lors d’une révision plusieurs observations peuvent étayer une phrase.
    const source=notes.map(n=>n.texte).join(' '),cible=phrases.map(q=>q.texte).join(' ')
    if(scores(source)!==scores(cible))warnings.push('Vérifier les chiffres et les dénominateurs.')
    if(cotesWeb(source)!==cotesWeb(cible)||cotesWeb(source)==='DG')warnings.push('Vérifier les côtés.')
    for(const re of [/\b(pas|jamais|sans|aucun\w*|non|ni|echec)\b/,/\b(aide|appui|soutien|guidage)\b/,/\b(parfois|semble|occasionnel\w*)\b/,/\b(mere|maman|pere|papa)\b/])
      if(re.test(norm(source))!==re.test(norm(cible)))warnings.push('Vérifier les nuances, les aides, les négations et les attributions.')
    if(/\[(?!SUJET\])[^\]]+\]/.test(source))warnings.push('Vérifiez les termes masqués. Le texte original reste disponible dans les sources.')
  }
  if(cites.size!==ids.size)warnings.push('Certaines observations ne sont pas citées.')
  if(p.signal?.aborted)throw p.signal.reason
  if(reprise){
    if(cites.size!==ids.size)throw Error('Une partie du texte n’a pas été reprise. Conservez l’original.')
  }
  for(const q of phrases){
    q.texte=deposerPrenom(q.texte,p.private?.name)
    if(/\[[A-ZÉÈ]+\]/.test(q.texte))warnings.push('Terme masqué à vérifier avant export.')
  }
  const text=phrases.map(q=>q.texte.trim()).join(' ')
  return {text,phrases,warnings:[...new Set(warnings)],mode:'ia',premiere,retouche}
}
function wordWeb(info,texts,intro=''){
  const elements=lignesModele(info,texts,config.plan,config.cabinet,{intro})
  const xml=v=>h(v.replace(/[\x00-\x08\x0b-\x1f]/g,''))
  const lignes=elements.map(([k,a,b])=>wr.patrons[k].replace(/PLUME_([AB])/g,(_,lettre)=>xml(lettre==='A'?a:b)))
  lignes[lignes.length-1]=lignes.at(-1).replace('<w:keepNext/>','')
  let corps=lignes.join('')
  const finCorps=corps.lastIndexOf('</w:pPr>')
  corps=corps.slice(0,finCorps)+wr.finDocument+corps.slice(finCorps)
  const dec=n=>[n&255,n>>>8&255],ent=n=>[...dec(n),...dec(n>>>16)]
  const local=[],central=[]
  let pos=0,taille=0
  for(const [name,data] of Object.entries(wr.word)){
    const bytes=encoder.encode(data.replace('PLUMEBODY',()=>corps)),nom=encoder.encode(name)
    let crc=-1
    for(const b of bytes){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
    const meta=[20,0,0,0,0,0,0,0,33,0,...ent(~crc),...ent(bytes.length),...ent(bytes.length),...dec(nom.length),0,0]
    const head=new Uint8Array([80,75,3,4,...meta,...nom])
    local.push(head,bytes)
    const c=new Uint8Array([80,75,1,2,20,0,...meta,0,0,0,0,0,0,0,0,0,0,...ent(pos),...nom])
    central.push(c);pos+=head.length+bytes.length;taille+=c.length
  }
  return new Blob([...local,...central,new Uint8Array([80,75,5,6,0,0,0,0,...dec(central.length),...dec(central.length),...ent(taille),...ent(pos),0,0])],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'})
}
async function post(route,p){
  if(route==='conclusion')return envoyerIA(p,p.signal)
  if(route==='word')return wordWeb(p.identity,p.texts,p.intro)
  if(route==='sort')return classerWeb(p)
  if(route==='write')return redigerWeb(p)
  if(route==='preview'){
    if(p.blocks)return unites(p.blocks,true).map(u=>documentWeb(u,p))
    const items=Object.entries(p.parts).filter(([id])=>!rubriques[id].manual).flatMap(([k,fs])=>contenuWeb(k,fs,p))
    if(p.actuel?.trim())items.push({origine:'Texte actuel à reformuler',texte:textePourEcrire(p.actuel,p)})
    return items
  }
  throw Error('Fonction inconnue.')
}
