#!/usr/bin/env python3
"""Interface locale Plume. Pas de base de données ni de journal des requêtes."""
import argparse
import getpass
import json
import os
import secrets
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from style import PERSONNALISE
from conclusions import conclure, CONTRAT, contrat_public
from classement import classer, decouper, preparer
from openai_api import Erreur, options
from redaction import rediger, contenu, verifier_origine, pour_redaction
from trame import PLAN, SOURCES, MANUEL
from word import docx, CABINET

STATIC = Path(__file__).parent / "static"
MIME = {**{"/"+f+".js":"text/javascript" for f in ("modele","mise-en-page","zoom","historique","final","dossier-final")},
        "/annexe.js": "text/javascript", "/page-fixe.js": "text/javascript", "/": "text/html", "/plume.css": "text/css", "/plume.js": "text/javascript",
        "/polices.js": "text/javascript", "/pdf.js": "text/javascript", "/reprise.js": "text/javascript",
        "/etat.js": "text/javascript", "/lib.js": "text/javascript", "/carnet.svg": "image/svg+xml", "/plume.svg": "image/svg+xml"}
LIMIT = 5 * 1024 * 1024
TOKEN = secrets.token_urlsafe(32)


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def send(self, body, mime="application/json", status=200):
        if not isinstance(body, bytes):
            body = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'self'; frame-ancestors 'none'; form-action 'none'; object-src 'none'; base-uri 'none'")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Referrer-Policy", "no-referrer")
        self.end_headers()
        self.wfile.write(body)

    def autorise(self, post=False):
        addr = "127.0.0.1:" + str(self.server.server_port)
        return (self.headers.get("Host") == addr and
                self.headers.get("Sec-Fetch-Site", "none") in ("none", "same-origin") and
                (not post or (self.headers.get("Origin") == "http://" + addr and
                              self.headers.get("X-Plume") == TOKEN and
                              self.headers.get_content_type() == "application/json")))

    def do_GET(self):
        if not self.autorise():
            return self.send({}, status=403)
        if self.path == "/api/config":
            conf = options()
            return self.send(dict(plan=PLAN, sources=SOURCES, token=TOKEN, cabinet=CABINET,
                                  ready=bool(conf.pop("key")), models=conf, personnalise=PERSONNALISE and CONTRAT["personnalise"], fiche=contrat_public()))
        if self.path in MIME:
            file = STATIC / (self.path[1:] or "index.html")
            return self.send(file.read_bytes(), MIME[self.path] + "; charset=utf-8")
        self.send({}, status=404)

    def do_POST(self):
        if not self.autorise(post=True):
            return self.send({}, status=403)
        try:
            n = int(self.headers.get("Content-Length", "0"))
            if not 0 < n <= LIMIT:
                raise Erreur("Contenu vide ou trop long.")
            p = json.loads(self.rfile.read(n))
            prive = p.get("private", {})
            ia = p.get("ai") is True
            if ia and p.get("confirmed") is not True:
                raise Erreur("Confirmez l’envoi à OpenAI.")
            if self.path == "/api/preview":
                if "blocks" in p:
                    return self.send(preparer(decouper(p["blocks"], documents=True), prive))
                for k, fs in p["parts"].items():
                    verifier_origine(k, fs, p.get("anamnese"))
                items=[item for k, fs in p["parts"].items() if k not in MANUEL
                       for item in contenu(k, fs, prive)]
                if p.get("actuel","").strip():
                    items.append(dict(origine="Texte actuel à reformuler",texte=pour_redaction(p["actuel"],prive)))
                return self.send(items)
            if self.path == "/api/sort":
                return self.send(classer(p["blocks"], prive, ia))
            if self.path == "/api/write":
                verifier_origine(p["section"], p["facts"], p.get("anamnese"))
                return self.send(rediger(p["section"], p["facts"], prive, ia, p.get("audit") is not False,
                                         actuel=p.get("actuel",""),reprise=p.get("reprise") is True))
            if self.path == "/api/conclusion":
                return self.send(conclure(p))
            if self.path == "/api/word":
                return self.send(docx(p["identity"], p["texts"], p.get("intro","")),
                                 "application/vnd.openxmlformats-officedocument.wordprocessingml.document")
            self.send({}, status=404)
        except (BrokenPipeError, ConnectionResetError):
            pass
        except Erreur as ex:
            self.send({"error": str(ex)}, status=422)
        except (ValueError, KeyError, TypeError, IndexError, AttributeError):
            self.send({"error": "Données invalides ou incomplètes."}, status=400)
        except Exception:
            self.send({"error": "Erreur locale. Votre travail reste dans l’onglet."}, status=500)


def main():
    parser = argparse.ArgumentParser(description="Plume · bilans psychomoteurs")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--sans-navigateur", action="store_true")
    parser.add_argument("--cle", action="store_true", help="Saisir une clé pour cette session seulement")
    args = parser.parse_args()
    if args.cle and not options()["key"]:
        cle = getpass.getpass("Clé OpenAI (saisie masquée), Entrée pour le mode local : ").strip()
        if cle:
            os.environ["OPENAI_API_KEY"] = cle
    try:
        httpd = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    except OSError:
        httpd = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    url = f"http://127.0.0.1:{httpd.server_port}"
    print(f"\nPlume est ouvert sur {url}\nGardez cette fenêtre ouverte. Ctrl+C pour arrêter.\n", flush=True)
    if not args.sans_navigateur:
        threading.Timer(0.5, webbrowser.open, args=[url]).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()


if __name__ == "__main__":
    main()
