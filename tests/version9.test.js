import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {migrerPlan9,rubriquesARediger,remplacerBrouillon,empreinte} from '../static/etat.js'
import {analyserBilan} from '../static/reprise.js'
const dir=mkdtempSync(join(tmpdir(),'plume9-'))
const root=fileURLToPath(new URL('../',import.meta.url))
const run=spawnSync(process.env.PYTHON||(process.platform==='win32'?'python':'python3'),['web/construire.py',dir],{cwd:root,encoding:'utf8'})
assert.equal(run.status,0,run.stderr)
const charger=code=>import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
const worker=await charger(readFileSync(join(dir,'index.js'),'utf8')+'\nexport {preparerRequete,SCRIPT,IA}')
rmSync(dir,{recursive:true})
const ui=await charger(worker.SCRIPT+'\nexport {WEBPLAN,initialiser,post,retoucheSure,verifierWeb,lignesModele,planCabinet,wordWeb}')
const items=Object.fromEntries(ui.WEBPLAN.plan.flatMap(g=>g.items.map(r=>[r.id,r])))
const ligne=(section,text,id)=>({id,text,section,quote:text,source:0,suggested:section,issue:''})
const ancien=()=>{
  const s={identity:{name:'Camille'},fin:{analyse:{reperes:[]}},rows:[
    ligne('posture','Appui au sol','r1'),ligne('reflexes','Réflexe de Moro présent','r2'),
    ligne('retenir_global','Ancienne conclusion','r3')],draft:{}}
  for(const r of s.rows)s.draft[r.section]={text:r.text,checked:true,edited:true,warnings:[],fingerprint:empreinte([r])}
  return s
}
test('Anciennes rubriques réunies, vérification imposée, archive locale et migration idempotente',async()=>{
  const s=ancien();migrerPlan9(s)
  assert.deepEqual(s.rows.map(r=>r.section),['posture','posture'])
  assert.deepEqual(Object.keys(s.draft),['posture'])
  assert.match(s.draft.posture.text,/Appui au sol\n\nRéflexe de Moro/)
  assert.equal(s.draft.posture.checked,false)
  assert.equal(s.draft.posture.fingerprint,empreinte(s.rows))
  assert.equal(s.fin.analyse,undefined)
  assert.match(s.archivesPlan,/Ancienne conclusion/)
  const avant=structuredClone(s);migrerPlan9(s);assert.deepEqual(s,avant)
  ui.initialiser(ui.WEBPLAN,s)
  const texte={posture:s.draft.posture.text}
  for(const out of [JSON.stringify(ui.lignesModele(s.identity,texte,ui.planCabinet(ui.WEBPLAN.plan),{})),await ui.wordWeb(s.identity,texte).text()]){
    assert.match(out,/Réflexe de Moro/)
    assert.doesNotMatch(out,/Ancienne conclusion|Ce que l.on retient|Réflexes archaïques/i)
  }
})
test('Les anciens textes périmés et les conclusions ne sont pas joints à la rédaction',()=>{
  const s=ancien();s.draft.reflexes.fingerprint='ancien'
  migrerPlan9(s)
  assert.ok(!s.draft.posture)
  assert.match(s.archivesPlan,/Réflexe de Moro/)
  assert.deepEqual(rubriquesARediger(s,items,true),['posture'])
})
test('Une reprise recalcule les corrections manuelles. Les erreurs et la restauration préservent l’original',()=>{
  const s=ancien();migrerPlan9(s)
  const old=structuredClone(s.draft.posture)
  assert.deepEqual(rubriquesARediger(s,items,false),[])
  assert.deepEqual(rubriquesARediger(s,items,true),['posture'])
  remplacerBrouillon(s,'posture',{error:'Erreur'})
  assert.equal(s.draft.posture.text,old.text)
  remplacerBrouillon(s,'posture',{text:'Nouveau texte',checked:false})
  assert.equal(s.draft.posture.prev.text,old.text)
  assert.equal(s.draft.posture.text,'Nouveau texte')
})
test('Moro et les acronymes vont en posture, y compris en reprise par titres',async()=>{
  ui.initialiser(ui.WEBPLAN)
  for(const note of ['Moro partiellement intégré','RTAC présent','RTSC intégré','Réflexe d’agrippement peu réactif','Réflexe de Gallant présent']){
    assert.equal(ui.verifierWeb(note,0,{rubrique:'fond',statut:'fait'},note)[0],'posture')
    const rows=await ui.post('sort',{blocks:[note,'','','',''],ai:false})
    assert.equal(rows[0].section,'posture')
  }
  const doc=analyserBilan(['Organisation posturale : Appui au sol.\nRéflexes archaïques\nRTAC présent.\nCe que l’on retient : à reclasser.','','','',''],items)
  assert.deepEqual(doc.rows.map(r=>r.section),['posture','posture','revoir'])
})
test('Les 48 couples d’exemples passent dans les deux requêtes du relais, sans anciennes remarques ni fuite dans le navigateur',()=>{
  assert.equal(Object.keys(worker.IA.styles).length,48)
  for(const [section,ex] of Object.entries(worker.IA.styles)){
    const notes=[{id:'r1',texte:'Texte de test.',origine:items[section].anamnese?'Anamnèse':'Notes libres'}]
    const phrases=[{ids:['r1'],texte:'Texte de test.'}]
    for(const task of ['write','style']){
      const req=worker.preparerRequete({task,section,notes,phrases,confirmed:true,exemples_de_style:['intrus']})
      assert.deepEqual(JSON.parse(req.input).exemples_de_style,ex)
      assert.equal(ex.length,2)
      assert.ok(req.text.format.schema.properties.phrases)
      assert.ok(!req.text.format.schema.properties.ecarts)
      assert.ok(!worker.SCRIPT.includes(JSON.stringify(ex)))
    }
  }
})
test('Le navigateur applique une retouche de style limitée et refuse un changement de côté ou de source',async t=>{
  ui.initialiser({...ui.WEBPLAN,ready:true})
  const p={ai:true,audit:true,confirmed:true,section:'posture',private:{name:'Camille',prenomDirect:true},facts:[ligne('posture','Main droite en appui','r1')]}
  const rep=(texte,ids=['r1'])=>({phrases:[{texte,ids}]})
  const debut='Camille prend appui sur la main droite.'
  let retouche=rep('Camille prend appui sur sa main droite.')
  const calls=[]
  t.mock.method(globalThis,'fetch',async(u,opt)=>{
    const x=JSON.parse(opt.body);calls.push(x.task)
    return Response.json(x.task==='style'?retouche:rep(debut))
  })
  const r=await ui.post('write',p)
  assert.deepEqual(calls,['write','style'])
  assert.equal(r.text,retouche.phrases[0].texte)
  assert.equal(r.premiere,debut)
  for(const risque of [rep(debut.replace('droite','gauche')),rep(debut,['r2']),rep(debut.replace('appui','2 appuis')),rep('Camille ne prend pas appui sur la main droite.')]){
    retouche=risque
    assert.equal((await ui.post('write',p)).text,debut)
  }
  calls.length=0
  await ui.post('write',{...p,audit:false})
  assert.deepEqual(calls,['write'])
})
test('Les échos ont deux sources distinctes et les hypothèses gardent leurs limites',()=>{
  const lien={texte:'Contraste.',appuis:'Deux situations.',limites:'Tâches différentes.',sources:['ecole','passation']}
  const analyse={fonctionnement:[],reperes:[{texte:'Disponibilité.',nature:'Observation',categorie:'Ressource',sources:['passation']}],echos:[lien],contrastes:[],hypotheses:[lien],interactions:[],fils:[],besoins:[],themes:['attention'],vigilances:[]}
  const p={confirmed:true,task:'synthese',relu:true,sujet:{prenom:'Camille'},consigne:'',bilan:[{id:'ecole',texte:'En classe.'},{id:'passation',texte:'En séance.'}],analyse}
  const req=JSON.parse(worker.preparerRequete(p).input)
  assert.equal(req.analyse.hypotheses[0].limites,lien.limites)
  assert.equal(req.exemples_de_style.length,3)
  assert.equal(req.consigne,'')
  for(const sources of [['passation'],['ecole'],['inconnu','passation']]){
    assert.throws(()=>worker.preparerRequete({...p,analyse:{...analyse,echos:[{...lien,sources}]}}))
  }
})
