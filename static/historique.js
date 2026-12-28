// Les versions et leur libellé sont chiffrés ensemble. La clé non exportable reste dans
// le profil du navigateur. Toute personne disposant de cette session peut les ouvrir.
const encodeHist=new TextEncoder(),decodeHist=new TextDecoder()
export const etapes=['Notes','Classement','Bilan','Bilan final']
export function titreHistorique(v){
  const date=new Date(v.date)
  const deux=n=>String(n).padStart(2,'0')
  const jour=[date.getDate(),date.getMonth()+1,date.getFullYear()%100].map(deux).join('/')
  return 'Bilan '+(v.dossier.identity.name?.trim()||'sans prénom')+' · '+etapes[v.page]+' · '+jour+' - '+deux(date.getHours())+':'+deux(date.getMinutes())
}
export function libellesHistorique(versions){
  const titres=versions.map(v=>v.illisible?'Version illisible':titreHistorique(v))
  return titres.map((titre,i)=>{
    const memeMinute=titres.filter(t=>t===titre).length
    const precedents=titres.slice(0,i).filter(t=>t===titre).length
    return memeMinute===1?titre:titre+' · version '+(memeMinute-precedents)
  })
}
export async function scellerVersion(cle,version){
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const contenu=await crypto.subtle.encrypt({name:'AES-GCM',iv},cle,encodeHist.encode(JSON.stringify(version)))
  return {iv,contenu}
}
export async function lireVersion(cle,{iv,contenu}){
  return JSON.parse(decodeHist.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv},cle,contenu)))
}
export const dixDernieres=versions=>versions.sort((a,b)=>b.date-a.date||b.ordre-a.ordre).slice(0,10)
function transaction(db,nom,mode,operation){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(nom,mode),store=tx.objectStore(nom)
    let val
    tx.oncomplete=()=>resolve(val)
    tx.onabort=()=>reject(tx.error||Error('Historique interrompu'))
    const retour=x=>{val=x}
    operation(store,retour)
  })
}
export async function historiqueLocal(espace){
  if(!globalThis.crypto?.subtle||!globalThis.indexedDB)throw Error('Stockage local indisponible')
  const db=await new Promise((resolve,reject)=>{
    const req=indexedDB.open('plume-historique-1-'+espace,1)
    req.onupgradeneeded=()=>{
      req.result.createObjectStore('coffre')
      req.result.createObjectStore('versions',{keyPath:'id'})
    }
    req.onerror=req.onblocked=()=>reject(Error('Historique inaccessible'))
    req.onsuccess=()=>resolve(req.result)
  })
  db.onversionchange=()=>db.close()
  const nouvelle=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt'])
  const cle=await transaction(db,'coffre','readwrite',(s,ok)=>{
    s.get('locale').onsuccess=e=>{
      if(!e.target.result)s.put(nouvelle,'locale')
      ok(e.target.result||nouvelle)
    }
  })
  const lireTout=()=>transaction(db,'versions','readonly',(s,ok)=>{s.getAll().onsuccess=e=>ok(e.target.result)})
  return {
    async sauver(v){
      const secret=await scellerVersion(cle,v)
      return transaction(db,'versions','readwrite',s=>{
        s.put({id:v.id,date:v.date,ordre:v.ordre,...secret})
        s.getAll().onsuccess=e=>{
          const tout=e.target.result,ids=new Set(dixDernieres(tout).map(x=>x.id))
          for(const row of tout)if(!ids.has(row.id))s.delete(row.id)
        }
      })
    },
    async lister(){
      const lignes=dixDernieres(await lireTout())
      return Promise.all(lignes.map(async r=>{
        try{return await lireVersion(cle,r)}catch{return {id:r.id,illisible:true}}
      }))
    },
    retirer:id=>transaction(db,'versions','readwrite',s=>id?s.delete(id):s.clear())
  }
}
// Une version par étape de travail, actualisée en place pendant la frappe.
// Les réouvertures démarrent une branche distincte pour préserver la version choisie.
export function suiviLocal(espace,afficher){
  let base=null,chaine=Promise.resolve(),id='',derniere=-1,ordre=0,attente=null,serie=0,actif=true
  const pref='plume-auto-'+espace
  try{actif=localStorage.getItem(pref)!=='non'}catch{}
  const db=()=>base??=historiqueLocal(espace).catch(e=>{base=null;throw e})
  const signaler=()=>afficher('Historique indisponible · utilisez Sauvegarder',true)
  const couper=()=>{id='';derniere=-1}
  function ecrire(v){
    const num=++serie
    afficher('Enregistrement local…')
    chaine=chaine.then(async()=>{
      // Seule la dernière saisie en attente d'une même étape est utile.
      if(attente?.id===v.id&&attente.ordre>v.ordre)return
      await (await db()).sauver(v)
      if(num===serie)afficher('Enregistré dans ce navigateur')
    }).catch(signaler)
  }
  return {
    get actif(){return actif},
    sauvegarder(dossier,page,reglages={}){
      if(!actif||!dossier||!id&&!(dossier.blocks.some(t=>t.trim())||dossier.rows.length||Object.keys(dossier.draft).length))return
      try{
        if(!id||derniere!==page){id=crypto.randomUUID();derniere=page}
        attente={id,page,reglages,date:Date.now(),ordre:++ordre,dossier:structuredClone(dossier)}
        ecrire(attente)
      }catch{signaler()}
    },
    nouvelle:couper,
    async lister(){await chaine;return (await db()).lister()},
    async retirer(cible){await chaine;await (await db()).retirer(cible);if(!cible||cible===id)couper()},
    configurer(on){
      actif=on
      try{localStorage.setItem(pref,on?'oui':'non')}catch{}
      if(!on)couper()
      afficher(on?'Historique local activé':'Historique désactivé')
    }
  }
}
