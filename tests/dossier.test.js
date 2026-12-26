import test from 'node:test'
import assert from 'node:assert/strict'
import {chiffrer,ouvrir,h} from '../static/lib.js'
import {fusion,scission,empreinte} from '../static/etat.js'

const raw=(text='courir',source=0)=>({id:'r1',section:'dynamique',text,quote:text,source,issue:''})
const init=()=>({seq:1,rows:[{...raw(),text:'Édition manuelle',touched:true}],draft:{dynamique:{text:'Le texte est conservé.'}}})
test('un nouvel extrait ne remplace ni les corrections ni le paragraphe',()=>{
  let state=init(),old=empreinte(state.rows)
  state.rows=fusion(state,[raw(),raw('autre')])
  assert.equal(state.rows[0].text,'Édition manuelle')
  assert.equal(state.draft.dynamique.text,'Le texte est conservé.')
  assert.equal(old,empreinte(state.rows.slice(0,1)))
  assert.notEqual(old,empreinte(state.rows))
  assert.equal(new Set(state.rows.map(r=>r.id)).size,2)
})
test('une nouvelle alerte l’emporte sur une acceptation antérieure',()=>{
  const state=init()
  const [r]=fusion(state,[{...raw(),issue:'Conflit',section:'revoir'}])
  assert.equal(r.section,'revoir')
})
test('mêmes mots dans une autre séance, pas de réutilisation',()=>{
  const state=init()
  assert.equal(fusion(state,[raw('courir',2)])[0].text,'courir')
})
test('scission puis retour aux notes sans perte',()=>{
  const state=init(), entree=raw('course et ballon')
  state.rows=scission(state,entree,6)
  state.rows[1].section='ballon'
  state.rows.push({...raw('ajout',5),id:'r4'})
  const result=fusion(state,[entree])
  assert.deepEqual(result.map(r=>r.section),['revoir','ballon','dynamique'])
  assert.equal(result[1].parentQuote,'course et ballon')
})
test('mots identiques répétés, corrections distinctes',()=>{
  const state=init()
  state.rows.push({...raw(),id:'r2',text:'B'})
  assert.deepEqual(fusion(state,[raw(),raw()]).map(r=>r.text),['Édition manuelle','B'])
})
test('sauvegarde Web Crypto et restauration intégrale',async()=>{
  const state=init(),pass='uniquement-pour-ce-test'
  const buf=await (await chiffrer(state,pass)).arrayBuffer()
  assert.ok(!new TextDecoder().decode(buf).includes('Édition manuelle'))
  assert.deepEqual(await ouvrir(buf,pass),state)
  await assert.rejects(ouvrir(buf,'erreur de saisie'))
})
test('le texte libre reste une donnée',()=>assert.equal(h('<b>&"'), '&lt;b&gt;&amp;&quot;'))

import {initialiser,notes,review,bilan,validateFile} from '../static/plume.js'
const conf={sources:['Libres','Parents','Séance 1','Séance 2','Trame'],ready:false,
  plan:[{title:'Tonus',label:'Tonus',items:[{id:'fond',label:'Détente',rule:'Ballant'}]},
        {title:'Moteur',label:'Global',items:[{id:'dynamique',label:'Marche',rule:'Marche avant'}]}]}
test('accueil sans clé ni donnée',()=>{
  initialiser(conf)
  const html=notes()
  assert.match(html,/Dicter/)
  assert.match(html,/Essayer un exemple/)
  assert.match(html,/Mode local/)
})
test('un doute bloque la rédaction, le texte libre reste échappé',()=>{
  const state={...init(),draft:{},identity:{},version:1,blocks:['','','','','']}
  state.rows[0].section='revoir';state.rows[0].text='</textarea><b>note'
  initialiser(conf,state)
  validateFile(state)
  const html=review()
  assert.match(html,/id="draft" disabled/)
  assert.doesNotMatch(html,/<b>note/)
  assert.match(html,/&lt;b&gt;note/)
})
test('document avec une seule rubrique, version antérieure et retour au classement',()=>{
  const state=init()
  state.identity={name:'Camille'}
  Object.assign(state.draft.dynamique,{checked:false,warnings:[],fingerprint:empreinte(state.rows),mode:'local',prev:{text:'Avant'}})
  initialiser(conf,state)
  assert.match(bilan(),/Restaurer/)
  assert.match(bilan(),/Camille/)
  assert.doesNotMatch(bilan(),/Détente/)
  assert.match(review(),/Édition manuelle/)
  assert.match(bilan(),/Le texte est conservé/)
  state.rows[0].text='Correction du classement'
  assert.match(bilan(),/Observations modifiées/)
})
import {proteger,isolerBrouillons,permis} from '../static/plume.js'
const conf2={...conf,plan:[...conf.plan,{label:'Anamnèse',title:'Anamnèse',items:[{id:'sommeil',label:'Sommeil',anamnese:true}]}]}
test('deux zones visibles et une seule destination pour l’anamnèse',()=>{
  initialiser(conf2)
  assert.match(notes(),/textarea id="anamnese"/)
  assert.match(notes(),/textarea id="notes"/)
  assert.equal(permis('sommeil',1),true)
  for(const s of [0,2,3,4,5])assert.equal(permis('sommeil',s),false)
  assert.equal(permis('fond',1),true)
})
test('un déplacement ou un import ne peut injecter une note en anamnèse',()=>{
  const state={...init(),blocks:['','Sommeil stable','','',''],rows:[{...raw('Autre séance',2),section:'sommeil',suggested:'sommeil'}]}
  initialiser(conf2,state);proteger()
  assert.equal(state.rows[0].section,'revoir')
  assert.equal(state.rows[0].suggested,'revoir')
  assert.doesNotMatch(review(),/option [^>]*value="sommeil"/)
})
test('une rédaction périmée de l’anamnèse reste hors bilan',()=>{
  const state=init()
  state.draft.sommeil={fingerprint:'ancien',text:'Historiquement'}
  initialiser(conf2,state);isolerBrouillons()
  assert.equal(state.draft.sommeil,undefined)
  assert.equal(state.archives.sommeil,'Historiquement')
  assert.equal(state.draft.dynamique.text,'Le texte est conservé.')
})
