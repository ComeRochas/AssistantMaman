import {finales,indications,validerFiche} from './final.js'
import {nouvelleFin,enCoursDeFin,idsCorps,estRelu,corpsPret,syntheseValide,finValide,invaliderFin,synchroniserFin,verifierFin,donneesFin,construireTexteFin,installerFin,textesDuDocument} from './dossier-final.js'
import {modeleWord} from './modele.js'
import {suiviLocal,libellesHistorique} from './historique.js'
import {bornerZoom,ecouterZoom} from './zoom.js'
import {identiteBilan,introAnamnese,enteteHTML,finHTML} from './mise-en-page.js'
import {planCabinet,analyserBilan,texteConserve} from './reprise.js'
import {produirePDF} from './pdf.js'
import {annexeFixe} from './annexe.js'
import {migrerPlan9,rubriquesARediger,remplacerBrouillon,parSource,migrerLangage,modifierObservation,ajouterObservation,memoriserClassement,retablirClassement,empreinte,fusion,scission,citationsVoisines,corrigerLimite} from './etat.js'
import {ic,h,$,all,btn,saveBlob,chiffrer,ouvrir} from './lib.js'

let config, rubriques, etat, ai=false, audit=true, change=false, timer, rec=null
// La navigation ne coûte rien. Les boutons d’action recalculent la suite une fois par reprise.
let recalcul=new Set()
let fichierPour=0, actif=0, filtre='tout', page=0, annuler=[], enCours=false
let main,dlg
let suivi=null,statutLocal='',autoOK=false,zoomBilan=100
function etatLocal(s){
  statutLocal=s
  autoOK=s==='Enregistré dans ce navigateur'
  const f=$('#indicateurLocal')
  if(f)f.textContent=s
}
function nomRequis(){
  if(etat.identity.name?.trim())return true
  if(page!==0)display(0,true)
  const champ=$('[data-field=name]')
  champ?.focus();champ?.reportValidity()
  message('Indiquez le prénom de l’enfant avant de continuer.',true)
  return false
}
function changerZoom(valeur,pivot){
  const doc=$('.document'),niveau=bornerZoom(valeur)
  if(page<2||!doc||!Number.isFinite(niveau))return
  const y=pivot||innerHeight/2
  const r=doc.getBoundingClientRect(),cible=[...doc.querySelectorAll('.paragraph')].find(t=>t.getBoundingClientRect().bottom>=y)
  const repere=cible||doc,avant=repere.getBoundingClientRect(),fraction=(y-avant.top)/(avant.height||1)
  zoomBilan=niveau
  doc.style.zoom=String(niveau/100)
  $('#niveau').textContent=niveau+' %'
  $('[data-act=moins]').disabled=niveau<=45
  $('[data-act=plus]').disabled=niveau>=150
  resize()
  if(r.top<y){
    const apres=repere.getBoundingClientRect()
    window.scrollBy(0,apres.top+apres.height*fraction-y)
  }
}
function zoomHTML(){
  return '<div class="loupe" role="group" aria-label="Zoom du bilan">'+
    btn('moins','−','','text','','aria-label="Dézoomer"')+
    btn('taille',zoomBilan+' %','','text','','id="niveau" title="Revenir à 100 %" aria-label="Revenir à 100 %"')+
    btn('plus','+','','text','','aria-label="Zoomer"')+'</div>'
}
function ouvrirDossier(contenu,etape=null,reglages={}){
  migrerLangage(contenu)
  migrerPlan9(contenu)
  migrerAnnexe(contenu)
  validateFile(contenu)
  delete contenu.identity.masquePrenom
  if(!contenu.fin&&enCoursDeFin(contenu))contenu.fin=nouvelleFin()
  verifierFin(contenu,rubriques,contratFin())
  const ancien=contenu.version===1
  if(ancien){
    contenu.classified=null;contenu.version=2
    contenu.rows=contenu.rows.filter(r=>!rubriques[r.section]?.anamnese&&r.source!==1)
    contenu.archives={}
    for(const id of Object.keys(contenu.draft))if(rubriques[id].anamnese){
      contenu.archives[id]=contenu.draft[id].text;delete contenu.draft[id]
    }
  }
  suivi?.nouvelle()
  recalcul=new Set([0,1,2])
  etat=contenu;actif=Math.max(0,etat.blocks.findIndex((b,i)=>i!==1&&b));annuler=[];filtre='tout';change=ancien;ai=!!(etape!==null&&config.ready&&reglages.ai)
  audit=reglages.audit!==false
  if(!isDirty()){proteger();isolerBrouillons()}
  const maxEtape=isDirty()||!etat.identity.name?.trim()?0:pending()||withContent().some(id=>!etat.draft[id])?1:enCoursDeFin(etat)&&corpsPret(etat,rubriques)?3:2
  display(etape===null?maxEtape:Math.min(etape,maxEtape),true,false)
  etatLocal(etape===null?'Dossier ouvert depuis un fichier':'Version locale ouverte')
  message(ancien?'Ancien dossier. Vérifiez le bloc Anamnèse et relancez le classement.':etape===null?'Dossier ouvert en mode local.':'Version restaurée. Les boutons de génération recalculeront la suite. Les onglets permettent de consulter les textes existants.',ancien)
}
async function historique(){
  stopMic()
  let versions
  try{versions=await suivi.lister()}catch{throw Error('Historique indisponible sur ce navigateur. Utilisez Sauvegarder pour conserver le dossier.')}
  const libelles=libellesHistorique(versions)
  const html='<p>Jusqu’à dix versions sur ce navigateur. Une version par étape, actualisée pendant la saisie. Seules les sauvegardes manuelles peuvent être transférées.</p>'+
    (versions.length?'<div class="versions">'+versions.map((v,i)=>'<div><button class="ouvrirVersion" type="button" data-ouvrir="'+i+'" '+(v.illisible?'disabled':'')+'>'+ic('history')+h(libelles[i])+'</button><button type="button" class="icon" aria-label="Supprimer la version '+(i+1)+'" data-effacer="'+i+'">'+ic('trash')+'</button></div>').join('')+'</div><button type="button" class="text effacer" id="purge">Effacer tout l’historique</button>':'<p class="notice">Aucune version enregistrée sur ce navigateur.</p>')+
    '<p class="tiny">Toute personne utilisant cette session peut rouvrir ces versions. Réglages permet de désactiver les sauvegardes automatiques.</p>'
  const attente=modal('Charger depuis l’historique',html,'Fermer',{wide:true,only:true})
  let choix=null,suppr=null
  for(const b of dlg.querySelectorAll('[data-ouvrir]'))b.onclick=()=>{choix=versions[+b.dataset.ouvrir];dlg.close('ok')}
  for(const b of dlg.querySelectorAll('[data-effacer]'))b.onclick=()=>{suppr=versions[+b.dataset.effacer];dlg.close('ok')}
  if($('#purge'))$('#purge').onclick=()=>{suppr='tout';dlg.close('ok')}
  await attente
  if(suppr){
    const tout=suppr==='tout'
    if(await modal(tout?'Effacer les versions locales ?':'Supprimer cette version ?','<p>Cette suppression est définitive. Le bilan ouvert et les fichiers .plume restent disponibles.</p>','Supprimer',{danger:true})){
      await suivi.retirer(tout?null:suppr.id)
      etatLocal('Historique mis à jour')
    }
    return historique()
  }
  if(!choix)return
  if(change&&!autoOK&&!await modal('Remplacer le travail en cours ?','<p>Cette version va remplacer le dossier ouvert. Sauvegardez vos changements avant de continuer.</p>','Ouvrir'))return
  ouvrirDossier(choix.dossier,choix.page,choix.reglages)
}

