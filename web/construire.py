"""Construit le site ou la démonstration autonome, sans dépendance et sans secret."""
from pathlib import Path
import base64, json, re, sys, io, zipfile
WEB=Path(__file__).resolve().parent
BASE=WEB.parent
sys.path.insert(0,str(BASE))
from conclusions import CONTRAT, contrat_public
from trame import PLAN, INDICES, RUBRIQUES, SOURCES, MANUEL
from classement import REFLEXES, SUIVI_COURANT, SUIVI_MESSAGE, CONSIGNES, DIRECTIVES, TRI, TRI_SEANCES, MOTIFS, LANGUE, PRIORITES, RISK, PROTEGE, PREFERENCE, NON_PASSE
from redaction import STYLE, MARQUEURS, ABREV
from style import EXEMPLES_STYLE, RETOUCHE, PERSONNALISE, GUIDES, consigne, REVISION, REFORMULATION
from word import docx, CABINET, patrons
from vigilance import MOTIFS_SEMANTIQUES
def js(v):
    return json.dumps(v,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')
def read(name):
    return (BASE/name).read_text(encoding='utf-8')
def assemble(target,offline=False):
    target=Path(target)
    target.mkdir(exist_ok=True,parents=True)
    with zipfile.ZipFile(io.BytesIO(docx({},{"motif":"EXEMPLE"}))) as z:
        pieces={name:z.read(name).decode() for name in z.namelist()}
    document=pieces['word/document.xml']
    avant,fin=document.split('<w:sectPr>',1)
    sect,reste=fin.split('</w:sectPr>',1)
    pieces["word/document.xml"]=avant.split('<w:body>',1)[0]+'<w:body>PLUMEBODY'+reste.split('</w:p>',1)[1]
    section='<w:sectPr>'+sect+'</w:sectPr>'
    plan=dict(plan=PLAN,sources=SOURCES,web=True,offline=offline,ready=False,models=dict(sort="gpt-6.3-astra",write="gpt-6.2-sol",style="gpt-6.2-sol",analyse="gpt-6.3-astra",synthese="gpt-6.3-astra",projet="gpt-6.3-astra"))
    plan["personnalise"]=PERSONNALISE and CONTRAT["personnalise"]
    if offline: plan["cabinet"]=CABINET
    plan["fiche"]=contrat_public()
    rules=dict(marqueurs=MARQUEURS,reflexes=REFLEXES.pattern,patrons=patrons(),vigilance=MOTIFS_SEMANTIQUES,indices={k:v.pattern for k,v in INDICES.items()},priorites=PRIORITES,
               motifs=MOTIFS,langue=LANGUE.pattern,suivi=SUIVI_COURANT.pattern,avisSuivi=SUIVI_MESSAGE,abrev=ABREV,risk=RISK.pattern,protege=PROTEGE.pattern,
               pref=PREFERENCE.pattern,absent=NON_PASSE.pattern,word=pieces,finDocument=section)
    ui=read('static/plume.js')
    ui=ui[:ui.index('async function post(')]+ui[ui.index('function modal('):]
    ui=ui.replace("initialiser(await (await fetch('/api/config')).json())","initialiser(await demarrer())")
    ui=ui.replace("Plume ne peut pas joindre son serveur local. Rouvrez l’application avec le lanceur.","Ouverture impossible. Vérifiez la connexion puis rechargez cette page.")
    if offline:ui=ui.replace("Essais sur cas fictifs uniquement. L’historique reste dans ce navigateur.","Mode hors ligne. Pour activer l’IA, ouvrez Plume par le lanceur.")
    script="const WEBPLAN="+js(plan)+", WEBREGLES="+js(rules)+", HORS_LIGNE="+js(offline)+"\n"
    for src in [read('static/lib.js'),read('static/modele.js'),read('static/mise-en-page.js'),read('static/historique.js'),read('static/zoom.js'),read('static/etat.js'),read('static/polices.js'),read('static/annexe.js'),read('static/page-fixe.js'),read('static/reprise.js'),read('static/pdf.js'),read('static/final.js'),read('static/dossier-final.js'),read('web/navigateur.js'),ui]:
        script+='\n'+re.sub(r'^(?:import .*|export \{.*\}|export )', '', src,flags=re.M)+'\n'
    html=read('static/index.html')
    html=html.replace('<link rel="stylesheet" href="/plume.css">','<style>'+read('static/plume.css')+'</style>')
    html=html.replace('<script type="module" src="/plume.js"></script>','<script type="module">'+script+'</script>' if offline else '<script type="module" src="/plume.js"></script>')
    for name in ["plume.svg","carnet.svg"]:
        data='data:image/svg+xml;base64,'+base64.b64encode((BASE/'static'/name).read_bytes()).decode()
        html=html.replace('/'+name,data)
        script=script.replace('/'+name,data)
    if offline:
        (target/'Essayer-Plume.html').write_text(html,encoding="utf-8")
        return
    ia=dict(fin=CONTRAT,cabinet=CABINET,sort=[CONSIGNES+DIRECTIVES[False],CONSIGNES+DIRECTIVES[True]],schemas=[TRI_SEANCES,TRI],
            revision=REVISION,reformulation=REFORMULATION,write={k:STYLE+consigne(k) for k in GUIDES},styles=EXEMPLES_STYLE,retouche={k:RETOUCHE+consigne(k) for k in GUIDES},plan=plan)
    worker='const HTML='+js(html)+', SCRIPT='+js(script)+', IA='+js(ia)+'\n'+read('static/final.js').replace('export ', '')+'\n'+read('web/serveur.js')
    (target/'index.js').write_text(worker,encoding="utf-8")
if __name__=="__main__":
    assemble(sys.argv[1] if len(sys.argv)>1 else str(BASE/'dist/server'),'--offline' in sys.argv)
