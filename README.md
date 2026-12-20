# MINERVA

Davids persönliches Organisationssystem als installierbare Web-App.

- **Oberfläche:** diese Seite (GitHub Pages). Startet sofort aus dem Speicher des Geräts, läuft im Vollbild und offline.
- **Daten:** bleiben im Google Sheet „MINERVA_Datenbank“. Die App spricht über Apps Script (`apps-script/Code.gs`, Funktion `doPost`) mit dem Sheet, geschützt mit einem geheimen Schlüssel.
- **In diesem Repository liegen keine Daten und keine Schlüssel.** Den Schlüssel kennt nur das Apps-Script-Projekt und jedes verbundene Gerät.

## Einrichten (einmalig)

1. **Apps Script aktualisieren:** Im Apps-Script-Editor `Code` und `Index` durch `apps-script/Code.gs` und `apps-script/Index.html` ersetzen, speichern.
2. **Schlüssel anlegen:** Oben im Editor die Funktion `appEinrichten` wählen, „Ausführen“. Im Ausführungsprotokoll steht der Schlüssel. Kopieren.
3. **Schnittstelle freigeben:** „Bereitstellen“ → „Neue Bereitstellung“ → Typ „Web-App“, „Ausführen als: Ich“, „Zugriff: Jeder“ → „Bereitstellen“. Die Web-App-URL (endet auf `/exec`) kopieren. Die bisherige Bereitstellung bleibt, wie sie ist.
4. **App verbinden:** Die App öffnen, Adresse und Schlüssel eintragen, „Verbinden“.
5. **Installieren:** iPhone/iPad: Safari → Teilen → „Zum Home-Bildschirm“. Android/PC: Chrome → „App installieren“. Auf dem iPhone hat die installierte App einen eigenen Speicher: dort einmal neu verbinden.

## Updates

- **Oberfläche:** neue Dateien in dieses Repository. Die App lädt sie im Hintergrund und ist beim nächsten Öffnen auf dem neuen Stand.
- **Apps Script** (selten nötig): `Code`/`Index` ersetzen, speichern, dann „Bereitstellen“ → „Bereitstellungen verwalten“ → Stift → Version „Neue Version“ → „Bereitstellen“.

## MINERVA 6 (Hauptversion seit 20.12.2026)

- **https://aaltomistcloak.github.io/minerva/** ist MINERVA 6, das Lebens-Dashboard.
- **https://aaltomistcloak.github.io/minerva/alt/** ist die bisherige Oberfläche mit allen Bereichen, die noch nicht umgezogen sind (Finanzen, Menschen, Küche, Packliste usw.). Beide nutzen dasselbe Sheet, dieselbe Schnittstelle und dieselbe Verbindung auf dem Gerät.
- Der alte Link …/v6/ leitet auf die Hauptversion um.
- Server-Einrichtung (einmalig): `Code` durch `apps-script/Code.gs` ersetzen, `v6Einrichten` ausführen, neue Bereitstellungsversion. Optional `lifeAppOrdnen` für den Drive-Ordner „Life App“.
- Quellcode der Oberfläche: `build/` (`app.js`, `style.css`, `markup.html`, `icons.js`). `python3 build/build.py` baut daraus `index.html`.

## Sicherheit

- Ohne Schlüssel liefert die Schnittstelle nichts. Neuer Schlüssel: Funktion `appSchluesselErneuern` ausführen, danach alle Geräte neu verbinden.
- Die alte Oberfläche (`/dev`) zeigt Daten nur dem Besitzer des Skripts.
