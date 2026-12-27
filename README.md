# my-home-web

Das Haus im Browser und als durchsichtige Karte in Home Assistant: Solar, Haushalt, Netz, Batterie, Wallbox und Auto.
Die Werte kommen von [my-home-api](https://github.com/WrobelXXL/my-home-api), die zuerst eingerichtet sein muss.

- **Batterie:** fünf Balken, von unten nach oben immer heller grün. Unter 10 % ist sie rot, beim Laden pulsiert der nächste Balken.
- **Auto:** Ist es weg, ist der Carport leer. Am Kabel ist es mit der Wallbox verbunden, beim Laden fließt es grün durchs Kabel.
- **Licht:** Tag, Dämmerung und Nacht gehen nach dem Stand der Sonne ineinander über.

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

Ein Klick aufs Haus zeigt es groß über dem Dashboard, noch ein Klick oder Escape schließt es wieder. Auf einem hochkant
gehaltenen Handy liegt es dann quer.

Läuft Home Assistant über `https://`, muss auch diese Seite ein gültiges Zertifikat haben.

## Aufbau

`app/haus.tsx` das Haus mit allen Ebenen · `app/daten.ts` fragt die API ab · `app/karte` und `public/karte.js` Karte für
Home Assistant · `app/vorschau` zum Ausprobieren · `public/haus` Bilder: `haus-*` ohne Auto, `auto-*` nur das Auto

Die Bilder sind mit Higgsfield erzeugt. Schrift: [Figtree](https://github.com/erikdkennedy/figtree) (OFL 1.1).
