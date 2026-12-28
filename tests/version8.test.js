import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {tmpdir} from 'node:os'
import {spawnSync} from 'node:child_process'
import {nouvelleFin,corpsPret,finValide,estRelu,synchroniserFin,verifierFin,donneesFin,installerFin,construireTexteFin,textesDuDocument} from '../static/dossier-final.js'
import {empreinte} from '../static/etat.js'
import {titreHistorique} from '../static/historique.js'
const dir=mkdtempSync(join(tmpdir(),'plume-final-'))
const root=fileURLToPath(new URL('../',import.meta.url))
const run=spawnSync(process.env.PYTHON||(process.platform==='win32'?'python':'python3'),['web/construire.py',dir],{cwd:root,encoding:'utf8'})
assert.equal(run.status,0,run.stderr)
const charger=async code=>import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
const worker=await charger(readFileSync(join(dir,'index.js'),'utf8')+'\nexport {preparerRequete,SCRIPT,IA}')
rmSync(dir,{recursive:true})
const ui=await charger(worker.SCRIPT+'\nexport {WEBPLAN,initialiser,post,notes,identifiants,bilan,bilanFinal,lignesModele,wordWeb,produirePDF,planCabinet,validateFile}')
const config={...ui.WEBPLAN,ready:true},contrat=config.fiche
const items=Object.fromEntries(config.plan.flatMap(g=>g.items.map(r=>[r.id,r])))
const ligne=(k,text,source,i)=>({section:k,id:'r'+i,source,text,quote:text,issue:'',suggested:k})
function dossier(){
  const rows=[ligne('passation','Note brute écartée ensuite',0,1),ligne('ecole','Écrit lentement',1,2),ligne('ignore','Secret ignoré',0,3)]
  const blocks=['Note brute écartée ensuite Secret ignoré','Écrit lentement','','','']
  const s={version:2,seq:3,identity:{name:'Élodie',surname:'Dumont',accord:'f',age:'7 ans',school:'CE1',mask:'Centre Test',birth:'31/03/2019',to:'Tiers privé'},blocks,classified:[...blocks],rows,draft:{},fin:nouvelleFin()}
  for(const [k,text] of [['ecole','Élodie écrit lentement selon sa famille.'],['passation','Élodie Dumont persévère au Centre Test.']]){
    s.draft[k]={text,checked:true,edited:true,warnings:[],fingerprint:empreinte(rows.filter(r=>r.section===k))}
  }
  synchroniserFin(s,items)
  return s
}
const ana=()=>({version:2,fonctionnement:[],echos:[],contrastes:[],hypotheses:[],interactions:[],fils:[],reperes:[{texte:'L’engagement est maintenu.',nature:'Observation',categorie:'Ressource',sources:['passation']}],besoins:[{texte:'Confort du geste.',sources:['ecole']}],themes:['graphisme','praxies','confiance'],vigilances:['Alerte privée fictive']})
const synth=()=>({paragraphes:[{texte:'Élodie persévère dans les activités.',sources:['passation']},{texte:'Sa famille rapporte une lenteur du geste.',sources:['ecole']}],vigilances:[]})
const projet=()=>({axes:[{texte:'Favoriser le confort du geste.',sources:['ecole'],besoin:1}],vigilances:[]})
const data=(s,k)=>donneesFin(s,items,k,contrat)
const req=(s,k)=>worker.preparerRequete({...data(s,k),confirmed:true})
function preparer(s){
  s.fin.analyse={...ana(),cle:s.fin.cle}
  installerFin(s,'synthese',construireTexteFin(data(s,'synthese'),synth()),items)
}
function complet(){
  const s=dossier()
  preparer(s);s.draft.synthese.checked=true
  installerFin(s,'projet',construireTexteFin(data(s,'projet'),projet()),items)
  s.draft.projet.checked=true
  return s
}
test('Aucune génération avant relecture. Aucune note brute ni coordonnée dans la requête',()=>{
  const s=dossier()
  assert.ok(corpsPret(s,items))
  for(const perturber of [c=>c.draft.ecole.checked=false,c=>c.draft.ecole.error='Erreur',c=>c.rows[1].text='Ajout',c=>c.rows[2].section='revoir',c=>c.blocks[0]+='X']){
    const c=structuredClone(s);perturber(c)
    assert.throws(()=>data(c,'analyse'))
  }
  s.fin.synthese='Consigne privée';s.fin.projet='Priorité privée'
  const a=req(s,'analyse')
  assert.deepEqual(JSON.parse(a.input).sujet,{prenom:'Élodie',pronom:'elle',age:'7 ans',classe:'CE1'})
  assert.doesNotMatch(a.input,/brute|Secret|Dumont|Centre Test|Tiers privé|2019|privée|exemples/)
  assert.match(a.input,/persévère/)
  assert.equal(a.store,false)
  assert.equal(a.text.format.strict,true)
})
test('Les deux consignes sont indépendantes y compris lorsque l’une ou les deux sont vides',()=>{
  for(const ca of ['','Synthèse seulement'])for(const cb of ['','Projet seulement']){
    const s=dossier();s.fin.synthese=ca;s.fin.projet=cb;synchroniserFin(s,items);preparer(s)
    const a=JSON.parse(req(s,'synthese').input)
    assert.equal(a.consigne,ca);assert.equal(a.exemples_de_style.length,3)
    assert.doesNotMatch(JSON.stringify(a),/Projet seulement|synthese_validee/)
    assert.throws(()=>req(s,'projet'))
    s.draft.synthese.text='Synthèse corrigée par la praticienne.';s.draft.synthese.checked=true
    const b=JSON.parse(req(s,'projet').input)
    assert.equal(b.consigne,cb);assert.equal(b.synthese_validee,s.draft.synthese.text)
    assert.doesNotMatch(JSON.stringify(b),/Synthèse seulement|persévère dans les activités/)
    assert.equal(b.exemples_de_style.length,2)
    assert.notDeepEqual(a.exemples_de_style,b.exemples_de_style)
  }
})
test('Le relais rejette une synthèse non validée et un projet sans indication',()=>{
  const p={...data(complet(),'projet'),confirmed:true}
  for(const cas of [{confirmed:false},{relu:false},{validee:false},{suivi:'non'},{synthese:' '},{analyse:null},{bilan:[{id:'synthese',texte:'x'}]},{bilan:[...p.bilan,...p.bilan]}])
    assert.throws(()=>worker.preparerRequete({...p,...cas}))
  const recu=worker.preparerRequete({...p,notes:'brut',ancienneVersion:'ne jamais envoyer',sujet:{...p.sujet,nom:'Dumont'}})
  assert.doesNotMatch(recu.input,/brut|jamais envoyer|Dumont/)
})
test('Un changement du bilan invalide la fiche et les deux validations sans écraser les textes',()=>{
  const s=complet();const sauvegarde=structuredClone(s.draft)
  assert.ok(finValide(s))
  s.draft.ecole.text='Version la plus récente.'
  synchroniserFin(s,items)
  assert.equal(s.fin.analyse,undefined)
  for(const k of ['projet','synthese']){assert.equal(s.draft[k].text,sauvegarde[k].text);assert.ok(s.draft[k].perime);assert.ok(!s.draft[k].checked)}
  assert.match(req(s,'analyse').input,/plus récente/)
  assert.doesNotMatch(req(s,'analyse').input,/lentement/)
  assert.throws(()=>data(s,'projet'))
})
test('Modifier la consigne de projet préserve la synthèse. Réviser la synthèse impose une relecture du projet',()=>{
  const s=complet()
  s.fin.projet='Objectifs progressifs';synchroniserFin(s,items)
  assert.ok(estRelu(s,'synthese'));assert.ok(!estRelu(s,'projet'))
  assert.ok(s.fin.analyse)
  const texte=s.draft.projet.text
  installerFin(s,'projet',construireTexteFin(data(s,'projet'),projet()),items)
  assert.ok(estRelu(s,'synthese'));assert.equal(s.draft.projet.prev.text,texte)
  s.draft.projet.checked=true
  s.fin.synthese='Valoriser la persévérance.';synchroniserFin(s,items)
  assert.ok(!estRelu(s,'synthese')&&!estRelu(s,'projet'))
  assert.ok(s.fin.analyse)
  assert.throws(()=>data(s,'projet'))
})
test('Non indiqué exclut le projet du PDF et du Word sans supprimer la rédaction',()=>{
  const s=complet()
  s.fin.suivi='non';synchroniserFin(s,items)
  assert.ok(finValide(s));assert.throws(()=>req(s,'projet'))
  assert.ok(s.draft.projet.text)
  const output=textesDuDocument(s,Object.keys(s.draft))
  assert.ok(output.synthese);assert.ok(!Object.hasOwn(output,'projet'))
  s.fin.suivi='envisage';synchroniserFin(s,items)
  assert.ok(!finValide(s))
  assert.match(construireTexteFin(data(s,'projet'),projet()).text,/est envisagé/)
})
test('Les rubriques absentes et les liens fictifs entre axes et besoins sont refusés',()=>{
  const s=complet(),p=data(s,'projet')
  for(const axe of [{sources:['graphisme']},{besoin:2},{sources:['passation']},{sources:[]},{texte:'[Prénom] joue.'}]){
    const r=projet();Object.assign(r.axes[0],axe)
    assert.throws(()=>construireTexteFin(p,r))
  }
  const ancien=s.draft.projet.text
  assert.throws(()=>construireTexteFin(p,{axes:[],vigilances:['Bilan insuffisant']}),/insuffisant/)
  assert.equal(s.draft.projet.text,ancien)
})
test('Six exemples côté serveur, trois synthèses ou deux projets, aucun dans la fiche ni dans le code navigateur',()=>{
  const s=complet()
  assert.equal(worker.IA.fin.exemples.length,6)
  for(const ex of worker.IA.fin.exemples)assert.ok(!worker.SCRIPT.includes(ex.synthese))
  const a=JSON.parse(req(s,'synthese').input).exemples_de_style
  s.fin.analyse.themes=['relation','developpement']
  const b=JSON.parse(req(s,'synthese').input).exemples_de_style
  assert.notDeepEqual(a,b);assert.equal(new Set(b).size,3)
  assert.ok(!req(s,'analyse').input.includes('exemples_de_style'))
})
test('Page 4, sauvegarde réouverte et exclusion des consignes et de l’analyse des documents',async()=>{
  const s=complet();s.fin.projet='Mention privée uniquement';synchroniserFin(s,items)
  ui.initialiser(config,s)
  assert.match(ui.bilan(),/data-consigne="synthese"/)
  assert.match(ui.bilanFinal(),/Analyse clinique intermédiaire/)
  assert.match(ui.bilanFinal(),/Alerte privée fictive/)
  assert.match(titreHistorique({page:3,dossier:s,date:Date.now()}),/Bilan final/)
  const copie=JSON.parse(JSON.stringify(s));ui.validateFile(copie);verifierFin(copie,items,contrat)
  assert.equal(copie.fin.projet,s.fin.projet);assert.deepEqual(copie.fin.analyse,s.fin.analyse)
  const textes=textesDuDocument(s,Object.keys(s.draft))
  const lignes=ui.lignesModele(s.identity,textes,ui.planCabinet(config.plan),{})
  assert.doesNotMatch(JSON.stringify(lignes),/Alerte privée fictive|Mention privée uniquement|Note brute|Secret ignoré/)
  assert.match(JSON.stringify(lignes),/Élodie persévère dans les activités/)
  const word=await ui.wordWeb(s.identity,textes).text()
  assert.match(word,/Favoriser le confort/);assert.doesNotMatch(word,/Alerte privée|Mention privée/)
  const pdf=ui.produirePDF(s.identity,textes,ui.planCabinet(config.plan),{},false)
  assert.ok(pdf.size>15000)
})
test('Le prénom accompagne le classement après confirmation, le nom reste filtré',async t=>{
  const s=dossier()
  ui.initialiser(config,s)
  assert.doesNotMatch(ui.notes(),/Masquer le prénom à l’IA|masquerPrenom/)
  const out=[]
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    const p=worker.preparerRequete(JSON.parse(options.body))
    out.push(JSON.parse(p.input))
    return Response.json({extraits:[]})
  })
  await ui.post('sort',{blocks:['Élodie Dumont joue.','Dort bien.','','',''],ai:true,confirmed:true,private:ui.identifiants()})
  assert.equal(out.length,2)
  for(const lot of out)assert.equal(lot[0].sujet.prenom,'Élodie')
  assert.match(out[1][0].texte,/1:Élodie 2:\[PERSONNE\] 3:joue/)
})
test('Un brouillon ouvert dans un autre dossier ne récupère aucune analyse précédente',()=>{
  const s=complet();ui.initialiser(config,s);assert.match(ui.bilanFinal(),/Alerte privée/)
  const autre=dossier();autre.identity.name='Loïs';ui.initialiser(config,autre)
  assert.doesNotMatch(ui.bilanFinal(),/Alerte privée|Favoriser le confort/)
  assert.ok(!data(autre,'synthese').analyse)
})
test('Le schéma de chaque appel limite les renvois aux seules rubriques non vides de ce dossier',()=>{
  const s=complet()
  for(const [t,champs] of [['analyse',['reperes','besoins']],['synthese',['paragraphes']],['projet',['axes']]]){
    const schema=req(s,t).text.format.schema.properties
    for(const nom of champs)assert.deepEqual(schema[nom].items.properties.sources.items.enum.slice().sort(),['ecole','passation'])
  }
  const autre=dossier();autre.draft.ecole.text=''
  assert.deepEqual(req(autre,'analyse').text.format.schema.properties.reperes.items.properties.sources.items.enum,['passation'])
  assert.equal(req(s,'analyse').text.format.schema.properties.reperes.items.properties.sources.items.enum.length,2)
})
test('Les nombres nouveaux déclenchent une alerte hors compte rendu',()=>{
  const p=data(complet(),'synthese'),rep=synth()
  rep.paragraphes[0].texte='À 7 ans, Élodie prend le temps de réfléchir.'
  assert.deepEqual(construireTexteFin(p,rep).warnings,[])
  rep.paragraphes[1].texte='Elle écrit 32 mots.'
  const texte=construireTexteFin(p,rep)
  assert.match(texte.warnings[0],/Paragraphe 2 · Valeur numérique/)
  assert.doesNotMatch(texte.text,/Valeur numérique/)
  assert.ok(!texte.checked)
})
test('Les orientations manuelles restent visibles sans titre de projet quand le suivi est non indiqué',async()=>{
  const s=complet()
  s.fin.suivi='non'
  ui.initialiser(config,s)
  const textes={...textesDuDocument(s,Object.keys(s.draft)),orientations:'Indication manuelle.'}
  const lignes=ui.lignesModele(s.identity,textes,ui.planCabinet(config.plan),{})
  for(const sortie of [JSON.stringify(lignes),await ui.wordWeb(s.identity,textes).text()]){
    assert.match(sortie,/ORIENTATIONS/)
    assert.match(sortie,/Indication manuelle/)
    assert.doesNotMatch(sortie,/PROJET DE SOIN|Favoriser le confort/)
  }
})
