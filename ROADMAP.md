# ROADMAP: die ersten 12 Monate

Was in deinem ersten Jahr wann auf dich wartet. Die Zeiten gelten bei etwa 85 bis 100 % Planerfüllung,
egal ob du 1 oder 7 Tage pro Woche trainierst (geprüft mit der Simulation, `npm run xp-tabelle`).

**Status:** Alles in Teil 1 und 2 ist eingebaut und läuft von allein, ohne Update und ohne Internet.
Teil 3 sind Ideen für später.

## Grundregeln

- Alle paar Tage passiert etwas: ein Level, ein Abzeichen, ein Fund oder eine Saison-Stufe.
- Belohnungen geben keine XP. Sie verändern Aussehen, Titel und Freezes, nie die Level-Kurve.
- Nichts verlangt mehr Training als geplant. Extra-Einheiten bringen weder Saison-Punkte noch Fundchancen.
- Verpasstes ist nicht weg: Jede Saison kommt nach etwa 14 Monaten wieder.

## Teil 1: Kalender

Saison 1 beginnt in der Woche, in der du die App einrichtest. Jede Saison dauert 10 Wochen.

| Monat | Level am Monatsende | Saison | Neu für dich |
|---|---|---|---|
| 1 | 12 bis 14 | 1 Frostschmiede | Erste Abzeichen, sicherer erster Fund nach einer Planwoche, Saison (Lv 3), eigene Übungen (Lv 5), Wochenrückblick (Lv 7), Rang Redstone-Tüftler (Lv 10): Stahlblau und Emblem Blitz, Monatsrückblick (Lv 12), erster Monats-Boss, Saison-Titel und Emblem |
| 2 | 18 bis 19 | 1 Frostschmiede | 30-Tage-Streak, Farbthema Frost, Saison-Boss Frostriese |
| 3 | 23 bis 25 | 1, dann 2 Glutkern | Rang Diamantgräber (Lv 20): Amethyst, Goldregen, +1 Freeze-Platz. 12 Trainingswochen, 3 Monats-Bosse |
| 4 | 26 bis 29 | 2 Glutkern | Abzeichen Viertelhundert (Lv 25), 100-Tage-Streak, Farbthema Asche |
| 5 | 29 bis 32 | 2, dann 3 Sturmfront | Saison-Boss Aschefürst. Ab Level 30: Rang Netherit-Schmied mit Farbe Glut und Emblem Schild, Jahresrückblick |
| 6 | 32 bis 36 | 3 Sturmfront | 26 Trainingswochen, Titel, Emblem und Farbthema Sturm |
| 7 | 35 bis 39 | 3 Sturmfront, dann 4 Tiefsee | Saison-Boss Gewitterkönigin, Abzeichen Seriensieger (3 Saison-Bosse) |
| 8 | 37 bis 41 | 4 Tiefsee | Rang Enderjäger (Lv 40): Farbe Rubin. Die meisten Funde sind gesammelt, danach gibt es Freezes |
| 9 | 40 bis 45 | 4 Tiefsee | Farbthema Tiefsee, Saison-Boss Leviathan |
| 10 | 42 bis 48 | 5 Wüstensonne | Titel und Emblem der Wüstensonne |
| 11 | 45 bis 50 | 5 Wüstensonne | Saison-Boss Sandkoloss. Level 50: Rang Drachenbezwinger, +1 Freeze-Platz, Abzeichen Halbzeit |
| 12 | 47 bis 54 | 5, dann 6 Sternennacht | 12 Monats-Bosse, Abzeichen Ein ganzes Jahr, letzte Saison der ersten Runde |

Danach: Level 100 nach 2 bis 3 Jahren, dann Prestige mit +5 % Trainings-XP je Stufe (höchstens +25 %)
und eigenen Titeln.

## Teil 2: Saisons

