"""Document Word autonome. N'exporte ni notes, ni métadonnées techniques."""
import io
import re
from xml.sax.saxutils import escape
from zipfile import ZipFile, ZIP_DEFLATED
from trame import PLAN
from annexe import ANNEXE
from openai_api import Erreur

W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
C = "application/vnd.openxmlformats-officedocument.wordprocessingml."
REL = "http://schemas.openxmlformats.org/package/2006/relationships"
TYPES = "http://schemas.openxmlformats.org/package/2006/content-types"


def clean(t):
    return escape(re.sub(r"[\x00-\x08\x0b-\x1f]", "", str(t)))


from pathlib import Path
import json

# Formats, bordures et textes fixes extraits du document Word d’origine.
RACINE = Path(__file__).resolve().parent
MODELE = json.loads((RACINE / "static/modele.js").read_text(encoding="utf-8").split("export const modeleWord=",1)[1])
CABINET = json.loads((RACINE / "cabinet.json").read_text(encoding="utf-8")) if (RACINE / "cabinet.json").exists() else {}


def run(v, taille=20, gras=False, ital=False, ligne=False, bleu=False):
    style = ('<w:b/>' if gras else '') + ('<w:i/>' if ital else '')
    if bleu:
        style += '<w:color w:val="0563C1"/>'
    style += f'<w:sz w:val="{taille}"/>'
    if ligne:
        style += '<w:u w:val="single"/>'
    return ('<w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>' +
            style + '</w:rPr><w:t xml:space="preserve">' + v + '</w:t></w:r>')


def bordures(champ):
    return '<w:pBdr>'+''.join('<w:'+k+' '+ ' '.join(f'w:{c}="{v}"' for c,v in d.items())+'/>' for k,d in MODELE[champ].items())+'</w:pBdr>'


def patrons():
    # Les deux lanceurs et le navigateur remplissent les mêmes paragraphes Word.
    def p(k, texte, avant=None, apres=None, suite=False, bord="", extra="", alignement=None, ligne=None):
        fmt=MODELE["format"].get(k, MODELE["format"]["definition"])
        alignement=alignement or fmt.get('jc',{}).get('val','left')
        espace=fmt["spacing"].copy()
        if avant is not None: espace['before']=avant
        if apres is not None: espace['after']=apres
        if ligne: espace.update(line=ligne,lineRule='exact')
        spec=' '.join(f'w:{a}="{b}"' for a,b in espace.items())
        return ('<w:p><w:pPr>'+('<w:keepNext/>' if suite else '')+'<w:widowControl/>'+bord+extra+
                f'<w:spacing {spec}/><w:jc w:val="{alignement}"/></w:pPr>'+texte+'</w:p>')
    a,b="PLUME_A","PLUME_B"
    cab,titre,date,ident,classe,chap,taille=MODELE["taille"]
    bb=bordures('filets')
    return {
        "cabinet":p('cabinet',run(a,cab)+'<w:r><w:tab/></w:r>'+run(b,cab),0,80,True,extra='<w:tabs><w:tab w:val="left" w:pos="5664"/></w:tabs>',ligne=309),
        "contact":p('cabinet',run(a+' ',cab)+run(b,cab,ligne=True,bleu=True),0,80,True,ligne=309),
        "titre":p('titre',run(a,titre,gras=True),570,0,True,bb,ligne=400),
        "date":p('date',run(a,date),0,0,True,bb,ligne=390),
        "identite":p('identite',run(a,28,gras=True)+run(b,ident),0,0,True,bb,ligne=421),
        "classe":p('classe',run(a,classe),0,0,True,bb,ligne=363),
        "espace":p('corps',run(a),0,0,True,ligne=350),
        "label":p('definition',run(a,ligne=True)+run(b),0,210,ligne=245),
        "seul":p('definition',run(a,ligne=True),0,70,True,ligne=245),
        "tiret":p('corps',run(a),0,0,extra='<w:ind w:left="1060" w:hanging="350"/>',alignement="both",ligne=245),
        "chapitre":p('chapitre',run(a,chap,gras=True),360,345,True,bordures("cadre"),ligne=362),
        "definition":p('definition',run(a,taille,gras=True,ligne=True)+run(b,ital=True),80,80,True,ligne=245),
        "italique":p('definition',run(a,ital=True),0,210,True,ligne=245),
        "retenir":p('definition',run(a,gras=True),150,80,True,ligne=245),
        "fort":p('definition',run(a,gras=True),0,120,ligne=245),
        "texte":p('definition',run(a),0,240,ligne=245),
        "merci":p('merci',run(a),460,335,True,ligne=245),
        "signature":p('signature',run(a),0,80,True,ligne=245)
    }


