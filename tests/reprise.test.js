import test from 'node:test'
import assert from 'node:assert/strict'
import {analyserBilan,planCabinet,texteConserve} from '../static/reprise.js'
import {produirePDF} from '../static/pdf.js'
const groupe=(...ids)=>({title:'Groupe',items:ids.map(id=>({id,label:id,anamnese:['sommeil','famille'].includes(id)}))})
const plan=[groupe('sommeil','famille'),groupe('entretien','passation'),groupe('fond'),groupe('posture','dynamique'),groupe('synthese')]
const index=Object.fromEntries(plan.flatMap(g=>g.items.map(r=>[r.id,r])))
const rapport=['OBSERVATIONS TRANSVERSALES AU COURS DU BILAN\nContact facile.\nTout au long de la passation, le ballon reste visible.\nOBSERVATION DE L’ORGANISATION POSTURALE\nLe ramper alterné est\nréalisé sur le tapis.\nTONUS DE FOND : c’est l’état de tension au repos.\nRelâchement possible.',
  'Anamnèse : L’entretien a eu lieu avec la famille :\nEnvironnement familial : Deux enfants.\nSommeil : Réveils en début de nuit.','','','']
test('respect des titres, des définitions et des sauts de ligne',()=>{
  const {detecte,rows,meta}=analyserBilan(rapport,index)
  assert.ok(detecte)
  assert.deepEqual(rows.map(r=>r.section),['entretien','passation','posture','fond','famille','sommeil'])
  assert.match(meta.intro,/entretien/);assert.match(meta.defs.fond,/tension/)
  assert.equal(texteConserve(rows.filter(r=>r.section==='posture')).text,'Le ramper alterné est réalisé sur le tapis.')
  for(const r of rows)assert.ok(rapport[r.source].includes(r.quote))
  assert.deepEqual(planCabinet(plan)[2].items.map(r=>r.id),['fond'])
  assert.deepEqual(planCabinet(plan)[3].items.map(r=>r.id),['posture','dynamique'])
  assert.deepEqual(planCabinet(planCabinet(plan)),planCabinet(plan))
})
test('un titre familial hors entretien ne permet aucune attribution parentale',()=>{
  const d=analyserBilan(['Anamnèse : L’entretien a été fait avec le papa :\nSommeil : Exemple.\nEnvironnement familial : Exemple.',''],index)
  assert.equal(d.meta.intro,'')
  assert.ok(d.rows.every(r=>r.section==='revoir'&&r.suggested==='revoir'))
  assert.ok(!analyserBilan(['Corps et tonus.','Réveils'],index).detecte)
})
test('une trame et un énoncé interrogatif restent à confirmer',()=>{
  const d=analyserBilan(['TONUS DE FOND\nÀ confirmer ?','','','','OBSERVATION DE L’ORGANISATION POSTURALE\nEssai.'],index)
  assert.ok(d.rows.every(r=>r.issue&&r.section==='revoir'))
})
test('export du texte retenu seulement, brouillon multipage sans signature, table xref exacte',async()=>{
  const donnees={name:'N° 1',signature:'SIGNATURE',mask:'INTERDIT'}
  const textes={sommeil:'Une nuit complète.',posture:'Exemple d’une ligne très longue. '.repeat(400),ignore:'EXCLU'}
  const hexa=s=>Buffer.from(s).toString('hex')
  for(const brouillon of [true,false]){
    const pdf=produirePDF(donnees,textes,plan,{},brouillon)
    const b=Buffer.from(await pdf.arrayBuffer()).toString('latin1')
    assert.equal(pdf.type,'application/pdf');assert.ok(b.startsWith('%PDF-1.6'))
    assert.ok(b.match(/\/Type \/Page /g).length>2)
    assert.equal(b.includes(hexa('SIGNATURE')),!brouillon)
    assert.equal(b.includes(hexa('Document de travail')),brouillon)
    assert.ok(!b.includes(hexa('INTERDIT'))&&!b.includes(hexa('EXCLU')))
    const offset=Number(b.match(/startxref\n(\d+)/)[1])
    assert.equal(b.slice(offset,offset+4),'xref')
    ;[...b.slice(offset).matchAll(/(\d{10}) 00000 n/g)].forEach(([_,pos],i)=>assert.ok(b.startsWith((i+1)+' 0 obj',Number(pos))))
  }
})