| Nr. | Saison | Boss | Titel | Schwerpunkt der Quests |
|---|---|---|---|---|
| 1 | Frostschmiede | Der Frostriese | Frostgeborener | Volle Planwochen, Abwechslung, Volumen |
| 2 | Glutkern | Der Aschefürst | Gluthüter | Tages-Quests, Mobility, Rekorde |
| 3 | Sturmfront | Die Gewitterkönigin | Sturmreiter | Laufen, volle Planwochen, Mobility |
| 4 | Tiefsee | Der Leviathan | Tiefentaucher | Mobility, Volumen, Tages-Quests |
| 5 | Wüstensonne | Der Sandkoloss | Dünenläufer | Volle Planwochen, Rekorde, Abwechslung |
| 6 | Sternennacht | Der Sternenschlucker | Sternenfänger | Volumen, Tages-Quests, Laufen |

Quests, die nicht zu deinem Fokus passen (nur Gym oder nur Laufen), werden automatisch ersetzt.

Pfad in jeder Saison: Stufe 2 Titel, Stufe 4 Emblem, Stufe 6 Farbthema, Stufe 8 Überraschung, Stufe 10 Abzeichen.
Ab der zweiten Runde stehen Überraschungen an der Stelle von Stücken, die du schon hast.

## Teil 3: Ideen für später (noch nicht gebaut)

- Neue Saisons 7 bis 12, damit sich im zweiten Jahr weniger wiederholt
- Mehr Fundstücke für die Zeit nach dem ersten Jahr
- Eigene Technik-Ziele je Übung
- Meilenstein-Karten zum Teilen für einzelne Rekorde

## Inhalte ergänzen

| Was | Datei |
|---|---|
| Neue Saison | `app/src/config/seasons.ts` (am Ende anhängen) und passende Stücke in `rewards.ts` |
| Farben, Titel, Embleme, Konfetti, Level für Funktionen | `app/src/config/rewards.ts` |
| Abzeichen | `app/src/config/achievements.ts` |
| Saison-Länge, Fundchance, Prestige-Bonus, XP | `app/src/config/balance.ts` |

Nach Änderungen `npm test` laufen lassen. Die Tests prüfen, dass die Level-Ziele weiter stimmen.

## Phase 8: Motivation

Alles hier gibt keine XP, die Level-Kurve bleibt unberührt. Drehs gibt es nur für den Plan (nie für Mehrtraining).

| Neu | Wo | Zahlen in |
|---|---|---|
| Ziele mit 4 Etappen je Gewicht, jede Etappe gibt 1 Dreh | `/ziele` | `config/engagement.ts` (GOALS) |
| Übungs-Karten (Meisterschaft), Stufe n braucht 5·n² Punkte, Ränge ab Stufe 5, Glanz aus Truhen | `/meisterschaft` | MASTERY, MASTERY_TIERS |
| Saison-Geschichten, 5 Kapitel je Saison | `/saison` | `config/story.ts` |
| Mini-Boss = Wochenlast-Quest, Sieg gibt 1 Dreh | Dashboard | |
| Geist-Rennen im Workout (Vormonat oder letztes Mal) | Workout | GHOST |
| Vergleiche ("so viel wie 6 Elefanten") | Zusammenfassung | COMPARES |

Ideen für später: Saison-Geschichten für Runde 2, Ausrüstung am Level-Ring anzeigen.

## Phase 9: Ernsthaftes Training und Rekord-Glück

Reise und Ausrüstung sind entfernt. Nichts davon gibt XP.

| Neu | Wo | Zahlen in |
|---|---|---|
| Anstrengung je Satz (Wiederholungen im Tank, 0 bis 4+), optional | Workout | PROGRESSION |
| Vorschlag mit Anstrengung: Versagen = halten oder leichter, sehr leicht = +2 Wdh. | Workout | `game/suggest.ts` |
| Stillstand-Hinweis nach 3 Einheiten ohne Bestleistung | Workout | PROGRESSION |
| Harte Sätze pro Muskelgruppe und Woche mit Richtbereich | `/fortschritt` | VOLUME |
| Rekord-Truhen (Holz, Silber, Gold nach Größe des Sprungs), höchstens eine je Plan-Workout | `/truhen` | CHESTS |