const vide=()=>({version:2,identity:{},blocks:config.sources.map(()=>''),classified:null,rows:[],draft:{},sortMode:'',seq:0})
const permis=(id,source)=>!rubriques[id]?.anamnese||source===1
function proteger(){
  for(const r of etat.rows){
    if(!permis(r.suggested,r.source))r.suggested='revoir'
    if(!permis(r.section,r.source)||(r.source===1&&(r.text!==r.quote||!etat.blocks[1].includes(r.text)))){
      r.section=r.suggested='revoir';r.issue='Vérifier la zone Anamnèse'
    }
  }
}
function isolerBrouillons(){
  // Ne pas remettre une ancienne rédaction à l’export après retrait de sa source.
  for(const k of Object.keys(etat.draft))if(rubriques[k]?.anamnese&&stale(k)){
    etat.archives??={}
    etat.archives[k]=etat.draft[k].text
    delete etat.draft[k]
  }
}
const pending=()=>etat.rows.filter(r=>r.section==='revoir').length
const isDirty=()=>JSON.stringify(etat.blocks)!==JSON.stringify(etat.classified)
const facts=id=>etat.rows.filter(r=>r.section===id)
const parts=()=>Object.fromEntries(Object.keys(rubriques).map(id=>[id,facts(id)]).filter(([,fs])=>fs.length))
const withContent=()=>Object.keys(rubriques).filter(id=>facts(id).length||etat.draft[id])
const fingerprint=id=>empreinte(facts(id))
const stale=id=>etat.draft[id]&&etat.draft[id].fingerprint!==fingerprint(id)
const changed=()=>{
  if(!etat.fin&&enCoursDeFin(etat))etat.fin=nouvelleFin()
  synchroniserFin(etat,rubriques)
  change=true;autoOK=false
  if(suivi?.actif)queueMicrotask(()=>suivi.sauvegarder(etat,page,{ai,audit}))
}
const identifiants=()=>({
  name:etat.identity.name,surname:etat.identity.surname,mask:etat.identity.mask,
  accord:etat.identity.accord,prenomDirect:true
})
function sujetWeb(prive={}){
  const nom=prive.name?.trim()
  if(!nom)return {}
  const pronom=prive.accord==='m'?'il':prive.accord==='f'?'elle':''
  if(prive.prenomDirect&&(nom.length>64||!/^[\p{L}\p{M}]+(?:[- ’'‐‑][\p{L}\p{M}]+)*$/u.test(nom)))
    throw Error('Vérifiez le prénom dans Notes.')
  return {...(prive.prenomDirect?{prenom:nom}:{}),...(pronom?{pronom}:{})}
}
const dot=(n,s,p=s+'s')=>n+' '+(n>1?p:s)
const autoSize=e=>{e.style.height='auto';e.style.height=e.scrollHeight+3+'px'}
const resize=()=>all('textarea.grow').forEach(autoSize)
const group=(g,items)=>items.length?'<section class="groupe" id="g-'+g.items[0].id+'"><h2>'+h(g.title)+'</h2>'+items.join('')+'</section>':''
function message(s,err=false){
  clearTimeout(timer)
  const t=$('#toast');t.hidden=false;t.textContent=s;t.className=err?'err':''
  timer=setTimeout(()=>{t.hidden=true},err?8000:4000)
}
async function post(route,p,blob=false){
  const res=await fetch('/api/'+route,{signal:p.signal,method:'POST',headers:{'Content-Type':'application/json','X-Plume':config.token},body:JSON.stringify(p)})
    .catch(()=>{throw Error('Le serveur local ne répond pas. Gardez cet onglet ouvert et sauvegardez le dossier.')})
  if(res.status===403)throw Error('La session locale a changé. Sauvegardez le dossier puis rouvrez-le dans la nouvelle session.')
  if(!res.ok)throw Error((await res.json()).error||'Erreur locale')
  return blob?res.blob():res.json()
}
function modal(title,html,ok='Continuer',opts={}){
  return new Promise(resolve=>{
    dlg.innerHTML='<div class="topline"><h2 id="modalName">'+h(title)+'</h2>'+btn('x','','close','icon','','aria-label="Fermer"')+'</div><div class="modalbody">'+html+'</div><div class="actions">'+
      (opts.only?'':btn('x',opts.no||'Annuler','','text'))+btn('ok',ok,'',opts.danger?'danger':'primary')+'</div>'
    dlg.className=opts.wide?'wide':''
    dlg.querySelectorAll('[data-act=x]').forEach(x=>x.onclick=()=>dlg.close('cancel'))
    const submit=()=>{
      if(opts.check&&!opts.check())return
      dlg.close('ok')
    }
    dlg.querySelector('[data-act=ok]').onclick=submit
    dlg.onkeydown=e=>{if(e.key==='Enter'&&e.target.type==='password'){e.preventDefault();submit()}}
    dlg.onclose=()=>{if(dlg.returnValue!=='ok')dlg.innerHTML='';resolve(dlg.returnValue==='ok')}
    dlg.returnValue='cancel'
    dlg.showModal()
  })
}
function spinner(label,annulerAction=null){
  const panneau=$('#attente')
  panneau.innerHTML='<div class="busy"><span class="wheel"></span><h2 id="titreAttente">'+h(label)+'</h2><p id="avancement" role="status">Vos modifications restent disponibles.</p>'+(annulerAction?'<button type="button" class="soft">Annuler</button>':'')+'</div>'
  panneau.oncancel=e=>{e.preventDefault();annulerAction?.()}
  if(annulerAction)panneau.querySelector('button').onclick=annulerAction
  panneau.showModal()
  enCours=true
}
function done(){
  const panneau=$('#attente')
  if(panneau?.open)panneau.close()
  enCours=false
}
function render(p=page,top=false){
  stopMic()
  page=p
  $('#head').innerHTML='<div class="bar wrap"><div class="brand"><img alt="" src="/plume.svg" width="38" height="38">Plume</div>'+
    '<nav aria-label="Étapes du bilan">'+['Notes','Classement','Bilan','Bilan final'].map((txt,i)=>
    '<button data-act="nav" data-id="'+i+'" '+(i===page?'aria-current="step"':'')+'><b>'+(i<page?ic('check'):i+1)+'</b>'+txt+'</button>').join('<i></i>')+
    '</nav><div class="tools">'+btn('historique','Historique','history','text','','title="Charger depuis l’historique" aria-label="Charger depuis l’historique"')+btn('open','Ouvrir','folder','text','','aria-label="Ouvrir" title="Ouvrir un fichier"')+btn('save','Sauvegarder','save','soft','','aria-label="Sauvegarder" title="Sauvegarder dans un fichier"')+
    btn('options','','sliders','icon','','title="Réglages et confidentialité" aria-label="Réglages et confidentialité"')+'</div></div>'
  main.innerHTML=[notes,review,bilan,bilanFinal][page]()
  $('#footer').innerHTML='<div class="wrap"><span>'+ic('lock')+' <span id="indicateurLocal">'+h(statutLocal||'Historique local · 10 versions')+'</span></span>'+btn('new','Nouveau bilan','add','text')+'</div>'
  resize()
  if(top)scrollTo({top:0,behavior:'instant'})
}
function mode(){
  return btn('options',ai?'OpenAI activé':'Mode local',ai?'wand':'lock','mode')
}
function intro(title,details,right=''){
  return '<div class="intro"><div><h1>'+title+'</h1><p>'+details+'</p></div>'+right+'</div>'
}
function field(key,title,placeholder='',long=false){
  const v=h(etat.identity[key]||'')
  const attr=(key==='name'?' required pattern=".*\\S.*" maxlength="64" ':'')+' autocomplete="off" spellcheck="false" placeholder="'+h(placeholder)+'" data-field="'+key+'"'
  return '<label>'+h(title)+(long?'<textarea rows="3"'+attr+'>'+v+'</textarea>':'<input type="text"'+attr+' value="'+v+'">')+'</label>'
}
function notes(){
  const exemples=[
    'Ex. Marche sur la ligne précise. Réception du ballon contre le buste. Dictez à la suite, même sans retour à la ligne.',
    'Ce que les parents rapportent, les premières acquisitions, la vie à la maison et à l’école…',
    'Consignes, observations et résultats de la première passation…',
    'Évolutions, remarques et résultats de la deuxième passation…',
    'Collez les passages d’une trame partiellement remplie. Chaque extrait devra être confirmé.']
  const total=etat.blocks.join(' ').trim()
  return intro('Notes de séance',config.web?'Essais sur cas fictifs uniquement. L’historique reste dans ce navigateur.':'Dictez ou écrivez librement. Vous pourrez ensuite vérifier chaque observation.',mode())+
    (etat.archivesPlan?'<details class="archives"><summary>Textes des anciennes rubriques · hors bilan</summary><p class="preview">'+h(etat.archivesPlan)+'</p></details>':'')+
    (etat.ancienneAnnexe?'<details class="archives"><summary>Ancienne annexe conservée hors du bilan</summary><p class="preview">'+h(etat.ancienneAnnexe)+'</p></details>':'')+
    '<div class="columns"><div class="noteStack"><section class="work card parents">'+
    '<div class="topline"><h2><label for="anamnese">Anamnèse</label></h2><span class="origin">'+ic('lock')+' Source exclusive</span></div>'+
    '<p class="hint">Seul ce bloc peut alimenter l’anamnèse. Il peut aussi servir aux autres rubriques.</p>'+
    '<div class="pad"><textarea id="anamnese" rows="3" autocomplete="off" spellcheck="false" placeholder="'+h(exemples[1])+'">'+h(etat.blocks[1])+'</textarea><div id="interimA"></div></div>'+
    (etat.archives&&Object.keys(etat.archives).length?'<details class="archives"><summary>Anciens textes à comparer · hors bilan</summary>'+Object.entries(etat.archives).map(([k,t])=>'<p><b>'+h(rubriques[k]?.label)+'</b> '+h(t)+'</p>').join('')+'</details>':'')+
    '<div class="inputtools">'+btn('dictate','Dicter','mic','mic','parents','aria-label="Dicter l’anamnèse"')+btn('import','Importer un texte','up','text','parents')+'<span id="counterA"></span></div></section>'+
    '<section class="work card observations"><div class="tabs" role="group" aria-label="Origine des notes">'+
    config.sources.map((s,i)=>i===1?'':'<button data-act="tab" data-id="'+i+'" aria-pressed="'+(actif===i)+'">'+(i===4?'Trame':s)+
      '<i class="'+(etat.blocks[i].trim()?'has':'')+'"></i></button>').join('')+'</div>'+
    (actif===4?'<p class="notice">Les phrases de cette trame passeront toutes par la file de vérification.</p>':'')+
    '<div class="pad"><textarea id="notes" aria-label="Notes de séance" autocomplete="off" spellcheck="false" placeholder="'+h(exemples[actif])+'">'+h(etat.blocks[actif])+'</textarea><div id="interim"></div></div>'+
    '<div class="inputtools">'+btn('dictate','Dicter','mic','mic')+btn('import','Importer un texte','up','text')+
    '<span id="counter"></span></div></section></div>'+
    '<aside class="rightcol"><section class="card info"><div class="topline"><h2>'+ic('user')+' L’enfant</h2></div>'+
      '<div class="fields">'+field('name','Prénom *','Prénom obligatoire')+
      '<label>Pronom et accord<select data-field="accord">'+[['','Non précisé'],['f','Elle · féminin'],['m','Il · masculin']].map(([v,t])=>'<option value="'+v+'" '+(etat.identity.accord===v?'selected':'')+'>'+t+'</option>').join('')+'</select></label>'+
      '<div class="pair">'+field('age','Âge','Ex. 6 ans')+field('school','Classe','Ex. CP')+'</div></div>'+
      '<details id="more"><summary>Autres informations du dossier</summary><div class="fields">'+field('surname','Nom')+field('birth','Date de naissance','JJ/MM/AAAA')+
      field('date','Date du bilan','Mois et année')+field('to','Destinataires','',true)+'</div></details>'+
      (config.ready?'<div class="confNom"><p>Le prénom est transmis à OpenAI après confirmation, du classement au bilan final. Vérifiez les informations dans l’aperçu.</p></div>':
        '<small>'+ic('lock')+' Ces champs restent sur cet ordinateur.</small>')+'</section>'+
    '<section class="demo"><img src="/carnet.svg" alt=""><h3>Premiers pas</h3><p>Explorez les quatre étapes avec un exemple fictif.</p>'+btn('demo','Essayer un exemple','next','link')+'</section></aside></div>'+
    '<div class="endline"><div id="noteCount">'+(total?'':'Séparez l’anamnèse des observations de séance.')+'</div>'+
    btn('sort',etat.classified&&!isDirty()?(recalcul.has(0)?'Reclasser mes notes':'Voir le classement'):'Classer mes notes','next','primary reverse','','id="classer"')+'</div>'
}
function stats(){
  const n=etat.blocks[actif].trim()
  const a=etat.blocks[1].trim()
  $('#counterA').textContent=dot(a?a.split(/\s+/).length:0,'mot')
  $('#counter').textContent=dot(n?n.split(/\s+/).length:0,'mot')
  const k=etat.blocks.filter(b=>b.trim()).length
  $('#noteCount').textContent=k?dot(k,'source')+' · '+etat.blocks.join('').length.toLocaleString('fr-FR')+' caractères au total':'Chaque zone peut rester vide.'
  $('#classer').disabled=!k||!etat.identity.name?.trim()
  $('#classer span').textContent=etat.classified&&!isDirty()?(recalcul.has(0)?'Reclasser mes notes':'Voir le classement'):'Classer mes notes'
  $('.tabs [aria-pressed=true] i').className=n?'has':''
}
function select(section,attr,skip=true,source=5){
  return '<select aria-label="Rubrique de destination" '+attr+'><option value="revoir">À vérifier</option>'+
    (skip?'<option value="ignore" '+(section==='ignore'?'selected':'')+'>Écarter du bilan</option>':'')+
    config.plan.filter(g=>g.items.some(r=>permis(r.id,source))).map(g=>'<optgroup label="'+h(g.label)+'">'+g.items.map(r=>'<option '+(r.id===section?'selected':'')+' value="'+r.id+'">'+h(r.label)+'</option>').join('')+'</optgroup>').join('')+'</select>'
}
const origin=r=>r.source===1&&r.ajout?'Anamnèse · ajout manuel':config.sources[r.source]||'Ajout manuel'
// Trier une copie pour conserver les citations, corrections et paragraphes dans leur ordre d'origine.
function aVerifier(){
  const rang=new Map(Object.keys(rubriques).map((id,i)=>[id,i]))
  const cle=r=>permis(r.suggested,r.source)?(rang.get(r.suggested)??rang.size):rang.size
  return facts('revoir').sort((a,b)=>cle(a)-cle(b))
}
function rowHTML(r,chrono=false){
  const destination=rubriques[r.section],g=destination&&config.plan.find(g=>g.items.includes(destination))
  const etiquette=destination?h(g.label)+' <span aria-hidden="true">·</span> '+h(destination.label):
    (r.section==='ignore'?'Écartée du bilan':'À vérifier')
  const info=/hors anamn[eè]se|revenez aux notes pour modifier l.anamn[eè]se/i.test(r.issue||'')?'':r.issue

  const unsure=r.section==='revoir', target=Object.hasOwn(rubriques,r.suggested)&&r.suggested!=='revoir'&&permis(r.suggested,r.source)&&rubriques[r.suggested]
  return '<div class="fact '+(unsure?'uncertain':r.section==='ignore'?'rejet':'')+'" id="observation-'+r.id+'"><div class="meta">'+
    (chrono?'<h3 class="affectation">'+etiquette+'</h3>'+(r.ajout?'<span class="tag">Ajout manuel</span>':''):'<span class="tag">'+h(origin(r))+'</span>')+
    (info&&unsure?'<span class="issue">'+h(info)+'</span>':'')+'</div>'+
    '<textarea class="grow" rows="1" autocomplete="off" spellcheck="false" data-fact="'+r.id+'" aria-label="Observation">'+h(r.text)+'</textarea>'+
    '<div class="facttools">'+select(r.section,'data-move="'+r.id+'"',true,r.source)+btn('source','','eye','icon',r.id,'title="Voir la note d’origine" aria-label="Voir la note d’origine"')+
    btn('split','','split','icon',r.id,'title="Scinder ou ajuster cette observation" aria-label="Scinder ou ajuster cette observation"')+
    (r.section!=='ignore'?btn('ignore','','trash','icon',r.id,'title="Écarter du bilan" aria-label="Écarter du bilan"'):'')+'</div>'+
    (unsure&&target?btn('accept','Confirmer · '+config.plan.find(g=>g.items.includes(target)).label+' - '+target.label,'check','link',r.id):'')+'</div>'
}
function review(selection=filtre){
  const filtre=selection
  const n=pending(), ignores=facts('ignore'), ok=etat.rows.length-n-ignores.length
  const head=intro('Classement des notes',filtre==='tout'?'Lisez les observations dans l’ordre des notes. Vous pouvez corriger le texte et changer la rubrique sur chaque fiche.':'Corrigez les observations directement ou changez leur rubrique.',mode())
  const fbtn=(id,t,total)=>btn('filter',t+'  ·  '+total,'',filtre===id?'selected':'text',id)
  const tools='<div class="filters">'+fbtn('tout','Toutes',etat.rows.length)+fbtn('revoir','À vérifier',n)+fbtn('classe','Classées',ok)+fbtn('ignore','Écartées',ignores.length)+'</div>'
  const lots=filtre==='tout'?parSource(etat.rows):[]
  const titreSource=k=>config.sources[k]||'Ajouts manuels'
  const chrono=lots.map(({source,rows})=>'<section id="origine-'+source+'" class="groupe chronologie">'+
    '<h2>'+h(titreSource(source))+' <span class="compte">'+rows.length+'</span></h2>'+rows.map(r=>rowHTML(r,true)).join('')+'</section>').join('')
  const rev=(n&&filtre==='revoir')?'<section id="pending" class="groupe"><h2>'+ic('warn')+' À vérifier</h2><p class="explain">Dans l’ordre du bilan. Les extraits sans rubrique proposée sont à la fin.</p>'+aVerifier().map(r=>rowHTML(r)).join('')+'</section>':''
  const idx=lots.length?'<div class="toc"><div class="eyebrow">Dans l’ordre des notes</div>'+lots.map(({source})=>'<a href="#origine-'+source+'">'+h(titreSource(source))+'</a>').join('')+'</div>':navSommaire('review')
  const body=filtre==='classe'?config.plan.map(g=>group(g,g.items.filter(r=>facts(r.id).length).map(r=>
    '<h3>'+h(r.label)+'</h3><p class="explain">'+h(r.rule)+'</p>'+facts(r.id).map(r=>rowHTML(r)).join('')))).join(''):''
  const excl=filtre==='ignore'&&ignores.length?'<section class="groupe"><h2>Écartées du bilan</h2>'+ignores.map(r=>rowHTML(r)).join('')+'</section>':''
  const reprise=etat.sortMode==='reprise'
  const reste=rubriquesARediger(etat,rubriques,recalcul.has(1)).length>0
  const aide=reprise?'<p class="notice">Titres reconnus sur cet appareil. Vérifiez le début et la fin de chaque rubrique. Les textes déjà travaillés sont conservés.</p>':''
  const repriseHistorique=recalcul.has(1)&&Object.keys(parts()).some(k=>etat.draft[k]&&!rubriques[k].manual)
  const rappel=repriseHistorique?'<p class="notice">Une nouvelle rédaction remplacera aussi les paragraphes corrigés. Vous pourrez les restaurer un par un. Pour consulter la version existante, utilisez l’onglet Bilan.</p>':''
  return head+aide+rappel+tools+'<div class="layout"><aside class="index"><div class="toolsvert">'+btn('add','Ajouter une observation','add','soft')+
    btn('undo','Annuler la dernière action','undo','text','',''+(annuler.length?'':'disabled'))+
    (ai?btn('retry','Reclasser avec OpenAI','wand','link'):'')+
    '</div>'+idx+'</aside><div class="sections">'+(chrono+rev+body+excl||'<p class="empty">Aucune observation dans cette sélection.</p>')+'</div></div>'+
    '<div class="dock"><div class="wrap">'+btn('nav','Notes','back','text',0)+
    (n?btn('filter',dot(n,'extrait')+' à vérifier','warn','amber','revoir'):'<span class="tiny">'+dot(ok,'observation')+' · '+Object.keys(parts()).length+' rubriques</span>')+
    (reprise&&reste&&ai?btn('revision','Réviser avec l’IA','wand','soft','',n||!ok?'disabled':''):'')+
    btn('draft',reprise?(reste?'Conserver le texte':'Voir le bilan'):repriseHistorique?'Valider et rédiger à nouveau':'Valider et rédiger','next','primary reverse','','id="draft" '+(n||!ok?'disabled':''))+'</div></div>'
}
function navSommaire(stage){
  const items=config.plan.filter(g=>g.items.some(r=>(stage!=='draft'||!finales.includes(r.id)||!idsCorps(etat,rubriques).length)&&(facts(r.id).length||(stage==='draft'&&etat.draft[r.id]))))
  if(stage==='review'&&['ignore','revoir'].includes(filtre))return ''
  return '<div class="toc"><div class="eyebrow">Sommaire</div>'+items.map(g=>'<a href="#g-'+g.items[0].id+'">'+h(g.label)+'</a>').join('')+'</div>'
}
function heading(){
  return enteteHTML(etat.identity,config.cabinet)
}
function paragraphe(r,g){
  const id=r.id,d=etat.draft[id],fs=facts(id)
  const alert=stale(id)?'Observations modifiées. Conserver cette rédaction ou la reprendre.':d.error||''
  const titles=g.items.length>1&&g.title!==r.label
  const sources=d.phrases?.length&&!d.edited&&!stale(id)?d.phrases.map(p=>'<li>'+h(p.texte)+'<ul>'+p.ids.map(code=>{
    const f=fs.find(x=>x.id===code)
    return '<li>'+h(f?origin(f)+' · '+f.text:'Référence modifiée')+'</li>'
  }).join('')+'</ul></li>').join(''):fs.map(f=>'<li>'+h(origin(f))+' · '+h(f.text)+'</li>').join('')
  return '<div class="paragraph" id="s-'+id+'">'+(titles?'<h3>'+h(r.label)+'</h3>':'')+
    (modeleWord.defs[id]?'<p class="definition">'+h(modeleWord.defs[id])+'</p>':'')+
    (alert?'<p class="notice">'+h(alert)+'</p>':'')+
    (!d.checked&&d.warnings.length?'<details class="notice"><summary>Vérifications locales ('+d.warnings.length+')</summary><ul>'+d.warnings.map(x=>'<li>'+h(x)+'</li>').join('')+'</ul></details>':'')+
    (d.premiere?'<details><summary>Avant harmonisation</summary><p class="preview">'+h(d.premiere)+'</p></details>':'')+
    (d.retouche==='indisponible'||d.retouche==='conserve'?'<p class="tiny">'+(d.retouche==='conserve'?'Retouches écartées':'Harmonisation indisponible')+' · Première rédaction conservée</p>':'')+
    (d.prev?'<details class="avant"><summary>Comparer avec la version précédente</summary><p class="preview">'+h(d.prev.text)+'</p></details>':'')+
    '<textarea aria-label="'+h(r.label)+'" class="grow" rows="1" autocomplete="off" spellcheck="false" placeholder="Rédiger ici ou laisser vide pour omettre…" data-draft="'+id+'">'+h(d.text)+'</textarea>'+
    '<div class="under">'+(sources?'<details><summary>'+dot(fs.length,'source')+'</summary><ol>'+sources+'</ol></details>':'')+
    (fs.length&&!r.manual&&config.ready?btn('regen',ai?'Reformuler':'Reformuler avec l’IA','refresh','text',id):'')+
    (fs.length&&!r.manual&&!config.ready&&(stale(id)||d.error)?btn('actualiser','Actualiser depuis les notes','refresh','text',id):'')+
    (d.prev?btn('restore','Restaurer','undo','text',id):'')+
    (d.text?btn('clear','','trash','icon',id,'aria-label="Vider cette rubrique" title="Vider cette rubrique"'):'')+
    btn('validate',d.checked&&!alert?'Relu':(stale(id)?'Conserver ma version':'Marquer relu'),'check','validate'+(d.checked&&!alert?' checked':''),id)+'</div></div>'
}
function cadreVerifie(){
  if(etat.sortMode!=='reprise'||isDirty())return {}
  return analyserBilan(etat.blocks,rubriques).meta
}
function elementsDeMiseEnPage(){
  const t=cadreVerifie().intro
  return t?'<details class="archives"><summary>Introduction reprise dans l’anamnèse</summary><p>'+h(t)+'</p></details>':''
}
function pageAnnexe(){
  const a=annexeFixe
  return '<section class="page-fixe"><h2>'+h(a.titre)+'</h2><p class="cadreIntro">'+h(a.intro)+'</p>'+
    '<p class="cadreLegende">'+h(a.legende)+'</p>'+a.tests.map(t=>'<p>'+h(t)+'</p>').join('')+
    '<p class="cadreMention">'+h(a.mention)+'</p></section>'
}
function bilan(){
  const corps=idsCorps(etat,rubriques),ids=corps.length?corps:withContent()
  return intro('Relecture du bilan','Pincez le document avec deux doigts pour ajuster la vue. Le zoom ne change pas l’export.',mode())+
    '<div class="layout"><aside class="index">'+btn('add','Ajouter une rubrique','add','soft')+navSommaire('draft')+'</aside>'+
    '<div class="lecture"><div class="barZoom">'+zoomHTML()+'</div><article class="document">'+heading()+elementsDeMiseEnPage()+
    (!config.ready?'<p class="notice">La reformulation par IA est indisponible dans cette session. Utilisez le site privé connecté ou le lanceur avec une clé API. La correction manuelle reste disponible.</p>':
      !ai?'<p class="notice">Le mode local est actif. « Reformuler avec l’IA » permet un envoi ponctuel après confirmation.</p>':'')+
    config.plan.map(g=>group(g,g.items.filter(r=>ids.includes(r.id)).map(r=>paragraphe(r,g)))).join('')+
    (corps.length?panneauFin():'')+finHTML(config.cabinet)+
    '<details class="archives"><summary>Annexe fixe incluse dans les exports</summary>'+pageAnnexe()+'</details>'+
    '</article></div></div><div class="dock"><div class="wrap">'+btn('nav','Classement','back','text',1)+
    '<span id="relus"></span>'+exportActions()+btn('consignes','Bilan final','','primary','',corpsPret(etat,rubriques)?'':'disabled')+'</div></div>'
}
function countRead(){
  const corps=idsCorps(etat,rubriques),ids=page===3?(etat.fin.suivi==='non'?['synthese']:finales):corps.length?corps:withContent()
  $('#relus').textContent=ids.filter(id=>estRelu(etat,id)).length+' / '+ids.length+(page===3?' validée':' relue')+(ids.length>1?'s':'')
  if(page===2&&$('#preparer')){
    const ok=corpsPret(etat,rubriques)
    $('.dock [data-act=consignes]').disabled=!ok
    if(!ok&&$('#indication'))$('#preparer').outerHTML=panneauFin()
  }
}
function display(p=page,top=false,sauver=true){
  const avant=page
  render(p,top)
  if(page===0)stats()
  if(page>=2){
    countRead()
    const doc=$('.document')
    doc.style.zoom=String(zoomBilan/100)
    ecouterZoom(doc,changerZoom,()=>zoomBilan)
    resize()
  }
  if(sauver&&p!==avant&&p>avant)suivi?.sauvegarder(etat,p,{ai,audit})
}
function record(){
  annuler.push(memoriserClassement(etat))
  if(annuler.length>30)annuler.shift()
  changed()
}
function rerender(anchor=''){
  const pos=scrollY
  display()
  if(anchor&&document.getElementById(anchor))document.getElementById(anchor).scrollIntoView({block:'center'})
  else scrollTo(0,pos)
}
async function options(){
  if(await modal('Réglages et confidentialité',
    '<label class="choice"><input type="checkbox" id="auto" '+(suivi?.actif?'checked':'')+'>Historique automatique sur ce navigateur</label>'+
    '<p>Les dix dernières versions sont chiffrées dans ce profil de navigateur, avec leur clé. Toute personne utilisant cette session peut les ouvrir. Pour les retirer, utilisez Historique. Conservez une copie .plume pour changer d’appareil ou de navigateur.</p>'+
    '<label class="choice"><input type="checkbox" id="ai" '+(ai?'checked ':'')+(config.ready?'':'disabled')+'>Utiliser l’API OpenAI</label>'+
    (!config.ready?'<p class="notice">'+(config.offline?'Cette version autonome fonctionne sans IA. Pour utiliser OpenAI, lancez Plume avec le programme fourni.':config.web?'L’IA du site n’est pas encore activée. La saisie, le classement local et les exports fonctionnent dans cet onglet.':'Aucune clé configurée. Relancez le programme et saisissez la clé dans le terminal ou remplissez le fichier .env.')+'</p>':'')+
    '<p>Classement · '+h(config.models.sort)+'<br>Rédaction · '+h(config.models.write)+'<br>Bilan final · '+h(config.models.synthese)+'</p>'+
    '<label class="choice"><input type="checkbox" id="audit" '+(audit?'checked':'')+'>Harmoniser le style après rédaction · '+h(config.models.style)+'</label>'+
    '<p>Chaque rédaction dispose de deux exemples de la rubrique. L’harmonisation ajoute un appel pour de légères retouches. La première version est conservée en cas d’écart détecté.</p>'+
    (config.ready&&!config.personnalise?'<p class="notice">Bibliothèque personnalisée incomplète. Des exemples fictifs seront utilisés.</p>':'')+
    '<p>Les appels sont facturés séparément. Vous verrez les extraits avant l’envoi. Le masquage est partiel. OpenAI peut conserver des journaux, même avec le stockage des réponses désactivé. Utilisez des cas fictifs tant que le cadre de traitement des données de santé n’a pas été vérifié.</p>'+
    '<label>Autres termes à masquer, un par ligne<textarea rows="3" autocomplete="off" spellcheck="false" id="mask" placeholder="Nom d’un proche, école, ville…">'+h(etat.identity.mask)+'</textarea></label>',
    'Appliquer')){
    ai=$('#ai').checked&&config.ready;audit=$('#audit').checked
    if(suivi.actif!==$('#auto').checked){
      suivi.configurer($('#auto').checked)
      if(suivi.actif)suivi.sauvegarder(etat,page,{ai,audit})
    }
    if($('#mask').value!==(etat.identity.mask||'')){etat.identity.mask=$('#mask').value;changed()}
    rerender()
  }
}
async function preview(p,action,n){
  const prive=identifiants()
  const sujet=sujetWeb(prive)
  const items=await post('preview',{...p,private:prive,anamnese:etat.blocks[1]})
  if(!items.length)return true
  if(!n){const a=items.filter(x=>x.origine===config.sources[1]).length;n=Number(a>0)+Number(items.length>a)}
  return modal('Vérifier avant envoi',
    '<p>'+h(action)+' · '+n+' appel'+(n>1?'s':'')+' prévu'+(n>1?'s':'')+' hors reprise sur erreur.</p>'+
    '<p class="notice">Prénom transmis à OpenAI · <strong>'+h(sujet.prenom)+'</strong>'+(p.parts&&sujet.pronom?' · '+sujet.pronom:'')+'</p>'+
    '<p>Vérifiez les extraits avant de les transmettre à OpenAI. Le masquage automatique est partiel.</p>'+
    '<div class="preview">'+items.map(x=>'<p><b>'+h(x.origine)+'</b> '+h(x.texte)+'</p>').join('')+'</div>'+
    (p.parts?'<p>Deux exemples de style par rubrique'+(config.personnalise?' (extraits adaptés ou reconstitués)':' (bibliothèque générique)')+'. '+(audit?'Une seconde passe reçoit aussi la première rédaction pour en harmoniser le style.':'Harmonisation désactivée.')+'</p>':'')+
    '<p>Les requêtes sont payantes. Des journaux peuvent être conservés par le fournisseur.</p>',
    'Confirmer l’envoi',{wide:true})
}
async function tri(force=false){
  stopMic()
  if(!nomRequis())return
  const actualiser=recalcul.has(0)
  if(!force&&!actualiser&&!isDirty()&&etat.classified)return display(1,true)
  if(etat.blocks.join('').length>95000)return message('Le dossier dépasse 95 000 caractères.',true)
  if(etat.classified&&!await modal('Actualiser le classement',
     '<p>Les corrections des extraits identiques seront conservées. Si le nouveau découpage change, vérifiez de nouveau les limites et les rubriques. Les paragraphes déjà rédigés resteront disponibles pour comparaison.</p>'+
     (force||actualiser?'<p>Les suggestions non corrigées seront réévaluées.</p>':''),'Actualiser'))return
  const scan=analyserBilan(etat.blocks,rubriques)
  if(scan.detecte&&!force){
    if(!await modal('Des titres ont été repérés',
      '<p>'+scan.meta.nombre+' titres reconnus. Plume peut garder les paragraphes sous leurs titres, sans appel à OpenAI. Les extraits sans rubrique resteront à vérifier.</p>'+
      '<label class="choice"><input id="reprendre" type="checkbox" >Reprendre les titres du document</label><p>Laissez cette option décochée pour classer des notes libres.</p>','Continuer'))return
    if($('#reprendre').checked){
      recalcul.delete(0);recalcul.add(1)
      etat.rows=fusion(etat,scan.rows,true);proteger();isolerBrouillons()
      etat.classified=[...etat.blocks];etat.sortMode='reprise'
      changed();annuler=[];filtre='tout';display(1,true);return
    }
  }
  const p={blocks:etat.blocks}
  if(ai&&!await preview(p,'Classement'))return
  spinner(ai?'Classement avec OpenAI…':'Classement local…')
  const rows=await post('sort',{...p,private:identifiants(),ai,confirmed:ai})
  if(actualiser||force)recalcul.add(1)
  recalcul.delete(0)
  etat.rows=fusion(etat,rows,actualiser||force||etat.sortMode==='reprise'||etat.sortMode!==(ai?'ia':'local'));proteger();isolerBrouillons()
  etat.classified=[...etat.blocks];etat.sortMode=ai?'ia':'local'
  changed();annuler=[];filtre='tout';done();display(1,true)
}
function makeDraft(id,out){
  return {...out,checked:false,edited:false,fingerprint:fingerprint(id)}
}
async function write(id,fs,signal,actuel="",avecIA=ai){
  return makeDraft(id,await post('write',{signal,section:id,actuel,reprise:etat.sortMode==='reprise'&&!actuel,private:identifiants(),ai:avecIA,audit,confirmed:avecIA,
                                         anamnese:rubriques[id].anamnese?etat.blocks[1]:undefined,
                                         facts:fs.map(({section,text,id,source,quote})=>({section,text,id,source,quote}))}))
}
async function draft(revision=false){
  if(!nomRequis())return
  if(isDirty())return tri()
  if(pending())return message('Vérifiez ou écartez tous les extraits en attente.',true)
  if(etat.rows.some(r=>r.section!=='ignore'&&!r.text.trim()))return message('Une observation est vide. Complétez-la ou écartez-la.',true)
  proteger();isolerBrouillons()
  if(pending())return display(1,true)
  const refaire=recalcul.has(1)
  const ids=rubriquesARediger(etat,rubriques,refaire)
  if(!ids.length){if(!withContent().length)return message('Aucune rubrique à rédiger.',true);return display(2,true)}
  if(etat.sortMode==='reprise'&&!revision){
    for(const id of ids)remplacerBrouillon(etat,id,makeDraft(id,texteConserve(facts(id))))
    recalcul.delete(1);recalcul.add(2)
    changed();return display(2,true)
  }
  const aEnvoyer=Object.fromEntries(ids.filter(id=>!rubriques[id].manual).map(id=>[id,facts(id)]))
  const nb=Object.keys(aEnvoyer).length
  if(ai&&nb&&!await preview({parts:aEnvoyer},refaire?'Nouvelle rédaction depuis le classement':'Rédaction des nouvelles rubriques',nb*(audit?2:1)))return
  spinner('Préparation du bilan…')
  let fini=0,errors=0,indisponible=null
  async function worker(){
    while(ids.length){
      const id=ids.shift()
      try{
        if(indisponible)throw indisponible
        const resultat=await write(id,facts(id))
        if(revision)resultat.prev=makeDraft(id,texteConserve(facts(id)))
        remplacerBrouillon(etat,id,resultat)
      }
      catch(e){
        errors++
        if(e.status===402)indisponible=e
        if(etat.draft[id])remplacerBrouillon(etat,id,{error:e.message||'Rédaction interrompue.'})
        else etat.draft[id]=revision?makeDraft(id,{...texteConserve(facts(id)),warnings:['Révision indisponible. Texte original conservé. '+e.message]}):makeDraft(id,{text:'',phrases:[],warnings:[],mode:'erreur',error:e.message})
      }
      changed()
      $('#avancement').textContent=dot(++fini,'rubrique préparée','rubriques préparées')+' · '+ids.length+' en attente'
    }
  }
  await Promise.all([worker(),worker()])
  if(!errors)recalcul.delete(1)
  if(refaire){
    recalcul.add(2)
    if(etat.fin){delete etat.fin.analyse;for(const k of finales)invaliderFin(etat,k)}
    changed()
  }
  done();display(2,true)
  if(indisponible)message(indisponible.message,true)
  else if(errors)message(dot(errors,'rubrique à reprendre','rubriques à reprendre')+'. Les autres sont conservées.',true)
}
async function regen(id,depuisNotes=false){
  const fs=facts(id),old=etat.draft[id]
  if(!fs.length||rubriques[id].manual)return
  const avecIA=!depuisNotes
  if(avecIA&&!config.ready)return message('La reformulation nécessite une connexion au service OpenAI.',true)
  const actuel=avecIA?old.text:''
  if(avecIA&&!await preview({parts:{[id]:fs},actuel},actuel.trim()?'Reformulation du paragraphe':'Rédaction depuis les observations',audit?2:1))return
  const arret=new AbortController()
  let minuterie,d
  const interrompt=new Promise((_,rejeter)=>{
    arret.signal.addEventListener('abort',()=>rejeter(arret.signal.reason),{once:true})
  })
  const annuler=()=>arret.abort(Error('Reformulation annulée. Le texte est conservé.'))
  try{
    spinner('Nouvelle proposition…',annuler)
    minuterie=setTimeout(()=>arret.abort(Error('Délai de reformulation dépassé. Le texte est conservé.')),120000)
    d=await Promise.race([write(id,fs,arret.signal,actuel,avecIA),interrompt])
    if(!d?.text?.trim())throw Error('Proposition vide. Votre texte est conservé.')
  }catch(e){
    message(arret.signal.aborted?arret.signal.reason.message:(e.message||'Reformulation impossible.')+' Votre texte est conservé.',true)
    return
  }finally{clearTimeout(minuterie);done()}
  const diff='<h3>Version actuelle</h3><div class="preview">'+h(old.text)+'</div><h3>Proposition '+(avecIA?'OpenAI':'locale')+'</h3><div class="preview">'+h(d.text)+'</div>'+
       d.warnings.map(x=>'<p class="notice">'+h(x)+'</p>').join('')
  if(await modal('Comparer les versions',diff,'Utiliser la proposition',{no:'Garder ma version',wide:true})){
    d.prev={...old,prev:null}
    etat.draft[id]=d;changed();rerender('s-'+id)
  }
}
async function add(){
  if(!await modal('Nouvelle observation',select('revoir','id="choix"',false,1)+
     '<label>Votre texte<textarea rows="5" spellcheck="false" id="obs"></textarea></label>'+
     '<p id="aide">Sélectionnez le paragraphe souhaité. Un ajout dans Anamnèse complète aussi le bloc d’entretien de la page Notes.</p>',
    'Ajouter',{check:()=>{
      if($('#choix').value==='revoir'||!$('#obs').value.trim()){$('#aide').textContent='Choisissez une rubrique et saisissez un texte.';return false}return true
    }}))return
  const id=$('#choix').value,text=$('#obs').value.trim()
  const prev=etat.draft[id]
  record()
  const newId=ajouterObservation(etat,rubriques[id],text).id
  if(page===2){
    const cur=prev?.text||''
    const next=makeDraft(id,{text:(cur?cur+'\n':'')+text,mode:'manuel',phrases:[],warnings:prev?.warnings||[],prev:prev?{...prev,prev:null}:null})
    next.edited=true;etat.draft[id]=next
    rerender(finales.includes(id)?'preparer':'s-'+id)
    if(finales.includes(id))message('Ce texte sera disponible dans Bilan final après relecture du bilan.')
  }else{
    filtre='tout';display();$('[data-fact="'+newId+'"]').scrollIntoView({block:'center'})
  }
}
async function scinder(r){
  const duo=citationsVoisines(etat,r)
  if(duo){
    const choix=modal('Ajuster le découpage',
      '<p>La note suivante est celle qui vient juste après dans la dictée d’origine. Les extraits modifiés seront à confirmer.</p>'+
      '<label>Modification<select id="typeCoupe"><option value="split">Scinder cette observation</option><option value="move">Déplacer la séparation avec la suivante</option><option value="join">Réunir avec l’observation suivante</option></select></label>'+
      '<label id="coupeLabel">Placez le curseur entre deux mots.</label><textarea rows="7" id="cut" spellcheck="false" aria-label="Passage source" readonly></textarea><p id="cutHint" role="status"></p>',
      'Appliquer',{wide:true,check:()=>{
        const el=$('#cut'),j=el.selectionStart
        if($('#typeCoupe').value==='join')return true
        if(!/[^•\s]/u.test(el.value.slice(0,j))||!/[^•\s]/u.test(el.value.slice(j))||!/[•\s]/u.test(el.value.slice(j-1,j+1))){
          $('#cutHint').textContent='Placez le curseur à la séparation souhaitée, entre deux mots.';return false
        }
        return true
      }})
    const update=()=>{
      const k=$('#typeCoupe').value,el=$('#cut')
      el.value=k==='split'?r.text:duo.text
      $('#coupeLabel').textContent=k==='join'?'Observation réunie':k==='move'?'Déplacez le curseur à la nouvelle séparation.':'Placez le curseur entre deux mots.'
      $('#cutHint').textContent=''
      if(k==='move'){el.focus();el.setSelectionRange(r.text.length,r.text.length)}
    }
    $('#typeCoupe').onchange=update;update()
    if(!await choix)return
    const mode=$('#typeCoupe').value,j=$('#cut').selectionStart
    record()
    if(mode==='split')etat.rows.splice(etat.rows.indexOf(r),1,...scission(etat,r,j))
    else corrigerLimite(etat,r,mode==='join'?null:j)
    proteger();isolerBrouillons();apresDecoupe()
    return
  }
  if(!await modal('Scinder cette note','<p>Placez le curseur à la séparation souhaitée. Les deux parties seront à reclasser.</p><textarea id="cut" rows="6" readonly>'+h(r.text)+'</textarea><p id="cutHint"></p>',
    'Scinder',{check:()=>{const p=$('#cut').selectionStart
      if(!r.text.slice(0,p).trim()||!r.text.slice(p).trim()){$('#cutHint').textContent='Placez le curseur entre deux mots.';return false}return true}}))return
  record()
  const p=$('#cut').selectionStart
  etat.rows.splice(etat.rows.indexOf(r),1,...scission(etat,r,p))
  apresDecoupe()
}
function apresDecoupe(){
  if(filtre==='tout')rerender()
  else{filtre='revoir';display(1,true)}
}
async function source(r){
  await modal(origin(r),'<h3>Texte source</h3><p class="preview">'+h(r.initialQuote??r.parentQuote??r.quote)+'</p>'+
    '<h3>Observation actuelle</h3><p>'+h(r.text)+'</p>'+
    (r.source<5?'<details><summary>Consulter la note complète</summary><p class="preview">'+h(etat.blocks[r.source])+'</p></details>':''),'Fermer',{only:true})
}
function move(r,to){
  if(!permis(to,r.source))return message('Seule la zone Anamnèse peut alimenter cette rubrique.',true)
  record();r.section=to;r.touched=true
  rerender()
}
const contratFin=()=>config.fiche
const nomsFin={synthese:'Synthèse et hypothèses de compréhension',projet:'Projet de soin psychomoteur'}
function initialiserFin(){
  etat.fin??=nouvelleFin()
  synchroniserFin(etat,rubriques)
}
function panneauFin(){
  const pret=corpsPret(etat,rubriques)
  if(!pret)return '<section class="preparer" id="preparer"><h2>Bilan final</h2><p>Marquez les rubriques du bilan comme relues pour préparer la synthèse et le projet de soin.</p></section>'
  const f=etat.fin||nouvelleFin()
  const consigne=(k,ex)=>'<label>'+nomsFin[k]+'<textarea rows="3" maxlength="8000" data-consigne="'+k+'" autocomplete="off" placeholder="'+ex+'">'+h(f[k])+'</textarea></label>'
  return '<section class="preparer" id="preparer"><div class="topline"><h2>Préparer le bilan final</h2><span class="tag">Étape 4</span></div>'+
    '<p>Ces consignes sont facultatives et restent hors du document. Ajoutez tout fait nouveau dans le bilan avant de le valider.</p>'+
    consigne('synthese','Par exemple, souligner ses points d’appui et nuancer le lien entre posture et attention.')+
    '<label>Indication de suivi<select id="indication">'+Object.entries(indications).map(([v,label])=>'<option value="'+v+'" '+(f.suivi===v?'selected':'')+'>'+label+'</option>').join('')+'</select></label>'+
    '<div id="pourProjet" '+(f.suivi==='non'?'hidden':'')+'>'+consigne('projet','Par exemple, privilégier les appuis et la fluidité du mouvement.')+'</div>'+
    '<p id="sansProjet" '+(f.suivi==='non'?'':'hidden')+'>Aucun projet ne sera généré ni exporté. Un ancien projet reste disponible si vous modifiez cette indication.</p>'+
    '<p>La synthèse sera à valider avant de préparer le projet. L’analyse pourra être consultée dans le bilan final.</p>'+
    '<div class="actions">'+btn('ouvrirFin',enCoursDeFin(etat)?'Ouvrir le bilan final':config.ready?'Rédiger à la main':'Ouvrir le bilan final','','soft')+
    (config.ready?btn('genererFin',etat.draft.synthese?'Régénérer la synthèse':'Générer la synthèse','wand','primary','synthese'):'')+'</div></section>'
}
function alerteFin(liste){
  return liste?.length?'<div class="notice"><b>Points de vigilance</b><ul>'+liste.map(t=>'<li>'+h(t)+'</li>').join('')+'</ul></div>':''
}
function referencesFin(ids){
  return Array.isArray(ids)?ids.filter(k=>rubriques[k]&&!finales.includes(k)).map(k=>'<a href="#s-'+h(k)+'">'+h(rubriques[k].label)+'</a>').join(' · '):''
}
function ficheHTML(){
  const a=etat.fin?.analyse
  if(!a)return ''
  const ligne=r=>'<li>'+(r.nature?'<strong>'+h(r.categorie)+'</strong> · '+h(r.nature)+'<br>':'')+h(r.texte)+
    (r.appuis?'<p><b>Éléments d’appui</b> · '+h(r.appuis)+'</p>':'')+
    (r.limites?'<p><b>Limites</b> · '+h(r.limites)+'</p>':'')+
    '<div class="liensFin">'+referencesFin(r.sources)+'</div></li>'
  const rubriquesFiche=contratFin().champs
  const sections=['fonctionnement','fils',...Object.keys(rubriquesFiche).filter(k=>!['fonctionnement','fils'].includes(k))]
  return alerteFin(a.vigilances)+'<details class="fiche"><summary>Analyse clinique intermédiaire <small>Hors export</small></summary>'+
    '<p>Proposition à vérifier. Les liens renvoient aux rubriques relues.</p>'+
    sections.map(k=>a[k].length?'<h3>'+h(rubriquesFiche[k])+'</h3><ol>'+a[k].map(ligne).join('')+'</ol>':'').join('')+
    (a.besoins.length?'':'<p>Aucun besoin suffisamment étayé pour proposer des axes.</p>')+'</details>'
}
function editeurFin(k){
  const d=etat.draft[k],valide=estRelu(etat,k),synth=k==='synthese'
  const inactif=!synth&&!syntheseValide(etat)
  const titre=synth?'la synthèse':'le projet'
  const err=d&&(d.perime||stale(k))
  const a=etat.fin.analyse
  const preuves=!err&&d&&!d.edited&&d.phrases?.length?'<details><summary>Repères dans le bilan</summary><ol>'+d.phrases.map(q=>
    '<li>'+h(q.texte)+(q.besoin&&a?.besoins[q.besoin-1]?'<div><b>Besoin</b> · '+h(a.besoins[q.besoin-1].texte)+'</div>':'')+'<div class="liensFin">'+referencesFin(q.ids)+'</div></li>').join('')+'</ol></details>':''
  const des=inactif?'disabled':''
  return '<section class="groupe conclusion" id="g-'+k+'"><h2>'+h(nomsFin[k])+'</h2>'+
    '<div class="paragraph" id="s-'+k+'">'+
    (inactif?'<p class="notice" id="attendSynthese">Validez la synthèse pour préparer ou revoir le projet.</p>':'')+
    (err?'<p class="notice">Les données ou les consignes ont changé. Vérifiez ce texte ou relancez sa rédaction.</p>':'')+
    alerteFin(d?.warnings)+
    (etat.fin[k]?'<details class="consigneLue"><summary>Consigne utilisée pour la prochaine rédaction</summary><p>'+h(etat.fin[k])+'</p></details>':'')+
    '<textarea class="grow texteFin" rows="4" data-conclusion="'+k+'" aria-label="'+h(nomsFin[k])+'" autocomplete="off" spellcheck="false" placeholder="Rédiger ici'+(config.ready?' ou demander une proposition à Plume':'')+'…" '+des+'>'+h(d?.text)+'</textarea>'+
    '<div class="under">'+preuves+
    (config.ready?btn('genererFin',(d?.text?'Régénérer ':'Générer ')+titre,'wand','text',k,des):'')+
    btn('restaurerFin','Restaurer','undo','text',k,des+(d?.prev?'':' hidden'))+
    btn('validerFin',valide?'Validé':'Valider '+titre,'check','validate'+(valide?' checked':''),k,des)+'</div></div></section>'
}
function bilanFinal(){
  initialiserFin()
  const f=etat.fin,ids=idsCorps(etat,rubriques)
  const ligne=(r,g)=>!etat.draft[r.id]?.text.trim()?'':'<div class="paragraph recopie" id="s-'+r.id+'">'+
    (g.items.length>1&&g.title!==r.label?'<h3>'+h(r.label)+'</h3>':'')+
    (modeleWord.defs[r.id]?'<p class="definition">'+h(modeleWord.defs[r.id])+'</p>':'')+
    '<p>'+h(etat.draft[r.id].text)+'</p></div>'
  const corps=config.plan.map(g=>group(g,g.items.filter(r=>ids.includes(r.id)&&r.id!=='orientations'&&etat.draft[r.id]?.text.trim()).map(r=>ligne(r,g)))).join('')
  const orientation=rubriques.orientations&&etat.draft.orientations?.text.trim()?'<div class="blocOrientations">'+ligne(rubriques.orientations,{items:[0,1]})+'</div>':''
  return intro('Bilan final','Retrouvez le bilan relu et validez les conclusions avant l’export.',mode())+
    '<div class="layout"><aside class="index">'+btn('consignes','Modifier les consignes','back','soft')+
    '<div class="toc"><div class="eyebrow">Sur cette page</div><a href="#finBilan">Analyse et synthèse</a>'+
    (f.suivi!=='non'?'<a href="#g-projet">Projet de soin</a>':'')+
    '<a href="#corpsRelu">Bilan relu</a></div>'+btn('nav','Corriger le bilan','','text',2)+'</aside>'+
    '<div class="lecture"><div class="barZoom">'+zoomHTML()+'</div><article class="document" id="corpsRelu">'+heading()+elementsDeMiseEnPage()+corps+
    '<div id="finBilan" class="finEdition"><div class="topline"><strong>'+h(indications[f.suivi])+'</strong>'+btn('consignes','Modifier les consignes','','text')+'</div>'+
    (f.suivi==='non'?'<p>La synthèse clôt le bilan. Aucun projet ne sera exporté.</p>':'')+
    (!config.ready?'<p>Rédaction manuelle. Pour les propositions d’IA, utilisez le site privé connecté ou le lanceur avec une clé.</p>':'')+
    ficheHTML()+'</div>'+editeurFin('synthese')+(f.suivi==='non'?'':editeurFin('projet'))+orientation+
    finHTML(config.cabinet)+'<details class="archives"><summary>Annexe fixe incluse dans les exports</summary>'+pageAnnexe()+'</details></article></div></div>'+
    '<div class="dock"><div class="wrap">'+btn('nav','Bilan','back','text',2)+'<span id="relus"></span>'+exportActions()+'</div></div>'
}
function ouvrirFin(cible='finBilan'){
  if(!corpsPret(etat,rubriques))return message('Marquez toutes les rubriques du bilan comme relues avant la dernière étape.',true)
  initialiserFin()
  etat.fin.active=true
  changed();display(3);document.getElementById(cible)?.scrollIntoView({block:'start'})
}
function modifierConclusion(t){
  const k=t.dataset.conclusion
  if(!finales.includes(k)||k==='projet'&&(!syntheseValide(etat)||etat.fin.suivi==='non'))return
  const d=etat.draft[k]??=makeDraft(k,{text:'',mode:'manuel',phrases:[],warnings:[]})
  if(!t.dataset.saved){d.prev={...d,prev:null};t.dataset.saved='1'}
  d.text=t.value;d.checked=false;d.edited=true;d.error='';changed()
  const b=t.closest('.paragraph')
  b.querySelector('.validate').classList.remove('checked')
  b.querySelector('.validate span').textContent=k==='synthese'?'Valider la synthèse':'Valider le projet'
  b.querySelector('[data-act=restaurerFin]').hidden=false
  const sources=b.querySelector('.under details')
  if(sources)sources.remove()
  if(k==='synthese'&&$('#g-projet')&&!$('#attendSynthese')){
    invaliderFin(etat,'projet')
    $('#g-projet').outerHTML=editeurFin('projet')
    resize()
  }
  countRead()
}
async function validerConclusion(k){
  const d=etat.draft[k]
  if(!corpsPret(etat,rubriques)||!finales.includes(k)||k==='projet'&&(!syntheseValide(etat)||etat.fin.suivi==='non'))return
  if(!d?.text?.trim())return message('Complétez le texte avant de le valider.',true)
  const ok=estRelu(etat,k)
  if(!ok&&(d.perime||stale(k))&&!await modal('Valider après modification','<p>Le texte a été conservé. Avez-vous vérifié sa cohérence avec la version actuelle et les consignes ?</p>','Valider le texte'))return
  if(d.perime||stale(k))d.edited=true
  d.checked=!ok;d.error='';d.perime=false;d.fingerprint=fingerprint(k)
  changed();rerender('s-'+(k==='synthese'&&d.checked&&etat.fin.suivi!=='non'?'projet':k))
}
const exportActions=()=>btn('print','Imprimer','print','text')+btn('word','Word','down','soft')+btn('pdf','Exporter en PDF','down','primary')
function verifierEnvoiFin(p){
  const n=p.analyse?1:2,objet=p.task==='synthese'?'de la synthèse':'du projet de soin'
  const resume=Object.values(p.sujet).map(h).join(' · ')
  return modal('Vérifier avant envoi','<p>Préparation '+objet+' · '+n+' appel'+(n>1?'s':'')+' à OpenAI · '+h(config.models[p.task])+'</p>'+
    '<p>Le bilan relu et les données ci-dessous seront transmis. Le masquage est partiel. Les notes brutes et les rubriques omises sont exclues.</p>'+
    '<div class="preview"><p><b>'+resume+'</b></p>'+p.bilan.map(r=>'<p><b>'+h(rubriques[r.id].label)+'</b> '+h(r.texte)+'</p>').join('')+'</div>'+
    (p.synthese?'<p><b>Synthèse validée · '+h(indications[p.suivi])+'</b></p><div class="preview">'+h(p.synthese)+'</div>':'')+
    '<p><b>Consigne '+objet+'</b></p><p class="preview">'+h(p.consigne||'Aucune')+'</p>'+
    (p.analyse?'<details><summary>Analyse transmise</summary><div class="preview">'+h(Object.keys(contratFin().champs).flatMap(k=>p.analyse[k].map(x=>[x.texte,x.appuis,x.limites].filter(Boolean).join(' '))).concat(p.analyse.vigilances).join('\n'))+'</div></details>':'<p>L’analyse sera produite à partir du bilan seul puis utilisée pour la rédaction.</p>')+
    '<p>'+(p.task==='synthese'?'Trois exemples de synthèses':'Deux exemples de projets')+(config.personnalise?' adaptés et anonymisés':' de la bibliothèque générique')+' accompagneront la rédaction. Ces appels sont payants. Le fournisseur peut conserver des journaux.</p>','Confirmer l’envoi',{wide:true})
}
async function genererFin(k){
  if(!config.ready||!finales.includes(k))return message('L’IA est indisponible. Vous pouvez écrire à la main.',true)
  initialiserFin()
  const source=etat,contrat=contratFin(),recalculer=k==='synthese'&&recalcul.has(2)
  const demande=()=>{
    const objet=donneesFin(source,rubriques,k,contrat)
    if(recalculer)delete objet.analyse
    return objet
  }
  const p=demande()
  let signature=JSON.stringify(p)
  if(!await verifierEnvoiFin(p))return
  const arret=new AbortController()
  let minuterie
  const interrompu=new Promise((_,rejeter)=>arret.signal.addEventListener('abort',()=>rejeter(arret.signal.reason),{once:true}))
  const appelFin=objet=>{
    clearTimeout(minuterie)
    minuterie=setTimeout(()=>arret.abort(Error('Délai dépassé. Le travail existant est conservé.')),180000)
    return Promise.race([post('conclusion',{...objet,confirmed:true,signal:arret.signal}),interrompu])
  }
  const inchangé=()=>{
    if(source!==etat||signature!==JSON.stringify(demande()))throw Error('Le dossier a changé. La proposition a été écartée.')
  }
  let d
  try{
    inchangé()
    spinner('Préparation du bilan final…',()=>arret.abort(Error('Génération annulée. Les textes sont conservés.')))
    if(!p.analyse){
      $('#avancement').textContent='Analyse du bilan relu…'
      const a=await appelFin(donneesFin(source,rubriques,'analyse',contrat))
      inchangé()
      p.analyse=validerFiche(a,new Set(p.bilan.map(r=>r.id)),contrat,rubriques)
      if(!recalculer){
        source.fin.analyse={...p.analyse,cle:source.fin.cle}
        signature=JSON.stringify(p)
        changed()
      }
    }
    if(!p.analyse.reperes.length||k==='projet'&&!p.analyse.besoins.length)
      throw Error(p.analyse.vigilances[0]||'Les éléments disponibles ne suffisent pas. Consultez la fiche ou rédigez à la main.')
    $('#avancement').textContent=k==='projet'?'Rédaction du projet de soin…':'Rédaction de la synthèse…'
    const res=await appelFin(p)
    inchangé()
    d=construireTexteFin(p,res)
  }catch(e){
    done()
    if(source===etat&&source.fin.analyse&&corpsPret(source,rubriques))ouvrirFin()
    message(arret.signal.aborted?arret.signal.reason.message:e.message||'Rédaction interrompue. Le texte est conservé.',true)
    return
  }finally{clearTimeout(minuterie);done()}
  const avant=etat.draft[k]?.text
  if(avant?.trim()){
    const cle=t=>t.toLocaleLowerCase('fr').replace(/[^\p{L}\d]/gu,'')
    if(cle(avant)===cle(d.text))return message('La proposition est identique. Votre version a été conservée.')
    const html='<h3>Votre version</h3><div class="preview">'+h(avant)+'</div><h3>Nouvelle proposition</h3><div class="preview">'+h(d.text)+'</div>'+alerteFin(d.warnings)+
      (k==='synthese'&&etat.draft.projet?'<p>Le projet sera conservé et devra être revu après validation de la nouvelle synthèse.</p>':'')
    if(!await modal('Comparer les versions',html,'Utiliser la proposition',{no:'Garder ma version',wide:true}))return
  }
  inchangé()
  if(recalculer){source.fin.analyse={...p.analyse,cle:source.fin.cle};recalcul.delete(2)}
  installerFin(etat,k,d,rubriques)
  changed();ouvrirFin(k==='synthese'?'finBilan':'g-projet')
}

async function exporter(print){
  if(!nomRequis())return
  if(isDirty()||pending()||etat.rows.some(r=>!permis(r.section,r.source)))return message('Revoyez le classement avant l’export.',true)
  synchroniserFin(etat,rubriques)
  const termine=enCoursDeFin(etat)&&idsCorps(etat,rubriques).length
  if(termine&&!corpsPret(etat,rubriques)){
    if(page!==2)display(2,true)
    return message('Terminez la relecture du bilan avant de valider les conclusions.',true)
  }
  if(termine&&!finValide(etat)){
    if(page!==3&&corpsPret(etat,rubriques))ouvrirFin()
    return message('Validez la synthèse et, si un suivi est envisagé ou à discuter, le projet avant l’export.',true)
  }
  const ids=withContent().filter(k=>!(k==='projet'&&etat.fin?.suivi==='non'))
  const invalid=ids.find(id=>!etat.draft[id]||stale(id)||etat.draft[id].error||etat.draft[id].perime)
  if(invalid){rerender('s-'+invalid);return message('Une rubrique a changé ou n’a pas pu être rédigée. Vérifiez-la d’abord.',true)}
  const first=ids.find(id=>!etat.draft[id].checked)
  if(first&&print!=='pdf'){rerender('s-'+first);return message('Marquez chaque rubrique comme relue après vérification, y compris les suppressions.',true)}
  const texts=textesDuDocument(etat,ids)
  if(!Object.keys(texts).length)return message('Le document est vide.',true)
  if(!await modal('Dernière vérification',(!termine&&corpsPret(etat,rubriques)?'<p>Ce document sera exporté sans synthèse ni projet. Pour les ajouter, choisissez Bilan final.</p>':'')+(first?'<p>La relecture est incomplète. Chaque page portera la mention de brouillon et la signature sera omise.</p>':'')+'<p>'+dot(Object.keys(texts).length,'rubrique')+' dans le document. Vérifiez l’identité, les scores, les faits rapportés et vos conclusions. L’annexe fixe reprend les treize épreuves du modèle. Vérifiez que cette liste convient au bilan. L’export contient les données nominatives en clair.</p>',
    print==='pdf'?(first?'Télécharger un brouillon non signé':'Créer le PDF'):print?'Imprimer':'Créer le fichier Word'))return
  if(print==='pdf'){
    const blob=produirePDF(etat.identity,texts,config.plan,{...cadreVerifie(),cabinet:config.cabinet},!!first)
    return saveBlob(blob,first?'Bilan-brouillon.pdf':'Bilan-psychomoteur.pdf')
  }
  if(!print){
    const blob=await post('word',{identity:etat.identity,texts,intro:cadreVerifie().intro||''},true)
    saveBlob(blob,'Bilan-psychomoteur.docx')
  }else{
    const planImpression=config.plan.map(g=>g.items[0]?.id==='projet'&&!texts.projet?{...g,title:'ORIENTATIONS',items:g.items.filter(r=>r.id==='orientations')}:g)
    $('#paper').innerHTML=heading()+planImpression.map(g=>group(g,g.items.filter(r=>texts[r.id]).map(r=>
      (g.items.length>1&&g.title!==r.label&&r.id!=='projet'?'<h3>'+h(r.label)+'</h3>':'')+(modeleWord.defs[r.id]?'<p class="definition">'+h(modeleWord.defs[r.id])+'</p>':'')+'<p>'+h(texts[r.id])+'</p>'))).join('')+
      finHTML(config.cabinet)+pageAnnexe()
    window.print()
    $('#paper').innerHTML=''
  }
}
function stopMic(){
  if(rec){rec.onresult=null;rec.onend=null;rec.abort();rec=null}
  for(const b of all('[data-act=dictate]')){b.innerHTML=ic('mic')+'<span>Dicter</span>';b.classList.remove('listening');$('#interim').textContent='';$('#interimA').textContent=''}
}
async function dictate(parents){
  const target=$(parents?'#anamnese':'#notes')
  if(rec){rec.stop();return}
  const R=window.SpeechRecognition||window.webkitSpeechRecognition
  const fallback=async()=>{
    await modal('Dicter sur cet ordinateur','<p>La reconnaissance locale du français est indisponible ici. Placez le curseur dans les notes puis utilisez la dictée du système.</p><p><b>Mac</b> · Activez Dictée dans les réglages Clavier, puis utilisez le raccourci indiqué.<br><b>Windows</b> · Appuyez sur Windows + H.</p><p>Vérifiez d’abord si le système transmet l’audio à un service distant. Plume ne bascule pas automatiquement vers une dictée en ligne.</p>','Placer le curseur',{only:true})
    target.focus()
  }
  if(!R||!('processLocally' in R.prototype))return fallback()
  try{
    if(R.available){
      const status=await R.available({langs:['fr-FR'],processLocally:true})
      if(status==='downloadable'&&R.install){
        if(!await modal('Français hors ligne','<p>Le navigateur peut télécharger son module de français pour la dictée locale.</p>','Installer'))return
        if(!await R.install({langs:['fr-FR']}))return fallback()
      }else if(status!=='available')return fallback()
    }
    if(!target.isConnected||rec)return
    const r=rec=new R()
    r.lang='fr-FR';r.processLocally=true;r.continuous=true;r.interimResults=true
    const b=target.closest('.work').querySelector('[data-act=dictate]')
    r.onresult=e=>{
      let temp=''
      for(let i=e.resultIndex;i<e.results.length;i++){
        const s=e.results[i][0].transcript
        if(e.results[i].isFinal){
          target.setRangeText((target.selectionStart?' ':'')+s.trim(),target.selectionStart,target.selectionEnd,'end')
          target.dispatchEvent(new Event('input',{bubbles:true}))
        }else temp+=s
      }
      $(parents?'#interimA':'#interim').textContent=temp
    }
    r.onend=()=>{if(rec===r)stopMic()}
    r.onerror=()=>{if(rec===r){stopMic();message('Dictée interrompue. Vérifiez le microphone et la disponibilité du français local.',true)}}
    r.start();target.focus()
    b.classList.add('listening');b.innerHTML=ic('stop')+'<span>Arrêter</span>'
  }catch{stopMic();await fallback()}
}
async function save(){
  stopMic()
  if(!await modal('Sauvegarder ce dossier','<p>Le fichier .plume chiffré contient les notes et les versions rédigées. Ce mot de passe sera indispensable à la réouverture.</p>'+
    '<label>Mot de passe, 12 caractères minimum<input type="password" id="pass" autocomplete="new-password"></label><label>Confirmation<input type="password" id="repeat" autocomplete="new-password"></label><p id="passerr"></p>',
    'Télécharger',{check:()=>{
      const v=$('#pass').value
      if(v.length<12||v!==$('#repeat').value){$('#passerr').textContent='Utilisez deux fois le même mot de passe de 12 caractères au moins.';return false}return true
    }}))return
  const pass=$('#pass').value
  dlg.querySelectorAll('input').forEach(el=>{el.value=''})
  spinner('Chiffrement du dossier…')
  const blob=await chiffrer(etat,pass)
  saveBlob(blob,'Dossier-'+new Date().toISOString().slice(0,10)+'.plume')
  change=false;done();message('Téléchargement lancé. Conservez le fichier et son mot de passe séparément.')
}
// Les anciens dossiers peuvent avoir une notice saisie à la main. La garder
// consultable localement sans l'inclure dans les données à rédiger ou à exporter.
function migrerAnnexe(s){
  const anciennes=['principes','epreuves'],passages=[]
  if(!Array.isArray(s?.rows)||!s.draft)return
  for(const k of anciennes){
    if(typeof s.draft[k]?.text==='string')passages.push(s.draft[k].text)
    delete s.draft[k]
  }
  s.rows=s.rows.filter(r=>{
    if(anciennes.includes(r?.section)||(r?.section==='revoir'&&anciennes.includes(r.suggested))){
      if(typeof r.text==='string')passages.push(r.text)
      return false
    }
    if(anciennes.includes(r?.suggested))r.suggested='revoir'
    return true
  })
  if(passages.length)s.ancienneAnnexe=[...new Set([s.ancienneAnnexe,...passages].filter(Boolean))].join('\n')
}
function validateFile(s){
  const validId=id=>/^r[0-9]{1,9}$/.test(id)
  if(![1,2].includes(s.version)||!Array.isArray(s.rows)||!s.identity||!Number.isInteger(s.seq)||
      !Array.isArray(s.blocks)||s.blocks.length!==config.sources.length||s.blocks.some(b=>typeof b!=='string')||
      Object.keys(s.draft).some(k=>!Object.hasOwn(rubriques,k)||typeof s.draft[k].text!=='string'||!Array.isArray(s.draft[k].warnings))||
      s.rows.some(r=>!validId(r.id)||!['ignore','revoir',...Object.keys(rubriques)].includes(r.section)||typeof r.text!=='string'||
                     typeof r.quote!=='string'||!Number.isInteger(r.source)||r.source<0||r.source>5))
    throw Error('Format du dossier incompatible.')
}
async function load(file){
  if(!file||file.size>15000000)throw Error('Choisissez un fichier .plume de moins de 15 Mo.')
  if(!await modal('Ouvrir un dossier','<p>Cette opération remplacera le dossier dans cet onglet après déchiffrement.</p><label>Mot de passe<input id="pass" type="password" autocomplete="off"></label>','Ouvrir'))return
  const pass=$('#pass').value
  dlg.querySelectorAll('input').forEach(el=>{el.value=''})
  spinner('Ouverture du dossier…')
  const contenu=await ouvrir(await file.arrayBuffer(),pass)
  done();ouvrirDossier(contenu)
}
async function nouveau(demo){
  if((change||etat.classified||etat.blocks.some(Boolean))&&!await modal('Changer de dossier','<p>Les données présentes dans cet onglet seront remplacées. Sauvegardez-les d’abord si vous souhaitez les retrouver.</p>','Remplacer',{danger:true}))return
  suivi?.nouvelle();etatLocal(suivi?.actif?'Historique local · 10 versions':'Historique désactivé');zoomBilan=100
  recalcul.clear()
  dlg.innerHTML='';etat=vide();actif=0;annuler=[];filtre='tout';change=false
  if(demo){
    ai=false
    etat.identity={name:'Camille',age:'7 ans',school:'CE1'}
    etat.blocks[0]='Lors de la passation, les consignes sont comprises.\nLa marche sur la ligne est précise.\nSur le plan, 2 erreurs ?\nLe crayon est tenu de la main droite.\nL’enfant attrape la balle 3 fois sur 5.'
    etat.blocks[1]='Les parents rapportent que le sommeil est régulier.\nÀ la maison, les parents indiquent que Camille s’habille sans aide.'
    etat.blocks[2]='L’équilibre unipodal est maintenu 6 secondes.'
    etat.blocks[3]='L’enfant reproduit les rythmes avec les mains.'
    changed()
  }
  display(0,true)
}
async function action(a,k){
  const r=etat.rows.find(x=>x.id===k),d=etat.draft[k]
  switch(a){
    case 'historique':return historique()
    case 'moins':return changerZoom(zoomBilan-10)
    case 'plus':return changerZoom(zoomBilan+10)
    case 'taille':return changerZoom(100)
    case 'consignes':
      if(page!==2)display(2)
      $('#preparer')?.scrollIntoView({block:'center'});return
    case 'ouvrirFin':return ouvrirFin()
    case 'genererFin':return genererFin(k)
    case 'validerFin':return validerConclusion(k)
    case 'restaurerFin':
      if(!finales.includes(k)||!d?.prev||k==='projet'&&!syntheseValide(etat))return
      installerFin(etat,k,{...d.prev,perime:true,edited:true},rubriques)
      changed();rerender('s-'+k);return
    case 'nav':
      if(+k===3)return ouvrirFin()
      if(+k===0)return display(0,true)
      if(!nomRequis())return
      if(!etat.classified||isDirty()){
        if(!etat.blocks.some(b=>b.trim()))return message('Saisissez quelques notes ou essayez un exemple.')
        display(0,true);return message('Utilisez le bouton de classement dans Notes pour actualiser les observations.')
      }
      if(+k===2){proteger();isolerBrouillons()}
      if(+k===2&&(pending()||!withContent().length||withContent().some(id=>!etat.draft[id]))){
        display(1,true);return message('Vérifiez le classement puis choisissez une option de rédaction.')
      }
      display(+k,true);break
    case 'new':stopMic();return nouveau(false)
    case 'demo':stopMic();return nouveau(true)
    case 'options':stopMic();return options()
    case 'save':return save()
    case 'open':stopMic();$('#loadfile').click();break
    case 'import':stopMic();fichierPour=k==='parents'?1:actif;$('#txtfile').click();break
    case 'tab':if(+k===1)return;actif=+k;display(0);$('#notes').focus();break
    case 'dictate':return dictate(k==='parents')
    case 'sort':return tri()
    case 'retry':return tri(true)
    case 'filter':filtre=k;display(1,true);break
    case 'ignore':move(r,'ignore');break
    case 'accept':move(r,r.suggested);break
    case 'source':return source(r)
    case 'split':return scinder(r)
    case 'add':return add()
    case 'undo':if(annuler.length){retablirClassement(etat,annuler.pop());changed();rerender()}break
    case 'draft':return draft()
    case 'revision':return draft(true)
    case 'regen':return regen(k)
    case 'actualiser':return regen(k,true)
    case 'restore':
      if(!d?.prev)return
      etat.draft[k]={...d.prev,checked:false,prev:{...d,prev:null}}
      changed();rerender('s-'+k);break
    case 'clear':
      etat.draft[k]=makeDraft(k,{text:'',mode:'manuel',phrases:[],warnings:[],prev:{...d,prev:null}})
      changed();rerender('s-'+k);break
    case 'validate':
      if(stale(k)&&rubriques[k].anamnese)return message('Les sources ont changé. Revenez au classement.',true)
      if(d.error&&!d.text.trim()&&!await modal('Omettre cette rubrique','<p>Aucun texte n’a été produit. Confirmer l’omission dans le document final ?</p>','Omettre'))return
      if(stale(k)&&!await modal('Conserver après changement des notes','<p>Confirmez que votre version reste fidèle aux observations modifiées. Les anciennes références de phrases seront retirées.</p>','Conserver'))return
      if(stale(k)){d.checked=false;d.edited=true}
      d.checked=!d.checked;d.error='';d.fingerprint=fingerprint(k);changed();rerender();break
    case 'word':return exporter(false)
    case 'print':return exporter(true)
    case 'pdf':return exporter('pdf')
  }
}
function fail(e){done();message(e.message||'Cette action n’a pas abouti.',true)}
export function initialiser(configuration,dossier=null){
  recalcul.clear()
  config={...configuration,plan:planCabinet(configuration.plan)}
  rubriques=Object.fromEntries(config.plan.flatMap(g=>g.items.map(r=>[r.id,r])))
  etat=dossier||vide()
  ai=config.ready
}
export {notes,review,bilan,bilanFinal,pageAnnexe,migrerAnnexe,validateFile,proteger,isolerBrouillons,permis}
if(typeof document!=='undefined'){
main=$('#main');dlg=$('#modal')
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-act]')
  if(b&&!dlg.contains(b)&&!enCours)action(b.dataset.act,b.dataset.id).catch(fail)
})
document.addEventListener('input',e=>{
  const t=e.target, {field,fact,draft}=t.dataset
  if(t.matches('.grow'))autoSize(t)
  if(t.dataset.conclusion)return modifierConclusion(t)
  if(t.dataset.consigne){
    initialiserFin();etat.fin[t.dataset.consigne]=t.value;changed();return
  }
  if(t.id==='indication'){
    initialiserFin();etat.fin.suivi=t.value
    $('#pourProjet').hidden=t.value==='non';$('#sansProjet').hidden=t.value!=='non'
    changed();return
  }
  if(t.id==='anamnese'){etat.blocks[1]=t.value;changed();stats()}
  if(t.id==='notes'){etat.blocks[actif]=t.value;changed();stats()}
  if(field){etat.identity[field]=t.value;changed();if(field==='name')stats()}
  if(fact){
    if(!t.dataset.saved){record();t.dataset.saved='1'}
    const r=etat.rows.find(r=>r.id===fact)
    try{modifierObservation(etat,r,t.value);changed()}
    catch(erreur){t.value=r.text;autoSize(t);message(erreur.message,true);return}
    const b=$('[data-act=undo]');if(b)b.disabled=false
  }
  if(draft){
    const d=etat.draft[draft]
    if(!t.dataset.saved){d.prev={...d,prev:null};t.dataset.saved='1'}
    d.text=t.value;d.checked=false;d.edited=true;changed();countRead()
    const b=t.closest('.paragraph').querySelector('.validate')
    b.classList.remove('checked');b.querySelector('span').textContent=stale(draft)?'Conserver ma version':'Marquer relu'
    const refs=t.closest('.paragraph').querySelector('details')
    if(refs)refs.innerHTML='<summary>Sources · texte modifié</summary><ul>'+facts(draft).map(f=>'<li>'+h(f.text)+'</li>').join('')+'</ul>'
    const under=t.closest('.paragraph').querySelector('.under')
    if(!under.querySelector('[data-act=restore]'))b.insertAdjacentHTML('beforebegin',btn('restore','Restaurer','undo','text',draft))
    if(d.warnings.length&&!t.closest('.paragraph').querySelector('.notice'))t.insertAdjacentHTML('beforebegin','<div class="notice">'+d.warnings.map(x=>h(x)).join('<br>')+'</div>')
  }
})
document.addEventListener('change',async e=>{
  const t=e.target
  if(t.dataset.move)return move(etat.rows.find(r=>r.id===t.dataset.move),t.value)
  if(t.type!=='file'||!t.files[0])return
  const f=t.files[0];t.value=''
  try{
    if(t.id==='loadfile')return await load(f)
    if(!f.name.toLowerCase().endsWith('.txt')||f.size>300000)throw Error('Sélectionnez un texte brut .txt de moins de 300 Ko.')
    etat.blocks[fichierPour]+=(etat.blocks[fichierPour]?'\n':'')+await f.text();changed();display(0)
  }catch(e){fail(e)}
})
window.addEventListener('beforeunload',e=>{if((change&&!autoOK)||enCours){e.preventDefault();e.returnValue=''}})
window.addEventListener('resize',resize)
try{
  initialiser(await (await fetch('/api/config')).json())
  suivi=suiviLocal(config.espace||'local',etatLocal)
  if(!suivi.actif)statutLocal='Historique désactivé'
  display(0)
}catch{main.textContent='Plume ne peut pas joindre son serveur local. Rouvrez l’application avec le lanceur.'}

}
