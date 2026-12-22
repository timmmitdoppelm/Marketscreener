# Sicherheit

Die Seite und `data.json` sind öffentlich. Das Passwort im Browser ist ein Sichtschutz, kein Zugriffsschutz.

Im fremden Rahmen startet das Dashboard nicht. Sobald der Service Worker die Seite steuert, setzt er zusätzlich `frame-ancestors 'none'`. GitHub Pages selbst kann diesen Header nicht senden.

Einen Fehler in diesem Repository bitte als GitHub-Issue melden. Keine Schlüssel, Tokens oder persönlichen Exporte anhängen.
