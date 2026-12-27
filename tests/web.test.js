import assert from 'node:assert/strict'
import {readFileSync,readdirSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {spawnSync} from 'node:child_process'
import test from 'node:test'
const source=readFileSync(new URL('../Essayer-Plume.html',import.meta.url),'utf8').split('<script type="module">')[1].split('</script>')[0]
const moduleSrc=source+'\ninitialiser(WEBPLAN);export {classerWeb,redigerWeb,wordWeb,masquerWeb,notes,WEBPLAN};'
const moteur=await import('data:text/javascript;base64,'+Buffer.from(moduleSrc).toString('base64'))
test('HTML autonome et séparation stricte', async()=>{
  assert.equal(moteur.WEBPLAN.ready,false)
  assert.ok(moteur.notes().includes('id="anamnese"'))
  const blocks=['Sommeil agité','Sommeil paisible','Marche sur la ligne','','']
  const rows=await moteur.classerWeb({blocks})
  assert.deepEqual(rows.map(x=>x.section),['revoir','sommeil','dynamique'])
  await assert.rejects(moteur.redigerWeb({section:'sommeil',facts:[{...rows[0],section:'sommeil'}],anamnese:blocks[1]}))
  const texte=await moteur.redigerWeb({section:'sommeil',facts:[rows[1]],anamnese:blocks[1]})
  assert.equal(texte.text,'Sommeil paisible.')
  assert.equal(moteur.masquerWeb('Fictif (03/02/2018)',{name:'Fictif'}),'[PERSONNE] ([DATE])')
})
test('les huit dossiers passent dans la version autonome',async()=>{
  const base=new URL('./cas/',import.meta.url)
  let n=0,nok=0
  for(const dossier of readdirSync(base)){
    const ref=JSON.parse(readFileSync(new URL(dossier+'/attendu.json',base)))
    const blocks=[0,1,2,3,4].map(i=>ref.filter(x=>x.source===i).map(x=>x.note).join(' • '))
    const res=await moteur.classerWeb({blocks})
    for(const [j,gold] of ref.entries()){
      const sel=res.filter(r=>r.unit===j+1)
      if(sel.length===1&&sel[0].section===gold.section)nok++
      for(const row of sel)if(row.section!=='revoir')assert.equal(row.section,gold.section)
      n++
    }
  }
  assert.equal(n,162);assert.equal(nok,156)
})
test('Word autonome lisible, caractères spéciaux, pas de notes cachées',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'plume-'))
  try{
    const path=join(dir,'exemple.docx')
    const blob=moteur.wordWeb({name:'Test & École',signature:'TestSignature'},{motif:'Mouvement',sommeil:'Serein.',revoir:'SECRET'})
    writeFileSync(path,new Uint8Array(await blob.arrayBuffer()))
    const r=spawnSync(process.env.PYTHON||(process.platform==='win32'?'python':'python3'),['-c',
      'import sys,zipfile,xml.etree.ElementTree as ET\nz=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None\nfor n in z.namelist():ET.fromstring(z.read(n))\nt=z.read("word/document.xml").decode();assert "Test &amp; École" in t and "SECRET" not in t and t.index("Mouvement")<t.index("Serein.")<t.index("Je vous remercie de votre confiance")<t.index("PRINCIPES DU BILAN");assert t.count("<w:sectPr>")==2 and t.count("Échelle DF-MOT")==1 and t.count("Santucci / de Bender")==1 and t.count("PRINCIPES DU BILAN")==1 and "Calibri" in t',path],{encoding:'utf8'})
    assert.equal(r.status,0,r.stderr)
  }finally{rmSync(dir,{recursive:true,force:true})}
})
