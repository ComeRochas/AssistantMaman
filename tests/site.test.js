import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {join} from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {tmpdir} from 'node:os'
import {mkdtempSync,writeFileSync,rmSync,readFileSync} from 'node:fs'
const root=fileURLToPath(new URL('../',import.meta.url))
const temp=mkdtempSync(join(tmpdir(),'plume-worker-'))
const python=process.env.PYTHON||(process.platform==='win32'?'python':'python3')
const creation=spawnSync(python,['web/construire.py',temp],{cwd:root,encoding:'utf8'})
assert.equal(creation.status,0,creation.stderr)
writeFileSync(join(temp,'package.json'),'{"type":"module"}')
const app=(await import(pathToFileURL(join(temp,'index.js')))).default
rmSync(temp,{recursive:true})
const url='https://plume.invalid'
const fake={OPENAI_API_KEY:'VALEUR-TEST-INUTILISABLE'}
let req=(p,visiteur=true)=>new Request(url+'/api/ia',{method:'POST',headers:{'Content-Type':'application/json','Origin':url,'X-Plume':'v2',...(visiteur?{'oai-authenticated-user-id':'simulation'}:{})},body:JSON.stringify(p)})
const initial={task:'sort',parents:true,notes:[{id:1,origine:'Séance 1',texte:'Texte de séance'}],confirmed:true}
test('aucune clé servie et accès payant conditionné à la connexion et à la confirmation',async()=>{
  for(const path of ['/','/plume.js','/api/config']){
    const r=await app.fetch(new Request(url+path),fake)
    const s=await r.text()
    assert.equal(r.status,200)
    assert.ok(!s.includes(fake.OPENAI_API_KEY))
    if(path.endsWith('.js'))assert.match(s,/L’export contient/)
  }
  assert.equal((await app.fetch(req(initial,false),fake)).status,403)
  assert.equal((await app.fetch(req(initial),{})).status,503)
  assert.equal((await app.fetch(req({...initial,confirmed:false}),fake)).status,422)
})
test('le serveur refuse les mélanges, y compris si le navigateur est modifié',async()=>{
  for(const task of ['sort','write','style']){
    const p={...initial,task,section:'sommeil'}
    if(task!=='sort')p.notes=[{...initial.notes[0],id:'r9'}]
    assert.equal((await app.fetch(req(p),fake)).status,422)
  }
})
test('les deux appels de tri ont des schémas de destination distincts',async()=>{
  const avant=globalThis.fetch
  let vus=[]
  try{
    globalThis.fetch=async (u,r)=>{
      assert.equal(u,'https://api.openai.com/v1/responses')
      const data=JSON.parse(r.body)
      vus.push(data)
      return Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text:'{"extraits":[]}'}]}]})
    }
    for(const parents of [true,false]){
      const notes=[{id:1,origine:parents?'Anamnèse':'Séance 1',texte:parents?'Sommeil paisible':'Marche stable'}]
      const res=await app.fetch(req({...initial,parents,notes}),fake)
      assert.equal(res.status,200)
    }
    assert.equal(vus.length,2)
    assert.ok(!vus[0].input.includes('Marche'))
    assert.ok(!vus[1].input.includes('Sommeil'))
    assert.equal(vus[0].store,false)
    const labels=vus.map(v=>v.text.format.schema.properties.extraits.items.properties.rubrique.enum)
    assert.ok(labels[0].includes('sommeil')&&!labels[1].includes('sommeil'))
  }finally{globalThis.fetch=avant}
})
test('Le cabinet et le périmètre des versions locales dépendent de la session',async()=>{
  const cfg=async id=>(await app.fetch(new Request(url+'/api/config',{headers:id?{'oai-authenticated-user-id':id}:{}}),fake)).json()
  const visite=await cfg(),a=await cfg('a'),b=await cfg('b')
  assert.equal(visite.ready,false)
  assert.deepEqual(visite.cabinet,{})
  assert.equal(a.ready,true);assert.match(a.espace,/^[a-f0-9]{64}$/)
  assert.notEqual(a.espace,b.espace)
  assert.equal(a.espace,(await cfg('a')).espace)
  if(a.cabinet.lignes){
    assert.equal(a.cabinet.lignes.length,7)
    for(const chemin of ['/','/plume.js']){
      const page=await (await app.fetch(new Request(url+chemin),fake)).text()
      assert.ok(!page.includes(a.cabinet.lignes[0][0]))
    }
  }
})
test('La reformulation web emploie la consigne de la rubrique choisie et ne rédige pas la synthèse',async t=>{
  const original=globalThis.fetch
  t.after(()=>{globalThis.fetch=original})
  const appels=[]
  globalThis.fetch=async (u,r)=>{
    const payload=JSON.parse(r.body)
    appels.push(payload)
    return Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text:'{"phrases":[{"texte":"[SUJET] réussit.","ids":["r1"]}]}'}]}]})
  }
  const demande={task:'write',section:'temps',confirmed:true,notes:[{id:'r1',texte:'[SUJET] réussit.',origine:'Ajout de la praticienne'}]}
  const res=await app.fetch(req(demande),fake)
  assert.equal(res.status,200)
  assert.equal((await res.json()).phrases[0].texte,'[SUJET] réussit.')
  assert.match(appels[0].instructions,/repères effectivement explorés/)
  assert.equal(JSON.parse(appels[0].input).exemples_de_style.length,2)
  assert.equal((await app.fetch(req({...demande,section:'retenir_temps'}),fake)).status,422)
  assert.match(appels[0].instructions,/\[SUJET\]/)
  assert.equal(appels[0].store,false)
  assert.equal((await app.fetch(req({...demande,section:'synthese'}),fake)).status,422)
  assert.equal(appels.length,1)
})
