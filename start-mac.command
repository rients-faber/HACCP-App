#!/bin/bash
# Dubbelklik dit bestand op je MacBook om de app te starten.
cd "$(dirname "$0")"
echo "HACCP-logboek draait op http://localhost:8080  (sluit dit venster om te stoppen)"
(sleep 1; open "http://localhost:8080") &
python3 -m http.server 8080
