## 1. Architektur

> Wie ist deine Lösung aufgebaut? Welche wesentlichen technischen Entscheidungen hast du getroffen und warum?

Ich habe einen einfachen Tech-Stack gewählt, der für interaktive Webanwendungen optimiert ist: TanStack Start, Tailwind CSS, React, MobX und shadcn-Komponenten. Ich habe TanStack Start statt Next.js gewählt, da es auf Vite basiert und sich besonders für SPAs eignet, aber ähnlich wie Next.js funktioniert.

Um Daten zu speichern, verwende ich SQLite mit Drizzle und einem Fake-S3-Client, der Dateien lokal speichert. Dieser Stack ist einfach und kann leicht ersetzt werden, wenn das Projekt wirklich realisiert werden sollte.

Für KI verwende ich das Vercel AI SDK mit Zod-Schemas und OpenRouter, um einfach auf verschiedene KI-Modelle zuzugreifen. Dabei nutze ich Gemini- und Claude-Modelle, DeepSeek für den Chat im Editor sowie ElevenLabs zur Sprachgenerierung.

## 2. AI-Systemdesign

> Wie wird aus dem Artikel ein Reel? Wie hast du die Qualität und Zuverlässigkeit der Ergebnisse überprüft?

1. Import: Texte und Bilder werden ohne KI aus dem PDF gelesen. Das funktioniert zuverlässig mit Exporten aus Google Chrome.
2. Planen: Ein Agent plant mehrere Reels. Dabei nutzt er verschiedene Ideen für ein spannendes Reel und wählt dafür das passende Format (Bildergeschichte, Key Fact, Talking Head oder Liste). Ein zweites Modell bewertet die Ideen, langweilige werden aussortiert.
3. Diese verschiedenen Ideen werden an weitere Agenten verteilt, die die gesamte Story planen und Referenzen auf den Originaltext berücksichtigen.
4. Nun folgt ein iterativer Prüfschritt. Code und ein Agent prüfen das Reel auf Faktentreue und geben Feedback an den vorherigen Agenten, der die Probleme korrigiert. Die erste Version beurteilt außerdem ein KI-Testzuschauer, der den Artikel nicht kennt. Es gibt unter Umständen mehrere Prüfrunden.
5. Nun gestaltet ein Agent das Cover bzw. die Vorschau für das Reel, damit es im Feed auffällt und angeklickt wird. In diesem Schritt werden auch Bilder und Highlights gestaltet und gegebenenfalls Texte mit KI vertont.

Die Agenten nutzen verschiedene Modelle über OpenRouter. Zum Schreiben und Prüfen werden bewusst unterschiedliche Modelle eingesetzt (Gemini schreibt, Claude Sonnet prüft), damit kein Modell seine eigenen Fehler bewertet.

**Qualität und Zuverlässigkeit**

- Der Faktenprüfer-Agent wird mit Evals getestet. Die Tests enthalten bewusst Fehler, die gefunden werden müssen.
- Um die Reel-Qualität zu testen und zu optimieren, habe ich ein internes Tool gebaut, mit dem ich aus Beispielartikeln Reels generieren, bewerten und kommentieren kann. Das Feedback kann gespeichert und verglichen werden.
- In zwei Runden konnte ich jeweils sechs Reels aus denselben sechs Artikeln bewerten und die Qualität von durchschnittlich 2,8 auf 4,8 von 5 Sternen verbessern. Die Aussagekraft ist jedoch begrenzt, da nur ich selbst bewertet habe.

## 3. AI-gestützte Entwicklung

> Wie hast du die Arbeit deiner AI-Coding-Tools gesteuert und überprüft? Zeige an einem konkreten Beispiel, wie du mit einem Vorschlag der AI umgegangen bist und warum.

Zuerst habe ich Claude die Basisstruktur nach meinen Vorgaben aufsetzen lassen. Dann habe ich mithilfe eines KI-Deep-Research-Reports einen Playground gebaut, um Videoanimationen und Effekte zu testen. Anschließend habe ich Beispiel-Reels von verschiedenen Instagram-Profilen grob nachgebaut. So konnte ich die Fähigkeiten definieren und den Video-Tech-Stack testen.

Die Verifizierung hat Claude zunächst komplett selbstständig mithilfe von Browser-Zugriff durchgeführt. Später habe ich die Ergebnisse manuell überprüft. Bis hierhin ist primär Frontend-Code entstanden. Ich habe geprüft, ob er verständlich ist und den Anforderungen entspricht.

Das Backend und fehlende Full-Stack-Features habe ich iterativ mit Spec-Driven Development gebaut. Nach jeder Iteration habe ich den Code überprüft.

**Ein konkretes Beispiel**

Die KI schlug vor, die Generierung von Reels mit KI vom Browser aus zu orchestrieren. An dieser Stelle habe ich die Implementierung nach dem Code-Review ändern lassen, denn beim Neuladen oder Schließen des Tabs wäre der Fortschritt verloren gegangen. Im Hinblick auf Stabilität und UX läuft die Generierung nun komplett auf dem Server.

Das interne Tool zur menschlichen Bewertung der KI-Ergebnisse war auch sehr hilfreich. Mit den Ergebnissen konnte ich die Qualität verbessern: von anfangs 1 auf 4 von 6 direkt verwendbare Reels.

## 4. Trade-offs

> Welche Kompromisse hast du bewusst gemacht? Was würdest du als Nächstes angehen, um die Anwendung produktiv einzusetzen?

1. Das Tool erstellt momentan nur Video-Content, keine Instagram-Slides oder Bildposts.
2. Der Import funktioniert momentan nur mit PDFs aus Chromium-basierten Browsern, die bestimmte Metadaten in den PDF-Dateien mitliefern. Das könnte man durch KI oder andere Tools wie die Azure Document Intelligence API, Cloudflare Workers AI (toMarkdown) oder Open-Source-Tools verbessern, um alle PDF-Formate verarbeiten zu können.
3. Der Fokus des Tools liegt momentan darauf, als Ideengeber zu agieren, nicht darauf, fertige Reels zu generieren. Es soll erste Konzepte für Reels erstellen, die dann schnell von einem Editor umgesetzt werden können. Einen Online-Editor für Nachbearbeitungen gibt es bisher nur als Prototyp, er ist noch kein vollständiges Feature. Mit wenigen Änderungen könnte man das Tool auch nutzen, um direkt fertige Reels zu erstellen.

**Nächste Schritte**

- Konkrete Aufgabe der Applikation festlegen. Wo steht sie im Workflow der Redaktion? → die App darauf optimieren.
- Entweder den Prozess vom Entwurf bis zum fertigen Reel optimieren oder direkt fertige Reels generieren.
- Authentifizierung, Produktionsdatenbank, echtes S3 und Job-Queue.
- Qualität verbessern: Zielgruppe festlegen, Formate finden und gegebenenfalls stärkere KI-Modelle verwenden.
- Interaktiven Prozess entwickeln, der es dem Editor ermöglicht, eigene Ideen oder Änderungswünsche an die KI-Agenten weiterzugeben.
- Man kann den Generierungsworkflow vermutlich mit weniger, aber mächtigeren Agenten vereinfachen und die Qualität verbessern.