## Phase 10: Mehr Erfolg und mehr Glück

Nichts davon gibt XP. Alles gibt es nur für den Plan, nie für Mehrtraining.

| Neu | Wo | Zahlen in |
|---|---|---|
| Leichte Woche: Hinweis bei Dauerbelastung, Leistungsdelle, vielen Sätzen bis ans Versagen oder 2 stagnierenden Übungen. Starten setzt Vorschläge auf 60 % | Dashboard, Workout | DELOAD |
| Kraftstandards: 1RM im Verhältnis zum Körpergewicht, fünf Stufen | `/fortschritt` | `config/standards.ts` |
| Aufwärmsätze automatisch aus dem Arbeitsgewicht | Workout | WARMUP |
| Pausentimer mit Empfehlung nach Gewicht und Anstrengung | Workout | REST_RULES |
| Glücksleiste: voll = garantierte Goldtruhe | `/truhen` | LUCK |
| Jackpot-Rad bei Level 25, 50, 75, 100 (Sammelstück + Goldtruhe) | `/gluecksrad` | MILESTONES |

## Phase 11: Draft-Karten

Nichts davon gibt XP. Die Karten sind Trainingsvarianten ohne zusätzliches Volumen.

| Neu | Wo | Zahlen in |
|---|---|---|
| Draft-Karten: vor jedem Workout 3 Karten (gewöhnlich, selten, episch), eine wählen oder keine. Das Angebot steht fest, die letzten Karten kommen nicht gleich wieder | Workout | `config/draft.ts` |
| Karte bestätigen ("Erfüllt"), in Plan-Workouts +1 Punkt für die Glücksleiste | Workout, Summary | LUCK.perCard |

## Phase 12: Aufgeräumt, Glücksrad und Talente entfernt

Das Rad brachte dem Training nichts, die Talente drehten sich fast nur ums Rad. Alles Glück läuft jetzt über Truhen.

| Änderung | Wo |
|---|---|
| Rad, Talente und Dreh-Anzeigen entfernt | `/gluecksrad` gibt es nicht mehr |
| Offene Drehs werden beim Start einmalig zu Holztruhen | `convertOpenSpins` |
| Ziel-Etappen und besiegter Mini-Boss geben je eine Holztruhe | `CHEST_ORIGIN` |
| Meilenstein-Jackpot (Level 25, 50, 75, 100) ist eine Goldtruhe | MILESTONES |
| Planeinheiten tragen `planned` selbst, alte Dreh-Einträge zählen für die Glücksleiste weiter | `luckState` |

## Phase 13: Runs

Ein Run ist ein Trainingsblock von 5 Wochen: 3 Aufbau, 1 leicht, 1 Boss. Er endet nie mit einer Strafe, gibt keine XP,
und Belohnungen gibt es nur für Plan-Einheiten.

| Neu | Wo | Zahlen in |
|---|---|---|
| Run starten mit Boss-Übung. Boss = eigene Bestleistung (1RM, letzte 12 Wochen) zum Start | `/run` | RUN |
| Woche 4 ist automatisch eine leichte Woche (`profile.deloads` mit `run`) | Workout, Dashboard | RUN.weeks, DELOAD |
| Boss-Woche: Siegsatz mit 5 Wiederholungen, kein Einzelversuch. Truhe: besiegt Gold, herausgefordert Silber, sonst Holz (ab 5 Einheiten) | Workout, `/run` | RUN |
| Deck: Start mit 6 Karten, nach jedem Plan-Workout 1 aus 3 (neue Karte oder Verbesserung), verzichten erlaubt | Summary, `/run` | `config/draft.ts`, RUN |
| Kartentypen Technik, Kraft, Fokus. Kombo: 3 erfüllte Karten eines Typs je Run-Woche (2 bei 2 Trainingstagen) = Truhe | `/run` | RUN.comboSize |
| 7 Relikte, Auswahl zum Start und ab Woche 3 | `/run` | RELICS, RELIC_FX |
| 8 Karten werden durch die ersten 4 geschafften Runs freigeschaltet | überall | `unlockAfter` |

