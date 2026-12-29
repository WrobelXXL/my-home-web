# my-home-web

Das Haus im Browser und als durchsichtige Karte in Home Assistant: Solar, Haushalt, Netz, Batterie, Wallbox und Auto.
Die Werte kommen von [my-home-api](https://github.com/WrobelXXL/my-home-api), die zuerst eingerichtet sein muss.

- **Batterie:** Der Ring auf dem Schrank zeigt den Ladestand. Unter 10 % ist er rot, beim Laden pulsiert er.
- **Auto:** Ist es weg, ist der Carport leer. Am Kabel ist es mit der Wallbox verbunden, beim Laden fließt es grün durchs Kabel.
- **Licht und Wetter:** Tag, Nacht, Sonnenaufgang, Sonnenuntergang, Regen, Gewitter und Schnee, am Tag und in der Nacht.
  Wolken ziehen, nachts stehen Sterne am Himmel, Regen, Schnee und Blitze bewegen sich.
- **Zwei Seiten:** Der Knopf unten links dreht das Haus von der Straße zum Garten und zurück.
- **Geräte anklicken:** Solaranlage, Wechselrichter, Batterie, Wallbox und Auto öffnen ein Fenster mit den Werten von jetzt
  und dem Verlauf für Tag, Woche, Monat und Jahr.
- **Statistik:** Der Knopf oben rechts zeigt Erzeugung, Verbrauch, Direktverbrauch und Ladestand, auch zurückgeblättert.
  Aufgezeichnet wird, seit die API mit Verlauf läuft.
- **Räume:** eine zweite Karte mit einem Thermostat je Raum. Am Rädchen stellst du die Temperatur, ein Klick daneben zeigt den Verlauf.
- **Server:** eine dritte Karte mit dem Netzwerkschrank in 3D. Drehen, ein Gerät anklicken und Laufzeit, Auslastung, Temperatur,
  Speicherplatz, Anschlüsse und das letzte Backup ansehen, dazu der Verlauf über 24 Stunden, 7 und 30 Tage.
- **Wetter:** In Home Assistant steht oben links das Wetter, ein Klick zeigt die Vorhersage für Stunden und Tage.
- **Kameras:** Ein Klick auf eine der beiden Kameras zeigt sofort ihr Standbild und wechselt zum Livebild, sobald es läuft. Nur in Home Assistant.

## In Coolify einrichten

1. Neue Ressource → **Public Repository** → `https://github.com/WrobelXXL/my-home-web`, Build Pack **Docker Compose**.
2. Als Domain eine eigene Adresse mit **`http://`** eintragen, z. B. `http://haus.local`, dann **Deploy**. Variablen sind
   nicht nötig, solange Webseite und API im selben Coolify laufen.
3. Die Domain im Browser öffnen. Unter `/vorschau` lässt sich alles mit ausgedachten Werten ausprobieren.

Freiwillig: `API_URL` (`http://my-home-api:8000`) und `HOME_ASSISTANT` (siehe unten).
Nach einer Änderung an `API_URL` oder `HOME_ASSISTANT` neu deployen, die Werte werden beim Bauen eingetragen.

Die Seite hat keinen Login und zeigt, ob das Auto da ist. Sie gehört nur ins Heimnetz.

## In Home Assistant einbauen

1. Die Karte darf unter `http://home.…` im selben Netz erscheinen (Seite `haus.beispiel`, Home Assistant
   `home.beispiel`), dazu unter `http://home.local` und `http://homeassistant.local:8123`. Andere Adressen kommen in
   `HOME_ASSISTANT`, mehrere mit Leerzeichen trennen. Handys finden `.local` oft nicht, dafür eine andere Endung nehmen.
2. Einstellungen → Dashboards → ⋮ → **Ressourcen** → hinzufügen: `http://haus.local/karte.js` (Adresse dieser
   Webseite), Typ **JavaScript-Modul**.
3. Dashboard bearbeiten → Karte hinzufügen → **Mein Haus**.

Was die Batterie nicht selbst verrät, steht in der Karte und bleibt damit in Home Assistant (alles freiwillig):

```yaml
type: custom:mein-haus-karte
batterie: { modell: eco 8.0, kapazitaet: 8, serie: "12345", zyklen: 100, stand: "2026-01-31" }
```

**Räume:** Karte hinzufügen → **Meine Räume**. Ohne Einstellungen zeigt sie alle Thermostate. Was sich einstellen lässt,
steht oben in `public/karten/raeume.js`.

**Server:** Neue Ansicht vom Typ **Panel** anlegen → Karte hinzufügen → **Mein Server**. Welche Geräte die API abfragt, steht in
der README von my-home-api unter „Server und Netzwerk“.

Das Wetter nimmt die Karte aus der ersten Wetter-Entität in Home Assistant, den Stand der Sonne aus `sun.sun`. Die eigene
Seite kennt das Wetter nur, wenn in der API `WETTER` gesetzt ist.

**Kameras:** In Home Assistant die Integration der Kameras einrichten, z. B. Reolink, und die Geräte `cam1` (am Haus) und
`cam2` (am Carport) nennen. Heißen sie anders, lassen sie sich in den Einstellungen der Karte auswählen. Das Livebild geht
direkt von Home Assistant zum Browser, diese Webseite und die API sehen es nicht.

Läuft Home Assistant über `https://`, muss auch diese Seite ein gültiges Zertifikat haben.

## Aufbau

`app/haus.tsx` das Haus mit allen Ebenen · `app/stimmung.ts` welches Bild bei welchem Wetter · `app/wetter.tsx` Wolken,
Regen, Schnee und Blitze · `app/vorhersage.tsx` Wetterfenster · `app/geraete.tsx` Fenster der Geräte · `app/energie.tsx` und
`app/energiebild.tsx` Statistik · `app/diagramm.tsx` andere Diagramme · `app/zeitwahl.tsx` Tag bis Jahr · `app/thermostat.tsx`,
`app/raumfenster.tsx` und `app/raumbild.tsx` Räume · `app/schrankbild.tsx`, `app/serverfenster.tsx` und `app/serverdaten.ts` Server · `app/schrank` der Schrank in 3D (three.js) ·
`app/daten.ts` fragt die API ab · `app/karte`, `public/karte.js` und
`public/karten` Karten für Home Assistant · `app/vorschau` zum Ausprobieren · `public/haus` Bilder: `strasse-*` und
`garten-*` ohne Auto, `auto-*` nur das Auto

Die Bilder sind mit Higgsfield erzeugt. Schrift: [Figtree](https://github.com/erikdkennedy/figtree) (OFL 1.1).
