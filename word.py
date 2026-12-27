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


def para(t, style="Normal"):
    if not t.strip():
        return ""
    run = '<w:br/>'.join('<w:t xml:space="preserve">'+clean(line)+'</w:t>' for line in t.splitlines())
    return f'<w:p><w:pPr><w:pStyle w:val="{style}"/></w:pPr><w:r>{run}</w:r></w:p>'


def style(key, name, size, color, before, extra="", mark=""):
    base = "" if key == "Normal" else '<w:basedOn w:val="Normal"/>'
    return f'''<w:style w:type="paragraph" w:styleId="{key}"><w:name w:val="{name}"/>{base}
    <w:pPr><w:widowControl/><w:spacing w:before="{before}" w:after="95" w:line="290" w:lineRule="auto"/>{extra}</w:pPr>
    <w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>{mark}<w:color w:val="{color}"/><w:sz w:val="{size}"/><w:lang w:val="fr-FR"/></w:rPr></w:style>'''


def entete(info):
    identite = " ".join(x for x in [info.get("name", ""), info.get("surname", "")] if x)
    return [info.get("practice", ""), "Bilan psychomoteur", info.get("date", ""), identite,
            "  ·  ".join(v for v in [info.get("birth", ""), info.get("age", ""), info.get("school", "")] if v),
            "Destinataires — " + info["to"] if info.get("to") else ""]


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


def docx(info, textes):
    out = io.BytesIO()
    titres = ["Petit", "Title", "Centre", "Identite", "Centre", "Petit"]
    body = "".join(para(t, st) for t, st in zip(entete(info), titres))
    any_text = False
    for g in PLAN:
        lignes = [r for r in g["items"] if textes.get(r["id"], "").strip()]
        if not lignes:
            continue
        any_text = True
        body += para(g["title"], "Heading1")
        for r in lignes:
            if r["label"] != g["title"] and len(g["items"]) > 1:
                body += para(r["label"], "Heading2")
            for bloc in textes[r["id"]].strip().splitlines():
                body += para(bloc)
    if not any_text:
        raise Erreur("Le document est vide.")
    body += para(info.get("signature", ""), "Signature")
    # Fermer la section sur son dernier paragraphe pour ne pas générer de page blanche.
    fin_section = ('<w:sectPr><w:footerReference w:type="default" r:id="rF"/>'
                   '<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1247" w:bottom="1300" '
                   'w:left="1247" w:header="500" w:footer="650" w:gutter="0"/></w:sectPr>')
    debut, reste = body.rsplit('</w:pPr>', 1)
    body = debut + fin_section + '</w:pPr>' + reste + annexe_word()
    body += ('<w:sectPr><w:footerReference w:type="default" r:id="rVide"/><w:type w:val="nextPage"/>'
             '<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="2840" w:right="1416" w:bottom="1134" '
             'w:left="1416" w:header="500" w:footer="650" w:gutter="0"/></w:sectPr>')
    footer = f'''<w:ftr xmlns:w="{W}"><w:p><w:pPr><w:pStyle w:val="Petit"/><w:jc w:val="right"/></w:pPr>
    <w:r><w:t xml:space="preserve">Confidentiel     ·     Bilan psychomoteur      /      </w:t></w:r>
    <w:fldSimple w:instr="PAGE"/></w:p></w:ftr>'''
    keep = '<w:keepNext/>'
    centre = '<w:jc w:val="center"/>'
    bold = '<w:b/>'
    styles = "".join([
        style("Normal", "Normal", 22, "233336", 0),
        style("Petit", "Mention", 19, "476263", 30),
        style("Title", "Title", 38, "174D48", 180, keep+centre, bold),
        style("Identite", "Identité", 26, "1C3739", 90, keep+centre, bold),
        style("Centre", "Contexte", 22, "405C60", 0, centre),
        style("Heading1", "heading 1", 27, "16554C", 250, keep+'<w:outlineLvl w:val="0"/>', bold),
        style("Heading2", "heading 2", 23, "244846", 115, keep+'<w:outlineLvl w:val="1"/>', bold),
        style("Signature", "Signature", 22, "244846", 240, '<w:jc w:val="right"/>')])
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
