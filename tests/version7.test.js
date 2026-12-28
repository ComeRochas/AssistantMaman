import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {tmpdir} from 'node:os'
import {spawnSync} from 'node:child_process'
import {empreinte,migrerLangage,parSource} from '../static/etat.js'
import {analyserBilan} from '../static/reprise.js'
const dir=mkdtempSync(join(tmpdir(),'plume-redaction-'))
const root=fileURLToPath(new URL('../',import.meta.url))
const run=spawnSync(process.env.PYTHON||(process.platform==='win32'?'python':'python3'),['web/construire.py',dir],{cwd:root,encoding:'utf8'})
assert.equal(run.status,0,run.stderr)
const charger=async code=>import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
const worker=await charger(readFileSync(join(dir,'index.js'),'utf8')+'\nexport {preparerRequete,SCRIPT}')
rmSync(dir,{recursive:true})
const ui=await charger(worker.SCRIPT+'\nexport {WEBPLAN,initialiser,post,review,notes,bilan,deposerPrenom,identifiants,write,validateFile,proteger,isolerBrouillons}')
const items=Object.fromEntries(ui.WEBPLAN.plan.flatMap(g=>g.items.map(r=>[r.id,r])))
const ligne=(id,text,section,source=1,suggested=section)=>({id:'r'+id,text,section,source,suggested,quote:text,issue:''})
const init=(rows,identity={name:'Élodie',surname:'Dumont',accord:'f'},ready=true)=>{
  const blocks=[0,1,2,3,4].map(i=>rows.filter(r=>r.source===i).map(r=>r.text).join(' • '))
  const s={seq:rows.length,version:2,identity,blocks,classified:[...blocks],rows,draft:{},sortMode:'ia'}
  ui.initialiser({...ui.WEBPLAN,ready},s)
  return s
}
const ids=html=>[...html.matchAll(/data-fact="(r\d+)"/g)].map(m=>m[1])
test('Toutes conserve les notes dans chaque source y compris les refus et les doutes',()=>{
  const rows=[ligne(1,'Copie','graphisme',0),ligne(2,'Mots','developpement'),ligne(3,'Exclu','ignore'),ligne(4,'Doute','revoir',1,'famille'),
    ligne(5,'Copie','revoir',0,'fond'),ligne(6,'S2','attention',3),ligne(7,'S1','passation',2),ligne(8,'Ajout','ballon',5),
    ligne(9,'Trame','revoir',4),ligne(10,'Ajout entretien','ecole')]
  rows[4].issue='Hors anamnèse · revenez aux notes pour modifier l’anamnèse'
  init(rows);const avant=structuredClone(rows)
  const tout=ui.review('tout')
  assert.deepEqual(ids(tout),['r2','r3','r4','r10','r1','r5','r7','r6','r9','r8'])
  assert.match(tout,/Anamnèse .*Développement psychomoteur/)
  assert.doesNotMatch(tout,/hors anamnèse|revenez aux notes/i)
  assert.deepEqual(ids(ui.review('revoir')),['r4','r5','r9'])
  assert.deepEqual(ids(ui.review('ignore')),['r3'])
  assert.deepEqual(rows,avant)
  rows[3].section='sommeil'
  assert.deepEqual(ids(ui.review('tout')),ids(tout))
  assert.equal(parSource(rows)[0].rows[2],rows[3])
})
test('Langage rejoint le développement, y compris les anciens titres. Les séances restent distinctes',async()=>{
  assert.equal(Object.keys(items).length,51)
  assert.equal(items.langage,undefined)
  init([])
  const blocks=['Langage expressif observé en séance.','Premiers mots à 1 an. Premières phrases à 2 ans. Langage tardif.','','','']
  const rows=await ui.post('sort',{blocks,ai:false})
  assert.deepEqual(rows.map(x=>x.section),['communication','developpement','developpement','developpement'])
  const reprise=analyserBilan(['','Développement psychomoteur : Marche vers 12 mois.\nLangage : Premiers mots à 1 an.','','',''],items)
  assert.deepEqual(reprise.rows.map(x=>x.section),['developpement','developpement'])
  const tri=worker.preparerRequete({task:'sort',parents:true,notes:[{id:1,origine:'Anamnèse',texte:'Premiers mots.'}],confirmed:true})
  const destinations=tri.text.format.schema.properties.extraits.items.properties.rubrique.enum
  assert.ok(destinations.includes('developpement')&&!destinations.includes('langage'))
  assert.match(tri.instructions,/langage de l'anamnèse/)
})
test('Reprise d’un dossier antérieur sans effacer les corrections ni valider la fusion',()=>{
  const rows=[ligne(1,'Marche.','developpement'),ligne(2,'Premiers mots.','langage'),ligne(3,'Préciser.','revoir',1,'langage')]
  const s=init(rows)
  for(const [i,t] of ['Marche corrigée.','Parole corrigée.'].entries()){
    s.draft[rows[i].section]={text:t,checked:true,warnings:[],phrases:[],fingerprint:empreinte([rows[i]])}
  }
  migrerLangage(s);migrerLangage(s);ui.validateFile(s);ui.proteger();ui.isolerBrouillons()
  assert.equal(s.draft.developpement.text,'Marche corrigée.\nParole corrigée.')
  assert.equal(s.draft.developpement.checked,false)
  assert.ok(!s.draft.langage)
  assert.equal(rows[2].suggested,'developpement')
  assert.doesNotMatch(ui.review(),/>Langage</)
})
test('Le brouillon périmé est archivé et ne réintègre pas automatiquement le bilan',()=>{
  const s=init([ligne(1,'Parole.','langage')])
  s.draft.langage={text:'Ancienne version.',fingerprint:'autre'}
  migrerLangage(s)
  assert.equal(s.archives.developpement,'Ancienne version.')
  assert.equal(s.draft.developpement,undefined)
})
const integrer=(t,reponses)=>{
  const appels=[],original=globalThis.fetch
  t.after(()=>{globalThis.fetch=original})
  globalThis.fetch=async (url,opt)=>{
    assert.equal(url,'/api/ia')
    const p=worker.preparerRequete(JSON.parse(opt.body))
    appels.push({...p,input:JSON.parse(p.input)})
    const reponse=reponses.shift()
    return Response.json(reponse?.ecarts?{phrases:JSON.parse(p.input).phrases}:reponse)
  }
  return appels
}
const scolarite=()=>[ligne(1,'apprentissages très satisfaisants','ecole'),ligne(2,'très bonne mémoire','ecole')]
test('Une seule rédaction avec toutes les notes, un prénom, un pronom, puis une retouche de style',async t=>{
  const rows=scolarite(),s=init([...rows,ligne(3,'Autre donnée.','sommeil')])
  const appels=integrer(t,[{phrases:[{texte:'Les apprentissages de Élodie se déroulent très bien et sa mémoire est très bonne.',ids:['r1','r2']}]},{ecarts:[]}])
  const resultat=await ui.write('ecole',rows)
  assert.equal(appels.length,2)
  assert.deepEqual(appels[0].input.sujet,{prenom:'Élodie',pronom:'elle'})
  assert.equal(appels[0].input.notes.length,2)
  assert.doesNotMatch(JSON.stringify(appels),/Dumont|Autre donnée/)
  assert.equal(appels[0].text.format.name,'plume_write')
  assert.equal(appels[1].text.format.name,'plume_style')
  assert.match(appels[0].instructions,/UN paragraphe cohérent/)
  assert.ok(!appels[0].input.texte_actuel)
  assert.match(resultat.text,/d’Élodie/)
  assert.equal(appels[1].input.phrases[0].texte,resultat.text)
  assert.deepEqual(resultat.phrases[0].ids,['r1','r2'])
  assert.ok(!resultat.warnings.length)
  s.sortMode='reprise'
})
test('Reformuler transmet le texte affiché, refuse une copie et retient la seconde variante',async t=>{
  const rows=scolarite(),s=init(rows)
  s.sortMode='reprise'
  const actuel='Élodie Dumont a une très bonne mémoire. Ses apprentissages se déroulent très bien.'
  const texte='Les apprentissages d’Élodie se déroulent très bien et sa mémoire est très bonne.'
  const appels=integrer(t,[{phrases:[{texte:actuel.replace('Dumont','[PERSONNE]'),ids:['r1','r2']}],alternative:[{texte,ids:['r1','r2']}]},{ecarts:[]}])
  const preview=await ui.post('preview',{parts:{ecole:rows},private:ui.identifiants(true),actuel,anamnese:s.blocks[1]})
  const resultat=await ui.write('ecole',rows,undefined,actuel,true)
  assert.equal(appels.length,2)
  assert.equal(appels[0].input.texte_actuel,preview.at(-1).texte)
  assert.match(appels[0].input.texte_actuel,/Élodie \[PERSONNE\]/)
  assert.doesNotMatch(JSON.stringify(appels),/Dumont/)
  assert.ok(!appels[1].input.texte_actuel)
  assert.match(appels[0].instructions,/MODE REFORMULATION/)
  assert.ok(appels[0].text.format.schema.properties.alternative)
  assert.equal(resultat.text,texte)
  assert.equal(appels[1].input.phrases[0].texte,texte)
})
test('Copie ou changement de ponctuation seul refusé sans appel de contrôle payant',async t=>{
  const rows=scolarite();init(rows)
  const actuel='La mémoire est bonne.'
  const appels=integrer(t,[{phrases:[{texte:actuel,ids:['r1']}],alternative:[{texte:'La mémoire est bonne !',ids:['r2']}]}])
  await assert.rejects(ui.write('ecole',rows,undefined,actuel,true),/Aucune reformulation/)
  assert.equal(appels.length,1)
})
test('Ancien paramètre de masquage retiré. Prénom transmis après confirmation et élision conservée',async t=>{
  const rows=[ligne(1,'Élodie dort bien.','sommeil')];init(rows,{name:'Élodie',masquePrenom:true,accord:'f'})
  const appels=integrer(t,[{phrases:[{texte:'Le sommeil de [SUJET] est régulier.',ids:['r1']}]},{ecarts:[]}])
  const res=await ui.write('sommeil',rows)
  for(const a of appels)assert.equal(a.input.sujet.prenom,'Élodie')
  assert.equal(res.text,'Le sommeil d’Élodie est régulier.')
  assert.deepEqual(appels[0].input.sujet,{prenom:'Élodie',pronom:'elle'})
})
test('Révision avec titres et deux sources dans une phrase unique',async t=>{
  const rows=scolarite();init(rows).sortMode='reprise'
  const appels=integrer(t,[{phrases:[{texte:'Elle apprend bien et sa mémoire est très bonne.',ids:['r1','r2']}]},{ecarts:[]}])
  const res=await ui.write('ecole',rows)
  assert.equal(res.phrases.length,1)
  assert.match(appels[0].instructions,/passages déjà rédigés/)
  assert.doesNotMatch(appels[0].instructions,/exactement un seul identifiant/)
})
test('Élisions françaises avec voyelles et accents, consonnes conservées',()=>{
  for(const nom of ['Anne','Élise','Inès','Océane','Ulysse','Àlex','Emma-Lou']){
    assert.equal(ui.deposerPrenom('Les goûts de [SUJET] montrent que [SUJET] apprécie la lecture.',nom),'Les goûts d’'+nom+' montrent qu’'+nom+' apprécie la lecture.')
  }
  assert.equal(ui.deposerPrenom('La sœur de Camille joue.', 'Camille'),'La sœur de Camille joue.')
  assert.equal(ui.deposerPrenom('La sœur de Anne-Marie joue.', 'Anne-Marie'),'La sœur d’Anne-Marie joue.')
})
