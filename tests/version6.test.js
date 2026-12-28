import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {ecouterZoom,bornerZoom} from '../static/zoom.js'
import {scellerVersion,lireVersion,dixDernieres,titreHistorique,libellesHistorique} from '../static/historique.js'
const source=readFileSync(new URL('../Essayer-Plume.html',import.meta.url),'utf8').split('<script type="module">')[1].split('</script>')[0].replace('HORS_LIGNE=true','HORS_LIGNE=false')
const ui=await import('data:text/javascript;base64,'+Buffer.from(source+'\ninitialiser({...WEBPLAN,ready:true});export {post,notes,config};').toString('base64'))
test('Le prénom est obligatoire. Pas de champ pour le cabinet ni pour la signature',()=>{
  const html=ui.notes()
  assert.match(html,/<input[^>]*required[^>]*data-field="name"/)
  assert.doesNotMatch(html,/data-field="(?:signature|header|cabinet)"/)
})
test('Zoom tactile, trackpad et bornes sans modifier les données',()=>{
  let zoom=100,pivot,annule=0
  const actions={}
  ecouterZoom({addEventListener:(type,fn)=>actions[type]=fn},(x,y)=>{zoom=bornerZoom(x);pivot=y},()=>zoom)
  const doigts=x=>({touches:[{clientX:0,clientY:45},{clientX:x,clientY:45}],cancelable:true,preventDefault:()=>annule++})
  actions.touchstart(doigts(200));actions.touchmove(doigts(120))
  assert.equal(zoom,60);assert.equal(pivot,45)
  actions.touchmove(doigts(20));assert.equal(zoom,45);actions.touchend()
  actions.touchmove(doigts(220));assert.equal(zoom,45)
  actions.wheel({...doigts(0),ctrlKey:true,deltaY:-300});assert.equal(zoom,150)
  actions.gesturestart(doigts(0));actions.gesturechange({...doigts(0),scale:.5});actions.gestureend()
  assert.equal(zoom,75);assert.equal(annule,6)
})
test('Dix versions les plus récentes et libellé de la page locale',()=>{
  const versions=Array.from({length:14},(_,ordre)=>({date:Math.floor(ordre/2),ordre}))
  assert.deepEqual(dixDernieres(versions).map(x=>x.ordre),[13,12,11,10,9,8,7,6,5,4])
  assert.equal(titreHistorique({page:1,date:new Date(2026,11,27,17,8).getTime(),dossier:{identity:{name:'Camille'}}}),'Bilan Camille · Classement · 27/12/26 - 17:08')
})
test('Relecture et intégrité des sauvegardes chiffrées, clé locale non exportable',async()=>{
  const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt'])
  const v={dossier:{identity:{name:'Camille'},draft:{sommeil:{text:'Sommeil paisible.'}}},page:2}
  const cache=await scellerVersion(key,v)
  assert.deepEqual(await lireVersion(key,cache),v)
  assert.equal(key.extractable,false)
  assert.ok(!new TextDecoder().decode(cache.contenu).includes('Camille'))
  new Uint8Array(cache.contenu)[0]^=1
  await assert.rejects(lireVersion(key,cache))
})
test('Les anciens résumés sont retirés. Les rubriques ordinaires sont harmonisables',async t=>{
  const rubriques=ui.config.plan.flatMap(g=>g.items)
  const resumes=rubriques.filter(x=>x.id.startsWith('retenir_'))
  assert.equal(resumes.length,0)
  assert.ok(rubriques.find(r=>r.id==='synthese').manual)
  const original=globalThis.fetch
  t.after(()=>{globalThis.fetch=original})
  const appels=[]
  globalThis.fetch=async (url,opt)=>{
    assert.equal(url,'/api/ia')
    const p=JSON.parse(opt.body);appels.push(p.task)
    assert.doesNotMatch(opt.body,/Camille|Dubois/)
    assert.equal(p.notes[0].texte,'[SUJET] [PERSONNE] réussit.')
    if(p.task==='style'){
      assert.equal(p.phrases[0].texte,'[SUJET] réussit.')
      return Response.json({phrases:p.phrases})
    }
    return Response.json({phrases:[{texte:'D’après les éléments recueillis, [SUJET] réussit.',ids:['r1']}]})
  }
  for(const {id:section,manual} of rubriques.filter(r=>['fond','corps','dynamique','dexterite','espace','temps'].includes(r.id))){
    assert.ok(!manual)
    const p={section,confirmed:true,ai:true,audit:true,private:{name:'Camille',surname:'Dubois'},facts:[{source:5,section,text:'Camille Dubois réussit.',id:'r1'}]}
    const out=await ui.post('write',p)
    assert.equal(out.text,'Camille réussit.')
    assert.ok(!out.warnings.some(w=>w.includes('indisponible')))
    assert.equal(out.phrases[0].texte,out.text)
  }
  assert.deepEqual(appels,Array(6).fill(['write','style']).flat())
})
test('Deux reprises dans la même minute restent identifiables',()=>{
  const v={date:Date.now(),page:2,dossier:{identity:{name:'Camille'}}}
  const titres=libellesHistorique([v,v,{...v,page:0}])
  assert.match(titres[0],/version 2$/)
  assert.match(titres[1],/version 1$/)
  assert.doesNotMatch(titres[2],/version/)
})
test('Une annulation coupe la requête active et la tentative suivante peut aboutir',async t=>{
  const original=globalThis.fetch, interruption=new AbortController()
  t.after(()=>{globalThis.fetch=original})
  const params={section:'espace',confirmed:true,ai:true,private:{name:'Camille'},facts:[{source:5,section:'espace',text:'Repères acquis.',id:'r1'}]}
  const recus=[]
  globalThis.fetch=async (url,{signal,body})=>{
    recus.push(JSON.parse(body).task)
    if(!signal)return Response.json({phrases:[{texte:'Les repères sont acquis.',ids:['r1']}]})
    assert.equal(signal,interruption.signal)
    return new Promise((ok,ko)=>signal.addEventListener('abort',()=>ko(signal.reason),{once:true}))
  }
  const tentative=ui.post('write',{...params,signal:interruption.signal,audit:true})
  interruption.abort(new Error('Interruption du test'))
  await assert.rejects(tentative,/Interruption du test/)
  assert.equal((await ui.post('write',params)).text,'Les repères sont acquis.')
  assert.deepEqual(recus,['write','write'])
})
