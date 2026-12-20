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

## MINERVA 6 (Lebens-Dashboard, Testphase)

Läuft unter **https://aaltomistcloak.github.io/minerva/v6/** neben der bisherigen App, mit demselben Sheet und derselben Schnittstelle. Die bisherige Oberfläche bleibt unverändert.

Einmalig nötig:

1. Im Apps-Script-Editor `Code` durch `apps-script/Code.gs` ersetzen und speichern (`Index` bleibt).
2. Oben die Funktion `v6Einrichten` wählen und „Ausführen“. Google fragt nach neuen Rechten (Kalender, Training-Sheet). Erlauben. Dabei legt MINERVA die neuen Blätter an: Checkout, Aktivitaeten, Bewertungen, Eingang, Supplements, Sonntagsliste, Tagesstatus, Lebensrad. Bestehende Blätter und Zeilen bleiben, wie sie sind.
3. „Bereitstellen“ → „Bereitstellungen verwalten“ → Stift → Version „Neue Version“ → „Bereitstellen“. Die `/exec`-Adresse bleibt gleich.
4. Optional: `lifeAppOrdnen` ausführen. Das legt im Drive-Ordner „Life App“ die Unterordner Daten, Importe und Fotos an und sortiert das MINERVA-Sheet, das Training-Sheet und die Garmin-CSVs ein.
5. …/minerva/v6/ öffnen. Ist die bisherige App auf dem Gerät verbunden, verbindet sich MINERVA 6 automatisch. Erscheint beim ersten Mal die alte Oberfläche, einmal neu laden.

In MINERVA 6 fertig: Heute, Morgen, Abend-Check-out, Kopf leeren, Rückblick mit Lebensrad, Gesundheit mit Supplements und Trainingsdaten, Routinen mit 2-Minuten-Version und „Gewohnheit andocken“, Aufgaben (einfach), Einstellungen › Aktivitäten. Die übrigen Bereiche öffnen die bisherige App.

Quellcode der Oberfläche: `v6/build/` (`app.js`, `style.css`, `markup.html`, `icons.js`). `python3 v6/build/build.py` baut daraus `v6/index.html`.

## Sicherheit

- Ohne Schlüssel liefert die Schnittstelle nichts. Neuer Schlüssel: Funktion `appSchluesselErneuern` ausführen, danach alle Geräte neu verbinden.
- Die alte Oberfläche (`/dev`) zeigt Daten nur dem Besitzer des Skripts.
