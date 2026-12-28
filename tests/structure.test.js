import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {tmpdir} from 'node:os'
import {spawnSync} from 'node:child_process'
import {citationsVoisines,corrigerLimite} from '../static/etat.js'
const dir=mkdtempSync(join(tmpdir(),'plume-classement-'))
const root=fileURLToPath(new URL('../',import.meta.url))
const run=spawnSync(process.env.PYTHON||(process.platform==='win32'?'python':'python3'),['web/construire.py',dir],{cwd:root,encoding:'utf8'})
assert.equal(run.status,0,run.stderr)
const charger=async code=>import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
const worker=await charger(readFileSync(join(dir,'index.js'),'utf8')+'\nexport {preparerRequete,SCRIPT}')
rmSync(dir,{recursive:true})
const ui=await charger(worker.SCRIPT+'\nexport {WEBPLAN,initialiser,post,review,aVerifier,plagesWeb,documentWeb,unites}')
const init=rows=>ui.initialiser({...ui.WEBPLAN,ready:true},{identity:{},blocks:['','','','',''],rows,draft:{},sortMode:'ia'})
const span=(debut,fin,rubrique,id=1,statut='fait')=>({id,debut,fin,rubrique,statut})

test('mode IA du site, 2 appels, classement commun des séances et aucune frontière de ligne ou puce',async()=>{
  init([])
  const avant=globalThis.fetch
  let vus=[],ref
  try{
    globalThis.fetch=async (url,options)=>{
      assert.equal(url,'/api/ia')
      const body=JSON.parse(options.body), charge=worker.preparerRequete(body)
      vus.push(charge)
      assert.equal(charge.store,false)
      assert.equal(charge.text.format.strict,true)
      assert(!charge.input.includes('NOMPRIVE'))
      assert.equal(JSON.parse(charge.input).length,body.parents?1:2)
      const extraits=body.parents?[span(1,3,'sommeil')]:[span(1,2,'dynamique'),span(3,4,'dynamique'),span(5,6,'graphisme'),span(1,2,'ballon',2)]
      return Response.json({extraits})
    }
    for(const sep of [' ','\n',' • ','\r\n ','\t']){
      const blocks=['Marche seule saute bien tracé net','NOMPRIVE dort bien','Ballon lancé','',''].map(t=>t.replaceAll(' ',sep))
      const rows=await ui.post('sort',{blocks,ai:true,confirmed:true,private:{name:'NOMPRIVE'}})
      assert.equal(vus.length,2)
      assert(!vus[0].input.includes('Marche')&&!vus[1].input.includes('dort'))
      assert.equal(JSON.parse(vus[1].input)[0].texte,'1:Marche 2:seule 3:saute 4:bien 5:tracé 6:net')
      assert.deepEqual(rows.map(r=>r.section),['dynamique','dynamique','graphisme','sommeil','ballon'])
      for(const row of rows)assert(blocks[row.source].includes(row.quote))
      ref??=vus
      assert.deepEqual(vus,ref)
      vus=[]
    }
  }finally{globalThis.fetch=avant}
})
test('ordre strict du cabinet dans À vérifier, tri stable et sans effet sur la source',()=>{
  const keys=['revoir','fond','posture','famille','sante','sommeil','motif','famille','revoir',undefined]
  const rows=keys.map((suggested,i)=>({suggested,section:'revoir',id:'r'+i,source:1,text:'note'+i,quote:'note'+i,issue:'Doute'}))
  init(rows)
  const expected=['r6','r3','r7','r5','r4','r1','r2','r0','r8','r9']
  assert.deepEqual(ui.aVerifier().map(x=>x.id),expected)
  const html=ui.review('revoir')
  assert.deepEqual([...html.matchAll(/data-fact="(r\d+)"/g)].map(m=>m[1]),expected)
  assert.deepEqual(rows.map(r=>r.suggested),keys)
})
test('les intervalles invalides gardent leur contexte et les précisions ne restent pas orphelines',()=>{
  const u={text:'Appui droit stable (avec aide)'}
  for(const rs of [[],[span(1,7,'statique')],[span(1,3,'statique'),span(2,5,'graphisme')],[span(1,3,'statique'),span(4,5,'revoir')]]){
    const bouts=ui.plagesWeb(u,rs)
    assert.equal(bouts.length,1)
    assert.equal(bouts[0][0],u.text)
    assert.equal(bouts[0][1].statut,'limites')
  }
  assert.equal(ui.plagesWeb({text:'Hésite parfois normal à son âge'},[span(1,2,'gnosies'),span(3,6,'gnosies')]).length,1)
})
test('prévisualisation et masquage des identifiants composés sans décalage',()=>{
  const d=ui.documentWeb({text:'Paul du Pont 06 00 00 00 00 dort',source:1,id:1},{private:{mask:'Paul du Pont'}})
  assert.equal(d.texte.split(' ').length,9)
  assert.doesNotMatch(d.texte,/Paul|Pont|06|00/)
  assert.equal(ui.unites(['A\nB','','','',''],true).length,1)
})
test('réunir et déplacer la séparation, sans injection, sans perte, même en anamnèse',()=>{
  const etat=()=>({seq:2,sortMode:'ia',blocks:['','bien dormi mais\nréveil matinal','','',''],rows:['bien dormi mais','réveil matinal'].map((text,i)=>({id:'r'+(i+1),text,quote:text,section:'sommeil',suggested:'sommeil',source:1}))})
  const s=etat()
  assert.throws(()=>corrigerLimite(s,s.rows[0],2))
  corrigerLimite(s,s.rows[0],10)
  assert.deepEqual(s.rows.map(x=>x.quote),['bien dormi','mais\nréveil matinal'])
  assert(s.rows.every(x=>x.section==='revoir'&&s.blocks[1].includes(x.text)))
  corrigerLimite(s,s.rows[0])
  assert.equal(s.rows[0].text,s.blocks[1])
  const t=etat()
  t.rows[1].source=0
  assert.equal(citationsVoisines(t,t.rows[0]),null)
  t.rows[1].source=1;t.rows[1].text='réécrit'
  assert.equal(citationsVoisines(t,t.rows[0]),null)
})
