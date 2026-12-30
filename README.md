# Bettgeflüster

Web-App, die festhält, welches Stofftier heute im Bett schläft. `docs/` ist die fertige App (z. B. für GitHub Pages, Branch-Ordner `/docs`).

## Einrichten
1. console.firebase.google.com: Projekt anlegen (Tarif «Spark», gratis, Analytics aus).
2. Authentication → «E-Mail/Passwort» aktivieren → unter «Users» zwei Benutzer anlegen und deren UIDs notieren.
3. Firestore Database anlegen (Region z. B. europe-west6, Zürich; Produktionsmodus). Unter «Rules» den Inhalt von `firestore.rules` mit den zwei UIDs einfügen und veröffentlichen.
4. Projekteinstellungen → Web-App hinzufügen → `firebaseConfig` in `public/config.js` eintragen, dann `npm run build`.
5. `docs/` veröffentlichen, Adresse auf dem iPhone in Safari öffnen → Teilen → «Zum Home-Bildschirm». Erst in der installierten App anmelden.

Die Firebase-Konfiguration ist kein Geheimnis; geschützt werden die Daten durch die Regeln. Passwörter gehören nicht ins Repository.

## Entwickeln
`npm install --legacy-peer-deps`, `npm run build`, `npm test`, `npm run test:rules` (braucht Java 21 und Playwright).
`preview.html` ist die Demo in einer einzelnen Datei.