Tabelle `runs` ab Datenbank-Version 9, im Backup enthalten. Später möglich: Wochenkarte mit Wegen wie bei Slay the Spire.

## Phase 14: Gewicht passt sich direkt an

| Neu | Wo | Zahlen in |
|---|---|---|
| Nach jedem Arbeitssatz wird der nächste eingestellt (Wiederholungen + "Noch im Tank"). Höchstens 10 % je Satz, mindestens eine Stufe. Nicht in leichten Wochen und bei Zeitübungen | Workout, `game/autoreg.ts` | AUTOREG |
| Aufbauwochen im Run: Startvorschlag passt zum Tank-Ziel der Woche | Workout | RUN.weeks |
| "Noch im Tank" wird nach jedem Satz neu abgefragt. Ohne Angabe bleibt das Gewicht, außer bei zu wenigen Wiederholungen | Workout | |

## Phase 15: Workout auf einem Bildschirm

| Neu | Wo |
|---|---|
| Gewicht, Wiederholungen, Tank und Pause ohne Scrollen (geprüft ab 360 × 640) | Workout |
| Level, Boss und Karte als schmale Zeile, Antippen zeigt alles | Workout |
| Genau eine Hinweiszeile (Boss, Aufwärmen, nächster Satz, Vorschlag) | Workout |
| Sätze von heute und vom letzten Mal per Antippen der Satz-Zeile, dort auch löschen | Workout |
| Karte bestätigen auch beim Beenden | Workout |

## Phase 16: Die Mine (Hauptspiel)

Ersetzt Karten und Runs (Phasen 11 und 13). Trainingsverlauf und Gewichtsvorschläge bleiben unverändert. Die Mine gibt nie XP.

| Neu | Wo | Zahlen in |
|---|---|---|
| Jeder Arbeitssatz und jeder Kilometer nach Plan bringt Erz, höchstens 24 Sätze je Workout. Mehrtraining bringt keins | Workout, `game/mine.ts` | MINE |
| Rekord öffnet eine Goldader (10-mal so viel Erz, höchstens 2 je Workout) | Workout, Rekord-Bildschirm | MINE.veinMult, maxVeins |
| Verkaufen mit Zählwerk, Münzregen und Tönen. Alles selbst gezeichnet und im Browser erzeugt | `/mine`, Zusammenfassung, Dashboard | `ui/mine/`, `lib/mineSound.ts` |
| 20 Erze, von Kohle bis Netherit, danach erfundene ab Sternchenerz | `/mine` | ORES |
| Ausbau: Spitzhacke (mehr Erz), Lore (besserer Preis), Stollen (nächstes Erz) | `/mine` | UPGRADES |
| 12 Schätze aus Kisten: verkaufen oder behalten (dauerhaft besserer Preis) | `/truhen`, `/schatzkammer` | TREASURES, TREASURE_ODDS |
| Erfüllte Planwochen erhöhen den Preis, Ruhetage bringen etwas Erz (höchstens 3 am Stück) | `/mine` | MINE |
| Alte Workouts bringen einmalig rückwirkend Erz, ein laufender Run endet ohne Nachteil | beim Start | `openMine`, `retireRuns` |

Richtwerte aus der Simulation (`game/mineSim.ts`): 1 Mio. nach rund 1 Monat, 1 Mrd. nach rund 4 Monaten, 1 Bio. nach rund 1 Jahr.
Datenbank-Version 10 mit `mine`, `hauls`, `treasures`, alles im Backup enthalten. `runs` bleibt nur als Verlauf.

