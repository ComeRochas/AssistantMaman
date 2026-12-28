"""Client Responses minimal. La clé reste dans le processus Python."""
import json
import os
import re
import ssl
import time
import urllib.error
import urllib.request
from pathlib import Path


class Erreur(Exception):
    pass


def options():
    env = {}
    fichier = Path(__file__).with_name(".env")
    if fichier.is_file():
        for ligne in fichier.read_text(encoding="utf-8-sig").splitlines():
            if ligne.strip() and not ligne.lstrip().startswith("#") and "=" in ligne:
                k, v = ligne.split("=", 1)
                env[k.strip()] = v.strip().strip("\"'")
    def valeur(k, default=""):
        return os.getenv(k, env.get(k, default)).strip()
    return dict(key=valeur("OPENAI_API_KEY"),
                sort=valeur("PLUME_TRI", "gpt-6.3-astra"),
                write=valeur("PLUME_REDACTION", "gpt-6.2-sol"),
                audit=valeur("PLUME_CONTROLE", "gpt-6.2-sol"),
                **{k:valeur("PLUME_FINAL", "gpt-6.3-astra") for k in ("analyse","synthese","projet")})


def obj(**props):
    return {"type": "object", "properties": props, "additionalProperties": False,
            "required": list(props)}


def liste(item):
    return {"type": "array", "items": item}


def choix(items):
    return {"type": "string", "enum": list(items)}


STR = {"type": "string"}
INT = {"type": "integer"}


class SansRedirection(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def request_payload(task, instructions, data, schema):
    return {"model": options()[task], "store": False,
            "reasoning": {"effort": "medium" if task in {"sort","analyse","synthese","projet"} else "low"},
            "instructions": instructions, "input": json.dumps(data, ensure_ascii=False, separators=(",", ":")),
            "text": {"format": {"type": "json_schema", "name": "plume_" + task,
                                 "strict": True, "schema": schema}}}


def decode(result):
    if result.get("status") != "completed":
        raise Erreur("Réponse interrompue. Réduisez le volume de notes puis réessayez.")
    parts = [p for m in result.get("output", []) if m.get("type") == "message"
             for p in m.get("content", [])]
    if any(p.get("type") == "refusal" for p in parts):
        raise Erreur("Demande refusée par le modèle. Vous pouvez compléter à la main.")
    try:
        answer = json.loads("".join(p["text"] for p in parts if p["type"] == "output_text"))
        if isinstance(answer, dict):
            return answer
    except (ValueError, KeyError):
        pass
    raise Erreur("Réponse inexploitable. Les données existantes sont conservées.")


def appel(task, instructions, data, schema):
    key = options()["key"]
    if not key:
        raise Erreur("Clé absente. Activez le mode local ou configurez la clé au lancement.")
    payload = request_payload(task, instructions, data, schema)
    req = urllib.request.Request("https://api.openai.com/v1/responses",
        data=json.dumps(payload).encode(),
        headers={"Authorization": "Bearer " + key, "Content-Type": "application/json"})
    client = urllib.request.build_opener(SansRedirection())
    for k in range(2):
        try:
            with client.open(req, timeout=160) as res:
                return decode(json.load(res))
        except urllib.error.HTTPError as ex:
            if k == 0 and ex.code in (429, 502, 503):
                time.sleep(2)
                continue
            msg = {400: "Paramètres ou modèle refusés. Vérifiez les modèles du fichier .env.",
                   401: "Clé OpenAI refusée.", 403: "Droits insuffisants pour ce modèle.",
                   404: "Modèle indisponible sur ce compte. Vérifiez le fichier .env.",
                   429: "Quota ou débit dépassé. Attendez avant de réessayer."}
            raise Erreur(msg.get(ex.code, "Service OpenAI indisponible.")) from None
        except (OSError, ssl.SSLError, ValueError):
            raise Erreur("Connexion à OpenAI impossible ou interrompue. Vérifiez le réseau et les certificats.") from None


def masquer(text, prive, positions=False):
    """Minimisation complémentaire, jamais une garantie d'anonymisation."""
    tokens = re.findall(r"[\wÀ-ÿ’-]{2,}", ("" if positions and prive.get("prenomDirect") else (prive.get("name") or "")) + " " + (prive.get("surname") or ""))
    tokens += [x.strip() for x in (prive.get("mask") or "").splitlines() if x.strip()]
    def cacher(valeur):
        return (lambda m: re.sub(r"\S+", valeur, m[0])) if positions else valeur
    for token in sorted(set(tokens), key=len, reverse=True):
        if positions:
            token = re.sub(r"[•\s]+", " ", token).strip()
            if not token:
                continue
        text = re.sub(r"(?<!\w)" + re.escape(token) + r"(?!\w)", cacher("[PERSONNE]"), text, flags=re.I)
    text = re.sub(r"\S+@\S+\.\S+", cacher("[COURRIEL]"), text)
    text = re.sub(r"(?<!\d)(?:\+33\s?|0)[1-9](?:[ .-]?\d{2}){4}(?!\d)", cacher("[TÉLÉPHONE]"), text)
    return re.sub(r"(?<!\d)\d{1,2}[./-]\d{1,2}[./-](?:\d{4}|\d{2})(?!\d)", cacher("[DATE]"), text)