def lignes_bilan(i, textes, intro):
    m=MODELE
    def lignes(k):
        return [v.strip() for v in textes.get(k,'').splitlines() if v.strip()]
    def rubrique(t, valeurs):
        for j,v in enumerate(valeurs):
            yield ("texte",v,"") if j else ("label",t+" : ",v)
    for k,(a,b) in enumerate(CABINET.get("lignes",[])):
        yield ("contact" if k in (3,4) else "cabinet",a,b)
    yield "titre",m["titre"],""
    if i.get("date"):yield "date",i["date"],""
    nom=" ".join(v for v in [i.get("name",""),i.get("surname","").upper()] if v)
    genre=i.get("accord") in ("m","f")
    e="e" if i.get("accord")=="f" else ""
    suite=((", âgé"+e+" de " if genre else " · ")+i["age"]) if i.get("age") else ""
    if i.get("birth"):suite+=" ("+("né"+e+" le " if genre else "naissance le ")+i["birth"]+")"
    if nom or suite:yield "identite",nom,suite
    if i.get("school"):yield "classe","En classe de "+i["school"],""
    yield "espace"," ",""
    yield from rubrique(m["titres"]["motif"],lignes("motif"))
    yield from rubrique("Destinataire(s)",i.get("to","").splitlines())
    if lignes("soins"):
        yield "seul",m["titres"]["soins"]+" :",""
        for v in lignes("soins"):yield "tiret","-    "+v.lstrip("-• "),""
    for g in PLAN[1:]:
        items=[r for r in g["items"] if lignes(r["id"])]
        if not items:continue
        pre=g["items"][0]["id"]
        if items[0]["anamnese"]:
            yield "label","Anamnèse : ",intro or "L’entretien a permis de recueillir les éléments suivants :"
            ordre="famille naissance alimentation sommeil sante developpement proprete sensoriel garde ecole social loisirs autonomie jeumaison emotions".split()
            for r in sorted(items,key=lambda r:ordre.index(r["id"])):
                yield from rubrique(m["titres"].get(r["id"],r["label"]),lignes(r["id"]))
            continue
        seule=pre=="projet" and not lignes("projet")
        yield "chapitre","ORIENTATIONS" if seule else m["groupes"].get(pre,g["title"].upper()),""
        if pre in ("modulation","lateralite","espace","temps","regulation","jeu"):yield "italique",m["defs"][pre],""
        for r in items:
            k=r["id"]
            recap=k.startswith("retenir_")
            if recap:yield "retenir","Ce que l’on retient :",""
            elif not seule and len(g["items"])>1 and k not in ("entretien","passation","temps","rythme","espace","projet"):
                yield "definition",m["titres"].get(k,r["label"].upper())," : "+m["defs"][k] if k in m["defs"] else ""
            for t in lignes(k):yield "fort" if recap else "tiret" if k=="projet" and t.startswith(("• ","- ")) else "texte",t,""
    yield "merci",m["fin"],""
    for t in CABINET.get("signature",i.get("signature","")).splitlines():yield "signature",t,""


