#!/usr/bin/env python3
# JD's RockRift Roller – Entwicklungsserver mit No-Cache-Headern.
#
#Warum: Browser cachen ES-Module (js/*.js) auch nach Code-Änderungen – ein
#Query-String auf index.html bustet diese Cache-Einträge NICHT. Das führte
#zeitweise zu „Gemisch aus alter und neuer Engine" im Test/Browser. Dieser
#Server sendet für ALLE Antworten Cache-Control: no-store.
#
#Aufruf: python3 tools/dev_server.py [PORT]   (Standard: 8000)
import http.server
import os
import socketserver
import sys

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
# Immer vom Projektroot aus servieren (unabhängig vom Startverzeichnis)
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()


with socketserver.TCPServer(('127.0.0.1', PORT), NoCacheHandler) as httpd:
    print(f"JD's RockRift Roller (No-Cache) auf http://127.0.0.1:{PORT}/")
    httpd.serve_forever()
