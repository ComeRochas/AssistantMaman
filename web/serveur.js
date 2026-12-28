// Le navigateur gère les versions locales. Seuls les extraits confirmés
// passent par ce relais authentifié. Aucun stockage applicatif.
const headers={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff',
  'Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; form-action 'none'; base-uri 'none'; object-src 'none'"}
const json=(val,status=200)=>Response.json(val,{status,headers})
const fail=(error,status=422)=>json({error},status)
const items=Object.fromEntries(IA.plan.plan.flatMap(g=>g.items.map(r=>[r.id,r])))
const list=items=>({type:"array",items})
const obj=properties=>({type:'object',properties,additionalProperties:false,required:Object.keys(properties)})
function preparerRequete(p){
  const {task,section,parents,notes,phrases}=p
  if(Object.hasOwn(IA.fin.schemas,task)){
    const {instructions,input,schema}=construireFin(p,items,IA.fin)
    return requeteIA(task,instructions,input,schema)
  }
  if(p.confirmed!==true||!Array.isArray(notes)||!notes.length||notes.length>500||
     !notes.every(n=>n&&typeof n.texte==='string'&&n.texte.trim()&&[...IA.plan.sources,'Ajout de la praticienne'].includes(n.origine)))throw Error()
  const donnees=notes.map(({id,origine,texte})=>({id,origine,texte}))
  let input,instructions,schema
  if(task==='sort'){
    if(typeof parents!=='boolean'||notes.length>4||new Set(notes.map(n=>n.origine)).size!==notes.length||notes.some(n=>!IA.plan.sources.includes(n.origine))||notes.some((n,i)=>n.id!==i+1||(n.origine===IA.plan.sources[1])!==parents))throw Error()
    if(p.sujet?.prenom!==undefined){
      const prenom=p.sujet.prenom
      if(typeof prenom!=='string'||prenom.length>64||!/^[\p{L}\p{M}]+(?:[- ’'‐‑][\p{L}\p{M}]+)*$/u.test(prenom))throw Error()
      for(const doc of donnees)doc.sujet={prenom}
    }
    instructions=IA.sort[+parents];schema=IA.schemas[+parents];input=donnees.map(n=>({...n,
      texte:n.texte.trim().split(/\s+/u).map((w,i)=>(i+1)+':'+w).join(' ')}))
  }else if(task==='write'||task==='style'){
    if(!Object.hasOwn(items,section)||items[section].manual||notes.some(n=>typeof n.id!=='string'||!/^[a-z0-9-]{1,60}$/.test(n.id)||
       (items[section].anamnese&&n.origine!==IA.plan.sources[1])))throw Error()
    const ids=notes.map(n=>n.id)
    if(new Set(ids).size!==ids.length)throw Error()
    input={rubrique:items[section].label,notes:donnees,exemples_de_style:IA.styles[section]}
    if(p.sujet){
      const {prenom,pronom}=p.sujet
      if(prenom!==undefined&&(typeof prenom!=='string'||prenom.length>64||!/^[\p{L}\p{M}]+(?:[- ’'‐‑][\p{L}\p{M}]+)*$/u.test(prenom)))throw Error()
      if(pronom!==undefined&&!['il','elle'].includes(pronom))throw Error()
      if(prenom||pronom)input.sujet={prenom,pronom}
    }
    const variante=list(obj({texte:{type:'string'},ids:list({type:'string',enum:ids})}))
    if(task==='write'){
      const reformuler=p.texte_actuel!==undefined
      if(reformuler){
        if(typeof p.texte_actuel!=='string'||!p.texte_actuel.trim()||p.texte_actuel.length>95000)throw Error()
        input.texte_actuel=p.texte_actuel
      }
      schema=obj(reformuler?{phrases:variante,alternative:variante}:{phrases:variante})
      instructions=IA.write[section]+(reformuler?IA.reformulation:p.reprise===true?IA.revision:'')
    }else{
      if(!Array.isArray(phrases)||!phrases.length||phrases.some(y=>typeof y.texte!=='string'||!y.ids?.length||!y.ids.every(id=>ids.includes(id))))throw Error()
      input.phrases=phrases.map(({texte,ids})=>({texte,ids}))
      schema=obj({phrases:variante});instructions=IA.retouche[section]
    }
  }else throw Error()
  return requeteIA(task,instructions,input,schema)
}
function requeteIA(task,instructions,input,schema){
  return {model:IA.plan.models[task],store:false,reasoning:{effort:['write','style'].includes(task)?'low':'medium'},
    instructions,input:JSON.stringify(input),text:{format:{type:'json_schema',name:'plume_'+task,strict:true,schema}}}
}
export default {async fetch(req,env){
  const url=new URL(req.url)
  const visiteur=req.headers.get('oai-authenticated-user-id')
  if(req.method==='GET'){
    if(url.pathname==='/api/config'){
      const espace=visiteur?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('plume:'+visiteur))),x=>x.toString(16).padStart(2,'0')).join(''):'apercu'
      return json({ready:Boolean(visiteur&&env.OPENAI_API_KEY),espace,cabinet:visiteur?IA.cabinet:{}})
    }
    if(url.pathname==='/'||url.pathname==='/plume.js')return new Response(url.pathname==='/'?HTML:SCRIPT,{headers:{...headers,'Content-Type':url.pathname==='/'?'text/html; charset=utf-8':'text/javascript; charset=utf-8'}})
  }
  if(req.method!=='POST'||url.pathname!=='/api/ia')return fail('Adresse inconnue.',404)
  if(!visiteur||req.headers.get('Origin')!==url.origin||req.headers.get('X-Plume')!=='v2'||req.headers.get('Content-Type')!=='application/json')return fail('Accès privé requis.',403)
  if(!env.OPENAI_API_KEY)return fail('Le service OpenAI du site reste à activer.',503)
  let payload
  try{
    if(Number(req.headers.get('Content-Length'))>1200000)throw Error()
    const brut=await req.text()
    if(brut.length>400000)throw Error()
    payload=preparerRequete(JSON.parse(brut))
  }catch{return fail('Sources ou paramètres incorrects. Vérifiez le classement.')}
  try{
    const res=await fetch('https://api.openai.com/v1/responses',{method:'POST',redirect:'error',
      headers:{'Authorization':'Bearer '+env.OPENAI_API_KEY,'Content-Type':'application/json'},body:JSON.stringify(payload)})
    if(res.status===429){
      const raison=await res.json().catch(()=>({}))
      if(['insufficient_quota','credit_balance_exhausted'].some(c=>[raison?.error?.code,raison?.error?.type].includes(c)))
        return fail('Crédit API épuisé. Le propriétaire du site peut recharger le compte OpenAI. Le mode local reste disponible.',402)
      return fail('Débit temporairement dépassé. Réessayez dans quelques instants.',429)
    }
    if(!res.ok)return fail('Service OpenAI indisponible. Vérifiez la configuration.',502)
    const result=await res.json()
    if(result.status!=='completed')throw Error()
    const texte=result.output.filter(t=>t.type==='message').flatMap(t=>t.content).filter(x=>x.type==='output_text').map(x=>x.text).join('')
    return json(JSON.parse(texte))
  }catch{return fail('Réponse interrompue. Vérifiez les données avant de recommencer.',502)}
}}