Danach ergänzt: Ränge passen zur Mine (RANKS, Steinklopfer bis Minenlegende). Verkaufs-Klang mit echten Münz-Schwingungen (`lib/mineSound.ts`), Stollen heißt jetzt "Tiefer graben".

## Umbau: 10-Wochen-Programm, Mine und Fotos (31.12.2026)

Raus sind XP, Level, Ränge, Prestige, Karten, Quests, Bosse, Kisten, Schätze, Abzeichen, Kumpel, Tiefenbohrung, Streak, Ziele, Rückblicke und Saisons. Die Tabellen bleiben in der Datenbank, offene Kisten und Kumpel wurden einmalig zu Geld (`retireExtras`).

| Neu | Wo | Zahlen in |
|---|---|---|
| 10-Wochen-Programm, verpasste Tage rutschen nach hinten | Heute, `/plan`, `game/program.ts` | `config/program.ts` |
| Vorgabe je Satz mit letztem Ergebnis, Vorschlag und Pause aus dem Plan | `/workout` | `config/program.ts` |
| Vorher-Nachher-Fotos mit Vergleichsregler | `/fotos` | |
| Kamera mit altem Foto durchsichtig darüber, Selbstauslöser 3 oder 10 s | `/fotos/kamera` | |
| Tiefer graben kostet nur noch Geld | `/mine` | LAYER_GROWTH |

Richtwerte aus der Simulation: 1 Mio. nach rund 3 Wochen, 1 Mrd. nach rund 7 Wochen, 1 Trillion nach rund 5 Monaten.
Datenbank-Version 11 mit `photos`. Fotos kommen nur auf Wunsch in die Sicherung.

### Fotos ohne Hintergrund

Knopf „Hintergrund entfernen“ direkt auf dem Bild, auf `/fotos` und gleich nach der Aufnahme. Gerechnet wird auf dem Gerät mit MediaPipe (`lib/cutout.ts`, `lib/guided.ts`), gespeichert wird nur der Umriss, das Original bleibt unverändert. Paket und Modell (etwa 20 MB) lädt die App erst beim ersten Gebrauch, danach geht es ohne Netz.
MediaPipe schickt von sich aus Messwerte an Google. Die Content-Security-Policy in `index.html` sperrt das: Die App darf nur mit der eigenen Adresse sprechen. Diese Regel nicht entfernen.

Ansichten: Vorne, Seite, Hinten, Beine, jeweils mit Umriss für Mann und Frau. Alle sind freiwillig, nach einem Foto schlägt die App höchstens eine weitere vor (`nextPose`).

### Planauswahl

`/plan` zeigt alle Pläne, `/plan/:id` einen davon. Vier mit festem Ablauf stehen in `config/program.ts` (PROGRAMS): 10-Wochen-Programm (unverändert), Ganzkörper (8 Wochen, 3-mal) und Ober- und Unterkörper (8 Wochen, 4-mal), die beiden neuen mit leichter Woche 5. Es läuft immer nur einer, ein angefangener lässt sich später fortsetzen (`pausedRun`). Fehlt die Kennung `id`, ist es das 10-Wochen-Programm.

`10w-plus` ist die angepasste Version des 10-Wochen-Programms: weniger Sätze für den Oberkörper, Kniebeugen und Kreuzheben zuerst, 2,5 bis 3 Minuten Pause bei schweren Übungen, leichte Woche 5, Beintag ab Woche 6. In der App heißt es einfach „10-Wochen-Programm“. Das Original (`10w`) ist aus der Auswahl (`retired`), die Daten müssen aber bleiben: Laufende Durchgänge und frühere Trainings beziehen sich darauf.

### Verlauf und Rekorde