def annexe_word():
    """Section A4 autonome, sans pied de page, texte Calibri modifiable dans Word."""
    a = ANNEXE
    def paragraphe(texte, *, gras=False, italique=False, titre=False, avant=0, apres=80,
                   justifie=False, fin=False):
        bord = ""
        if titre or fin:
            position = "top" if titre else "bottom"
            espace = 4 if titre else 18
            bord = f'<w:pBdr><w:{position} w:val="single" w:sz="4" w:space="{espace}" w:color="000000"/></w:pBdr>'
        props = ('<w:b/>' if gras else '') + ('<w:i/>' if italique else '')
        jc = "center" if titre else "both" if justifie else "left"
        return (f'<w:p><w:pPr>{bord}<w:spacing w:before="{avant}" w:after="{apres}" '
                f'w:line="{290 if titre else 245}" w:lineRule="exact"/><w:jc w:val="{jc}"/></w:pPr>'
                f'<w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>{props}'
                f'<w:color w:val="000000"/><w:sz w:val="{24 if titre else 20}"/></w:rPr>'
                f'<w:t xml:space="preserve">{clean(texte)}</w:t></w:r></w:p>')
    return (paragraphe(a["titre"], titre=True, gras=True, apres=79) +
            paragraphe(a["intro"], italique=True, justifie=True, apres=403) +
            paragraphe(a["legende"], gras=True) +
            "".join(paragraphe(t) for t in a["tests"]) +
            paragraphe(a["mention"], italique=True, justifie=True, avant=700, apres=0, fin=True))


def docx(info, textes, intro=""):
    out = io.BytesIO()
    if not any(textes.get(r["id"],"").strip() for g in PLAN for r in g["items"]):
        raise Erreur("Le document est vide.")
    formats=patrons()
    parties=[re.sub(r"PLUME_([AB])", lambda x: clean(a if x[1]=="A" else b), formats[k]) for k,a,b in lignes_bilan(info,textes,intro)]
    parties[-1]=parties[-1].replace("<w:keepNext/>","")
    body="".join(parties)
    # Fermer la section sur son dernier paragraphe pour ne pas générer de page blanche.
    fin_section = ('<w:sectPr><w:footerReference w:type="default" r:id="rF"/>'
                   '<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1416" w:right="1416" w:bottom="1416" '
                   'w:left="1416" w:header="500" w:footer="650" w:gutter="0"/></w:sectPr>')
    debut, reste = body.rsplit('</w:pPr>', 1)
    body = debut + fin_section + '</w:pPr>' + reste + annexe_word()
    body += ('<w:sectPr><w:footerReference w:type="default" r:id="rVide"/><w:type w:val="nextPage"/>'
             '<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="2840" w:right="1416" w:bottom="1134" '
             'w:left="1416" w:header="500" w:footer="650" w:gutter="0"/></w:sectPr>')
    footer=f'<w:ftr xmlns:w="{W}"><w:p/></w:ftr>'
    styles=('<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/>'
            '<w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="20"/><w:lang w:val="fr-FR"/></w:rPr></w:style>')
    with ZipFile(out, "w", ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", f'''<Types xmlns="{TYPES}">
        <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
        <Default Extension="xml" ContentType="application/xml"/>
        <Override PartName="/word/document.xml" ContentType="{C}document.main+xml"/>
        <Override PartName="/word/styles.xml" ContentType="{C}styles+xml"/>
        <Override PartName="/word/footer2.xml" ContentType="{C}footer+xml"/>
        <Override PartName="/word/footer1.xml" ContentType="{C}footer+xml"/></Types>''')
        z.writestr("_rels/.rels", f'<Relationships xmlns="{REL}"><Relationship Id="r1" Type="{R}/officeDocument" Target="word/document.xml"/></Relationships>')
        z.writestr("word/_rels/document.xml.rels", f'<Relationships xmlns="{REL}"><Relationship Id="rS" Type="{R}/styles" Target="styles.xml"/><Relationship Id="rF" Type="{R}/footer" Target="footer1.xml"/><Relationship Id="rVide" Type="{R}/footer" Target="footer2.xml"/></Relationships>')
        z.writestr("word/styles.xml", f'<w:styles xmlns:w="{W}">{styles}</w:styles>')
        z.writestr("word/document.xml", f'<w:document xmlns:w="{W}" xmlns:r="{R}"><w:body>{body}</w:body></w:document>')
        z.writestr("word/footer1.xml", footer)
        z.writestr("word/footer2.xml", f'<w:ftr xmlns:w="{W}"><w:p/></w:ftr>')
    return out.getvalue()
