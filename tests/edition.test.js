import test from 'node:test'
import assert from 'node:assert/strict'
import {ajouterObservation,modifierObservation,memoriserClassement,retablirClassement,empreinte,fusion,scission} from '../static/etat.js'
import {initialiser,notes,review,bilan,proteger,permis,isolerBrouillons,migrerAnnexe,validateFile} from '../static/plume.js'
import {planCabinet,analyserBilan} from '../static/reprise.js'
import {produirePDF} from '../static/pdf.js'
import {annexeFixe,sansAnnexe} from '../static/annexe.js'
const groupe=(label,...items)=>({title:label,label,items})
const sommeil={id:'sommeil',label:'Sommeil',anamnese:true},repas={id:'alimentation',label:'Alimentation',anamnese:true}
const passation={id:'passation',label:'Au cours des épreuves'}, posture={id:'posture',label:'Organisation posturale'}
const config={sources:['Libres','Anamnèse','S1','S2','Trame'],plan:[
  groupe('Anamnèse',repas,sommeil),groupe('Observations',{id:'entretien',label:'Entretien'},passation),
  groupe('Tonus',posture,{id:'fond',label:'Tonus de fond'}),groupe('Motricité globale',{id:'dynamique',label:'Marche'})]}
function dossier(texte=''){
  const blocks=['',texte,'','','']
  const s={version:2,seq:0,identity:{signature:'Signataire'},blocks,classified:[...blocks],draft:{},sortMode:'ia',rows:[]}
  initialiser(config,s)
  return s
}
function extrait(s,texte,source=1){
  const r={source,id:'r'+(++s.seq),text:texte,quote:texte,section:'sommeil',issue:'',suggested:'sommeil'}
  s.rows.push(r)
  return r
}
test('nouvelle fiche d’entretien, origine exclusive, correction, annulation et restauration du bloc',()=>{
  const s=dossier(),avant=memoriserClassement(s)
  const r=ajouterObservation(s,repas,'  Repas simples. ')
  assert.equal(r.source,1)
  assert.equal(r.section,'alimentation')
  assert.equal(s.blocks[1],'• Repas simples.')
  const ajoute=memoriserClassement(s)
  modifierObservation(s,r,'Repas variés.')
  proteger()
  validateFile(s)
  assert.equal(r.quote,r.text)
  assert.equal(r.initialQuote,'Repas simples.')
  assert.equal(s.blocks[1],'• Repas variés.')
  assert.deepEqual(s.classified,s.blocks)
  assert.match(notes(),/Repas variés/)
  assert.match(review('classe'),/<h3>Alimentation<\/h3>/)
  assert.doesNotMatch(review(),/readonly/)
  retablirClassement(s,ajoute)
  assert.equal(s.rows[0].text,'Repas simples.')
  assert.equal(s.blocks[1],s.classified[1])
  retablirClassement(s,avant)
  assert.equal(s.blocks[1],'')
  assert.equal(s.rows.length,0)
  assert.equal(ajouterObservation(s,passation,'À son rythme.').source,5)
  assert.equal(s.blocks[1],'')
  assert.ok(!permis('alimentation',5)&&!permis('sommeil',0))
})
test('deux citations identiques, effacement transitoire et correction ciblée dans une dictée',()=>{
  const s=dossier('  Nuit calme. • Nuit calme. Fin.')
  const a=extrait(s,'Nuit calme.'),b=extrait(s,'Nuit calme.')
  const c=ajouterObservation(s,sommeil,'Nuit calme.')
  modifierObservation(s,b,'')
  modifierObservation(s,b,'Un réveil.')
  modifierObservation(s,a,'Pas de réveil.')
  modifierObservation(s,c,'Sieste.')
  assert.equal(s.blocks[1],'  Pas de réveil. • Un réveil. Fin.\n• Sieste.')
  assert.deepEqual(s.classified,s.blocks)
  proteger()
  assert.ok(s.rows.every(r=>r.section==='sommeil'))
  const prev=s.blocks[1]
  s.classified[1]='ancien'
  assert.throws(()=>modifierObservation(s,b,'Nouveau'),/Actualisez/)
  assert.equal(s.blocks[1],prev)
  assert.equal(b.text,'Un réveil.')
})
test('reclassement forcé avec doublon et modification du second extrait',()=>{
  const s=dossier('Identique. Identique.')
  const a=extrait(s,'Identique.'),b=extrait(s,'Identique.')
  b.touched=true;b.section='alimentation';b.initialQuote='Origine.'
  const entree=[{...a},{...a}]
  s.rows=fusion(s,entree,true)
  assert.deepEqual(s.rows.map(x=>x.section),['sommeil','alimentation'])
  assert.equal(s.rows[1].initialQuote,'Origine.')
  modifierObservation(s,s.rows[1],'Seconde note.')
  assert.equal(s.blocks[1],'Identique. Seconde note.')
})
test('scission, reprise avec titres et archivage d’un texte devenu obsolète',()=>{
  const s=dossier('Sommeil : Réveil. Rêve.')
  s.sortMode='reprise'
  const r=extrait(s,'Réveil. Rêve.')
  s.rows=scission(s,r,7)
  for(const x of s.rows)x.section='sommeil'
  s.draft.sommeil={text:'Ancienne version.',fingerprint:empreinte(s.rows)}
  modifierObservation(s,s.rows[1],'Sieste.')
  ajouterObservation(s,repas,'Diversification.')
  proteger();isolerBrouillons()
  assert.equal(s.archives.sommeil,'Ancienne version.')
  assert.ok(!s.draft.sommeil)
  assert.equal(s.blocks[1],'Sommeil : Réveil. Sieste.\nAlimentation : Diversification.')
  const scan=analyserBilan(s.blocks,{sommeil,alimentation:repas})
  assert.deepEqual(scan.rows.map(r=>r.section),['sommeil','alimentation'])
})
test('le bouton de confirmation mentionne le groupe et le paragraphe, même sur un plan ancien',()=>{
  const s=dossier()
  for(const id of ['posture','passation','revoir'])Object.assign(extrait(s,'Test',0),{section:'revoir',suggested:id})
  const html=review()
  assert.ok(html.includes('Confirmer · Observations - Au cours des épreuves'))
  assert.ok(html.includes('Confirmer · Motricité globale - Organisation posturale'))
  assert.equal((html.match(/Confirmer · /g)||[]).length,2)
  const plan=planCabinet(config.plan)
  assert.deepEqual(plan[2].items.map(r=>r.id),['fond'])
  assert.deepEqual(plan[3].items.map(r=>r.id),['posture','dynamique'])
})
test('un ancien dossier conserve ses textes sur la page Notes sans créer de seconde annexe',()=>{
  const s=dossier()
  s.draft.principes={text:'Ancienne notice'}
  Object.assign(extrait(s,'Liste antérieure',5),{section:'epreuves'})
  migrerAnnexe(s);migrerAnnexe(s);validateFile(s)
  assert.equal(s.rows.length,0)
  assert.match(notes(),/Ancienne notice\nListe antérieure/)
  const html=bilan()
  assert.equal(html.split(annexeFixe.titre).length,2)
  assert.ok(html.indexOf('Signataire')<html.indexOf(annexeFixe.titre))
  assert.doesNotMatch(html,/Ancienne notice|Liste antérieure/)
  assert.doesNotMatch(review(),/PRINCIPES DU BILAN/)
})
test('annexe du cabinet uniquement en fin de texte et un seul feuillet PDF après le corps',async()=>{
  const a=annexeFixe
  const texte=[a.titre,a.intro,a.legende,...a.tests,a.mention].join('\n')
  assert.equal(sansAnnexe('Conservé.\n'+texte),'Conservé.')
  assert.equal(sansAnnexe('Conservé.\n'+texte.replaceAll(' ','\n ')),'Conservé.')
  assert.equal(sansAnnexe(texte+'\nCommentaire.'),texte+'\nCommentaire.')
  for(const brouillon of [false,true]){
    const pdf=produirePDF({},{fond:'Observation.',principes:'Autre notice'},config.plan,{},brouillon)
    const b=Buffer.from(await pdf.arrayBuffer()).toString('latin1')
    assert.equal(b.match(/\/Annexe Do/g).length,1)
    assert.equal(b.match(/\/Type \/Page /g).length,2)
    assert.ok(b.includes('+Calibri-Italic')&&b.includes('+Calibri-Bold'))
  }
})