`/uebung/:id` zeigt den Verlauf einer Übung mit dem wirklich bewegten Gewicht (`ui/LiftHistory.tsx`), im Training öffnet er sich als Fenster. `/rekorde` ist die Bestenliste mit Steigerung und nächstem Rekord. Rekord heißt hier: mehr Gewicht als je zuvor, oder gleich viel mit mehr Wiederholungen (`game/lifts.ts`).

### Trainer

Kommt eine Übung drei Trainings lang nicht voran, steht vor dem ersten Satz eine Karte mit drei Vorschlägen: leichter neu aufbauen, eine Minute länger pausieren, ähnliche Übung (`game/coach.ts`, `pages/workout/CoachSheet.tsx`). Leichte Wochen und Pausen über drei Wochen zählen nicht. Die Entscheidung liegt im Profil (`coach`), danach wird neu gezählt. Ein Tausch gilt für den Rest des Durchgangs (`settings.program.swaps`) und lässt sich im Plan zurücknehmen. War ein Satz heute deutlich zu schwer, wird der nächste leichter vorgeschlagen (`adviseSet`, `lighter-now`).

### Gewicht und Bauchumfang

`/koerper` zeigt freiwillige Messungen als ruhige Kurve (`game/body.ts`, `ui/BodyChart.tsx`): Die Linie ist der geglättete Trend, die Punkte sind die Messungen. Ein Eintrag je Tag, Tabelle `body` (DB v12), gespeichert in kg und cm. Kein Ziel, keine Erinnerung, keine Bewertung. Nur zwei Fälle werden erklärt, die die Waage allein nicht zeigt (`bodyNote`). Die Fotoseite zeigt die Veränderung zwischen beiden Fotos.

### Rückblick

`/rueckblick/:run/halbzeit` und `/ende` (`game/recap.ts`, `pages/Recap.tsx`): Seite für Seite zum Weitertippen. Seiten ohne Daten entfallen. Angeboten nach dem entscheidenden Training, auf „Heute“ (Halbzeit einmal, höchstens zwei Wochen lang) und immer unter „Fortschritt“. Gesehen steht im Profil (`recapSeen`). Bei den Steigerungen zählen Grundübungen dreifach, Bauchübungen kaum. Das Bild (`ui/recapImage.ts`) zeigt die Figur; eigene Fotos kommen nur per Schalter dazu, und der ist jedes Mal aus. Beide Bilder zum Teilen nutzen `ui/shareCanvas.ts`.

### Muskelkarte

`/muskeln` (unter „Fortschritt“) zeigt die ganze Figur, jeder Muskel leuchtet so hell, wie er in der Kalenderwoche trainiert wurde. Richtwerte sind `MUSCLES[].weekly` mal Ziel, Mithelfen zählt halb (`game/muscleWeek.ts`). Was der Plan in dieser Woche noch bringt, zählt mit: „Hier ist noch Platz“ steht nur da, wenn auch damit unter 60 Prozent zusammenkommen, und nie in einer leichten Woche. Gemalt wird in `ui/bodyLayers.ts`: Oberkörper und Beine werden übereinandergelegt (`FIT`), jeder Muskel ist eine eigene Lichtschicht.

### Große Pausenuhr

Nach jedem Satz geht die Pause als ganze Seite auf (`RestClock` in `pages/workout/RestCard.tsx`), beim letzten Satz einer Übung erst nach der Feier. „Kleiner“ macht daraus die Karte unten, das merkt sich das Gerät (`localStorage`, `rest-small`), bis man die Karte wieder antippt. Der Bildschirm bleibt im Training an, höchstens 20 Minuten ohne Berührung (`lib/wakeLock.ts`).

### Figur im Training

Neben dem Übungsnamen steht die Figur mit den Muskeln der Übung (`TrainFigure.tsx`). Beim Wechsel zwischen „Heute“ und Training gleitet sie von der einen Stelle zur anderen (`ui/glide.ts`), bei weniger Bewegung steht sie sofort da.
