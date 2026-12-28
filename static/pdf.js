import {modeleWord} from './modele.js'
import {identiteBilan,introAnamnese} from './mise-en-page.js'
import {pageFixePDF} from './page-fixe.js'
import {policesPDF} from './polices.js'
import {nomsCabinet,groupesCabinet,planCabinet} from './reprise.js'

// A4, en points, origine en haut. Aucune note brute ni métadonnée de dossier
// n’entre dans les objets PDF. Les fontes sont embarquées pour une lecture hors ligne.
export function produirePDF(info,textes,plan,cadre={},brouillon=false){
  const largeur=595.2,hauteur=841.92,gauche=70.8,droite=524.4,bas=768,taille=10.08,pas=12.22
  const codage=new Map(Array.from('€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ',(c,i)=>[c,128+i]))
  const forme=s=>String(s??'').normalize('NFC').replace(/[\u00a0\u202f\t]/g,' ').replace(/[\u2010\u2011\u2212]/g,'-').replace(/\u00ad/g,'').replace(/ﬁ/g,'fi').replace(/ﬂ/g,'fl').replace(/→/g,'->').replace(/≤/g,'<=').replace(/≥/g,'>=').replace(/\u200b/g,'')
  const octet=c=>{
    const v=c.charCodeAt(0)
    if(v>=32&&v<127||v>=160&&v<=255)return v
    if(codage.has(c))return codage.get(c)
    throw Error('Caractère non pris en charge dans le PDF « '+c+' ». Remplacez-le ou exportez en Word.')
  }
  const hexa=s=>Array.from(s,c=>octet(c).toString(16).padStart(2,'0')).join('')
  const m=(s,f=0,z=taille)=>Array.from(s).reduce((a,c)=>a+policesPDF[f].widths[octet(c)-32],0)*z/1000
  const arr=x=>String(Math.round(x*1000)/1000)
  const pages=[];let page='',y=80.4
  function dessiner(s,x,t,f=0,z=taille,ecart=0){
    if(s)page+='BT /F'+f+' '+arr(z)+' Tf '+arr(ecart)+' Tw 1 0 0 1 '+arr(x)+' '+arr(hauteur-t)+' Tm <'+hexa(s)+'> Tj ET\n'
  }
  function centre(s,t,z=13.8,f=0){
    s=forme(s).replace(/\s+/g,' ').trim()
    if(!s)return
    z=Math.min(z,(droite-gauche)*z/m(s,f,z))
    if(z<7)throw Error('Raccourcissez la ligne centrée de l’en-tête du bilan.')
    dessiner(s,(largeur-m(s,f,z))/2,t,f,z)
  }
  function ligne(t,l=69.36,r=525.84){
    page+='0.5 w '+arr(l)+' '+arr(hauteur-t)+' m '+arr(r)+' '+arr(hauteur-t)+' l S\n'
  }
  function suivante(){
    if(!page)return
    if(brouillon){page+='q 0.35 g\n';centre('Document de travail · à relire · non signé',806,8.5);page+='Q\n'}
    pages.push(page);page='';y=80.4
  }
  const place=h=>{if(y+h>bas)suivante()}
  function lignes(s,f,z,l,premiere=l){
    const mots=forme(s).trim().split(/\s+/u).filter(Boolean)
    const result=[];let courant='',max=premiere
    for(let mot of mots){
      const large=m(mot,f,z)
      if((courant||max<l)&&m(courant+(courant?' ':'')+mot,f,z)>max){
        result.push(courant);courant='';max=l
      }
      if(large>max){
        for(const c of mot){
          if(m(courant+c,f,z)>max){result.push(courant);courant='';max=l}
          courant+=c
        }
      }else courant+=(courant?' ':'')+mot
    }
    if(courant||!result.length)result.push(courant)
    return result
  }
  function para(texte,{titre='',deux=true,gras=1,trait=true,f=0,z=taille,gap=13.85,juste=true,x=gauche,mini=0,balle=false,inter=pas,aligner=false,puce='•'}={}){
    const nom=forme(titre),label=nom+(nom?(deux?' : ':' '):'')
    const debut=m(label,gras,z)
    const ls=lignes(texte,f,z,droite-x,droite-x-debut)
    place(Math.max(mini,ls.length>=2?inter:0))
    for(let i=0;i<ls.length;i++){
      place(i===ls.length-2&&ls.length>2?inter:0)
      const t=ls[i],entete=i?'':label
      const reste=droite-x-m(entete,gras,z)-m(t,f,z)
      const nb=(t.match(/ /g)||[]).length
      const esp=juste&&i+1<ls.length&&nb>0&&reste/nb<5?Math.max(0,reste/nb):0
      if(balle&&!i)dessiner(puce,x-17,y,0,z)
      if(entete){
        dessiner(entete,x,y,gras,z)
        if(trait)ligne(y+1.6,x,x+m(nom,gras,z))
      }
      dessiner(t,x+(entete?debut:0)+(aligner?reste:0),y,f,z,esp)
      y+=inter
    }
    y+=gap
  }
  const morceaux=t=>forme(t).split(/\r?\n/).map(x=>x.trim()).filter(Boolean)
  const chaine=id=>typeof textes[id]==='string'?textes[id].trim():''
  function chapitre(titre,definition='',sous=false){
    const decal=definition?33:50
    place(decal+pas+(sous?60:25)+5)
    const haut=page?y+5:71
    page+='0.5 w 65.04 '+arr(hauteur-haut-20.16)+' 465.12 20.16 re S\n'
    centre(titre,haut+14.5,13.92,1)
    y=haut+decal
    if(definition)para(definition,{f:2,mini:50,gap:titre===groupesCabinet.lateralite?28:13.85})
  }
  const cabinet=cadre.cabinet||{}
  const haut=cabinet.lignes||[]
  for(const [k,[a,b]] of haut.entries()){
    const t=[83.28,102.96,122.4,141.84,161.28,180.72,200.16][k]
    dessiner(a,gauche,t,0,11.04)
    if(!b)continue
    if(k===3||k===4){
      const x=k===3?98.4:95.52
      page+='q 0.02 0.388 0.757 rg 0.02 0.388 0.757 RG\n'
      dessiner(b,x,t,0,11.04)
      ligne(t+1.6,x,x+m(b,0,11.04));page+='Q\n'
    }else dessiner(b,354,t,0,11.04)
  }
  const n=identiteBilan(info),base=haut.length?232.8:105
  ligne(base)
  y=base+16.32
  centre(modeleWord.titre,y,16.08,1)
  if(n.date){y+=19.92;centre(n.date,y,12)}
  y+=20.64
  const nom=forme(n.nom),suite=forme(n.precision)
  const w=m(nom,1,13.92)+m(suite,0,11.04)
  if(w>droite-gauche){
    centre(nom,y,13.92,1)
    if(suite){y+=16;centre(suite.replace(/^, /,''),y,11.04)}
  }else{
    const x=(largeur-w)/2
    dessiner(nom,x,y,1,13.92);dessiner(suite,x+m(nom,1,13.92),y,0,11.04)
  }
  if(n.classe){y+=18.24;centre(n.classe,y,11.04)}
  ligne(y+3.84);y+=34.1
  if(chaine('motif'))para(chaine('motif'),{titre:modeleWord.titres.motif,gras:0,inter:14,gap:10})
  if(info.to)morceaux(info.to).forEach((t,i)=>para(t,{titre:i?'':'Destinataire(s)',x:i?141.6:gauche,gras:0,inter:16.2,gap:0,juste:false}))
  if(chaine('soins')){
    para('',{titre:modeleWord.titres.soins,gras:0,mini:35,gap:4})
    for(const v of morceaux(chaine('soins')))para(v.replace(/^[-•] */u,''),{x:124,balle:true,puce:'-',gap:0})
    y+=12
  }
  const groupes=planCabinet(plan)
  const ana=groupes.flatMap(g=>g.items).filter(r=>r.anamnese&&chaine(r.id))
  if(ana.length){
    para(introAnamnese(cadre),{titre:'Anamnèse',gras:0,mini:52,gap:11.9})
    for(const r of ana){
      const lib=modeleWord.titres[r.id]||nomsCabinet[r.id]||r.label
      morceaux(chaine(r.id)).forEach((p,i)=>para(p,{titre:i?'':lib,gras:0}))
    }
  }
  const def=modeleWord.defs
  const simple=['entretien','passation','lateralite','temps','rythme','espace','synthese','projet']
  let premier=true
  for(const g of groupes){
    const id=g.items[0]?.id
    const actifs=g.items.filter(r=>!r.anamnese&&!['motif','soins','principes','epreuves'].includes(r.id)&&chaine(r.id))
    if(!actifs.length)continue
    if(premier&&ana.length&&y>500)suivante()
    premier=false
    const orientationSeule=id==='projet'&&!chaine('projet')
    const avecSousTitre=r=>!orientationSeule&&!simple.includes(r.id)&&g.items.length>1
    const definition=['modulation','lateralite','temps','espace','regulation','jeu'].includes(id)?def[id]:''
    chapitre(orientationSeule?'ORIENTATIONS':g.title,definition,avecSousTitre(actifs[0]))
    for(const r of actifs){
      const k=r.id
      const recap=k.startsWith('retenir_')
      if(recap){
        place(44)
        para('Ce que l’on retient :',{f:1,mini:32,gap:4,juste:false})
      }else if(avecSousTitre(r)){
        if(k==='graphisme')place(120)
        if(page&&r!==actifs[0]&&['fond','statique','ballon','oculo'].includes(k))y+=13
        const gras=1
        para(def[k]||'',{titre:modeleWord.titres[k]||nomsCabinet[k]||r.label.toUpperCase(),deux:!!def[k]||k==='posture',gras,f:2,mini:def[k]?65:42,gap:4})
      }
      const pp=morceaux(chaine(k))
      pp.forEach((s,i)=>{
        const balle=/^•\s*/.test(s)
        para(s.replace(/^•\s*/,''),{x:balle?gauche+36:gauche,balle,f:recap?1:0,gap:/^•/.test(pp[i+1]||'')?4:13.85,mini:s.endsWith(':')||k==='projet'&&i===0&&pp.length>1?46:0})
      })
    }
  }
  const signature=brouillon?[]:morceaux(cabinet.signature||info.signature)
  place(45+signature.length*16.2)
  y+=14
  para(modeleWord.fin,{juste:false,gap:20.16})
  for(const s of signature)para(s,{aligner:true,gap:4,juste:false})
  // Un feuillet unique, hors classement. Le brouillon conserve le rappel sur chaque page.
  suivante()
  page='q /Annexe Do Q\n'
  suivante()
  const objets=['','<< /Type /Catalog /Pages 2 0 R >>','',...pageFixePDF.map(s=>atob(s))]
  const formulaire=objets.length-1
  const ajouter=o=>objets.push(o)-1
  const flux=(s,extra='')=>'<< /Length '+s.length+' '+extra+' >>\nstream\n'+s+'\nendstream'
  const ressources=policesPDF.map((p,i)=>{
    const font=ajouter(flux(atob(p.data),'/Filter /FlateDecode /Length1 '+p.bytes))
    const desc=ajouter('<< /Type /FontDescriptor /FontName /'+p.name+' /Flags '+[32,32,96,34][i]+' /FontBBox ['+p.box.join(' ')+'] /ItalicAngle '+(i===2?-12:0)+' /Ascent '+p.ascent+' /Descent '+p.descent+' /CapHeight 680 /StemV 88 /FontFile2 '+font+' 0 R >>')
    const ref=ajouter('<< /Type /Font /Subtype /TrueType /BaseFont /'+p.name+' /FirstChar 32 /LastChar 255 /Encoding /WinAnsiEncoding /Widths ['+p.widths.join(' ')+'] /FontDescriptor '+desc+' 0 R >>')
    return '/F'+i+' '+ref+' 0 R'
  }).join(' ')
  const refs=pages.map((s,i)=>{
    const fixe=i===pages.length-1?' /XObject << /Annexe '+formulaire+' 0 R >>':''
    const n=ajouter(flux(s))
    return ajouter('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+largeur+' '+hauteur+'] /Resources << /Font << '+ressources+' >>'+fixe+' >> /Contents '+n+' 0 R >>')+' 0 R'
  })
  objets[2]='<< /Type /Pages /Count '+pages.length+' /Kids ['+refs.join(' ')+'] >>'
  let pdf='%PDF-1.6\n%\xe2\xe3\xcf\xd3\n',index='xref\n0 '+objets.length+'\n0000000000 65535 f \n'
  for(let i=1;i<objets.length;i++){
    index+=String(pdf.length).padStart(10,'0')+' 00000 n \n'
    pdf+=i+' 0 obj\n'+objets[i]+'\nendobj\n'
  }
  pdf+=index+'trailer\n<< /Size '+objets.length+' /Root 1 0 R >>\nstartxref\n'+pdf.length+'\n%%EOF\n'
  return new Blob([Uint8Array.from(pdf,c=>c.charCodeAt(0))],{type:'application/pdf'})
}
