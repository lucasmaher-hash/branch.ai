// Branch AI · Beispieldaten. Alles erfunden, keine KI.
// Regel: Eine Runde = ein Punkt im Baum = eine Nutzer-Nachricht (U) oder ein Merge (M). Quellen „Runde n“ müssen dazu passen.
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

// Kleines Markdown für Antworten: ### Überschrift, - Liste, 1. Liste, > Zitat, | Tabelle |, **fett**, _kursiv_
function md(src) {
  const inline = (s) => esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|[\s(„])_(.+?)_(?=$|[\s.,:;!?)“])/g, '$1<em>$2</em>')
    .replace(/(\d) (€|%|cm|mm|kg|Uhr|Min\.|px|Sek\.)/g, '$1\u00a0$2').replace(/\b(Runde|Station|Kapitel|Seite) (\d)/g, '$1\u00a0$2').replace(/z\. B\./g, 'z.\u00a0B.')
  return src.trim().split(/\n\s*\n/).map((block) => {
    const lines = block.trim().split('\n').map((l) => l.trim()), all = (re) => lines.every((l) => re.test(l)), strip = (re) => lines.map((l) => `<li>${inline(l.replace(re, ''))}</li>`).join('')
    if (/^### /.test(lines[0]) && lines.length === 1) return `<h4>${inline(lines[0].slice(4))}</h4>`
    if (all(/^- /)) return `<ul>${strip(/^- /)}</ul>`
    if (all(/^\d+\. /)) return `<ol start="${parseInt(lines[0])}">${strip(/^\d+\. /)}</ol>`
    if (all(/^> ?/)) return `<blockquote>${lines.map((l) => inline(l.replace(/^> ?/, ''))).join('<br>')}</blockquote>`
    if (all(/^\|/)) {
      const [head, ...rows] = lines.map((l) => l.split('|').slice(1, -1).map((c) => inline(c.trim())))
      return `<div class="table"><table><thead><tr>${head.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
    }
    return `<p>${lines.map(inline).join('<br>')}</p>`
  }).join('')
}

const U = (t) => ({ r: 'user', t: esc(t) })
const C = (t, chips) => ({ r: 'claude', t: md(t), chips })
const M = (from, name, n) => ({ r: 'merge', from, name, n }) // Merge als eigene Runde im Ziel-Chat
const mkState = (rows) => rows.map(([kind, text, src]) => ({ kind, text: esc(text), src }))

const DATA = {
  // ---------------------------------------------------------------- Café-Landingpage
  'Café-Landingpage': {
    side: [{ id: 'n1', type: 'note', name: 'offene-fragen.md', text: 'Öffnungszeiten am Samstag mit dem Café klären\nFotos vom Innenraum bis Montag\nInstagram: @cafe.ecke' }],
    open: 'texte',
    branches: [
      { id: 'main', name: 'Main', parent: null, from: 1, to: 7, state: 'main', checkpoint: 4, checkpointNote: 'Zielgruppe, Ton und Seitenaufbau stehen', pos: 280, task: 'Seitenstruktur abstimmen', notes: ['Zielgruppe und Ton stehen', 'Farbschema ist gemergt'] },
      { id: 'farbschema', name: 'Farbschema', parent: 'main', fork: 2, from: 3, to: 5, state: 'merged', mergeRow: 6, pos: 200 },
      { id: 'texte', name: 'Texte', parent: 'main', fork: 3, from: 4, to: 7, state: 'open', pos: 400, task: 'Headline und Footer', notes: ['Headline: „Guter Kaffee, ohne Eile.“', 'Offen: Öffnungszeiten'] },
      { id: 'slogan', name: 'Slogan-Ideen', parent: 'texte', fork: 5, from: 6, to: 7, state: 'discarded', pos: 520 },
      { id: 'preise', name: 'Preise', parent: 'main', fork: 6, from: 7, to: 8, state: 'conflict', pos: 160, task: 'Preisliste erstellen', notes: ['14 Getränke, 6 Kuchen', 'Cappuccino 3,50 € statt 3,20 €?'] },
    ],
    messages: {
      main: [
        U('Wir bauen eine Landingpage für ein kleines Café in Haidhausen. 28 Plätze, eigene Röstung, kein WLAN am Wochenende. Wer ist die Zielgruppe, und welcher Ton passt dazu?'),
        C(`Ich würde die Seite auf eine Gruppe zuschneiden, nicht auf alle, die Kaffee trinken.

### Zielgruppe

Leute zwischen 25 und 40, die im Viertel wohnen und bewusst eine Pause machen. Sie kennen gute Röstungen, wollen aber keinen Vortrag darüber. Das fehlende WLAN am Wochenende stört sie nicht, es ist für sie ein Argument.

- **Warum nicht Touristen:** Haidhausen liegt abseits der üblichen Wege. Wer hier sucht, wohnt meist in der Nähe.
- **Warum nicht Homeoffice:** 28 Plätze sind schnell belegt, wenn jeder drei Stunden am Laptop sitzt.

### Ton

Warm, ruhig, ohne Kitsch. Kurze Sätze, keine Superlative, keine englischen Kaffeebegriffe ohne Erklärung. Die Seite soll klingen wie jemand hinter der Theke, der Zeit hat.

Wenn das für dich passt, halte ich beides als Entscheidung fest. Alle späteren Texte richten sich dann danach.`, [['new', 'Entscheidung · Zielgruppe'], ['new', 'Entscheidung · Ton']]),
        U('Passt beides. Adresse ist Weißenburger Str. 12, Mail info@cafe-ecke.de. Sammle bitte Bilder für die Stimmung, damit wir vom Gleichen reden.'),
        C(`Das Moodboard steht, neun Bilder in drei Gruppen:

1. **Licht:** Morgensonne durch große Fenster, lange Schatten auf Holz. Keine Studioaufnahmen.
2. **Material:** gebrannter Ton, geöltes Eichenholz, ungebleichtes Papier. Wenig Metall.
3. **Menschen:** Hände, Rücken, halbe Gesichter. Niemand lacht in die Kamera.

Auffällig ist, dass kein Bild eine Tasse von oben zeigt. Dieses Motiv hat fast jedes Café im Umkreis auf der Startseite, also lassen wir es bewusst weg.

Adresse und Mail liegen als Daten im Projekt-Stand. Die Farben würde ich nicht hier klären, sondern in einem eigenen Branch. Dann bleibt Main übersichtlich, und du kannst drei Richtungen nebeneinander vergleichen.`, [['new', 'Ergebnis · Moodboard'], ['new', 'Daten · Adresse und Mail']]),
        U('Gut, für die Farben mache ich einen Branch auf. Wie bauen wir die Seite auf? Lieber kurz, die meisten schauen vom Handy.'),
        C(`Vier Abschnitte reichen. Auf dem Handy sind das etwa fünf Bildschirmhöhen, also rund 20 Sekunden Scrollen.

| Abschnitt | Aufgabe | Inhalt |
| Hero | In zwei Sekunden klar machen, worum es geht | Headline, ein Bild, Öffnungszeiten heute |
| Karte | Die häufigste Frage beantworten | 14 Getränke, 6 Kuchen, Preise |
| Über uns | Vertrauen schaffen | Drei Sätze, ein Bild von der Röstung |
| Kontakt | Den Weg erklären | Adresse, Karte, Mail, Instagram |

**Zwei Dinge lasse ich weg:** eine Galerie, weil die Bilder schon in den Abschnitten sitzen, und einen Newsletter, weil niemand ihn pflegen wird.

Die Öffnungszeiten stehen bewusst ganz oben und nicht erst im Footer. Bei Cafés ist das die Frage, mit der die meisten auf die Seite kommen.`, [['new', 'Entscheidung · Seitenaufbau']]),
        U('Einverstanden. Nimm für den Cappuccino erst mal 3,20 € an, die Karte machen wir später richtig. Fass mir kurz zusammen, was jetzt feststeht.'),
        C(`Das steht nach vier Runden:

- **Zielgruppe:** 25 bis 40, aus dem Viertel, bewusste Pause
- **Ton:** warm, ruhig, ohne Kitsch
- **Aufbau:** Hero, Karte, Über uns, Kontakt
- **Daten:** Adresse, Mail, Cappuccino 3,20 € als Platzhalter

**Noch offen:** Farben (läuft im Branch), Texte, vollständige Preisliste, Öffnungszeiten.

Ich setze hier einen Checkpoint. Wenn wir später etwas verwerfen, können wir an diesen Punkt zurück, ohne die Grundlagen neu zu klären. Für die Texte würde ich als Nächstes abzweigen. Die Headline braucht wahrscheinlich mehrere Anläufe, und die müssen nicht alle in Main stehen.`, [['new', 'Daten · Cappuccino 3,20 €']]),
        U('Mach einen Wireframe für die mobile Ansicht. Öffnungszeiten erst mal Mo–Fr 8–18 Uhr.'),
        C(`Der Wireframe liegt im Projektordner, 390 px breit, alle vier Abschnitte.

Drei Entscheidungen darin solltest du kennen:

1. **Öffnungszeiten als Zeile, nicht als Tabelle.** Im Hero steht nur „Heute bis 18 Uhr geöffnet“. Die ganze Woche kommt erst im Kontakt.
2. **Preise rechtsbündig.** So lassen sie sich mit dem Auge überfliegen, ohne jede Zeile zu lesen.
3. **Kein Menü oben.** Bei vier Abschnitten ist Scrollen schneller als Tippen.

Was ich noch nicht lösen konnte: Am Wochenende ist zu, die Zielgruppe hat aber genau dann Zeit. Entweder öffnet ihr samstags, oder die Seite sagt klar, dass ihr am Wochenende röstet. Das solltest du mit dem Café klären.`, [['new', 'Ergebnis · Wireframe mobil'], ['new', 'Daten · Öffnungszeiten']]),
        M('farbschema', 'Farbschema', 3),
        U('Das Farbschema gefällt mir. Setz es in den Wireframe ein. Instagram ist @cafe.ecke, das gehört in den Kontakt.'),
        C(`Eingesetzt. Der Hintergrund ist Hafer, Text und Linien sind Espresso, Terrakotta kommt nur an zwei Stellen vor: beim Hinweis „Heute geöffnet“ und beim Link zur Karte.

Was mir beim Einsetzen aufgefallen ist:

- **Kontrast:** Espresso auf Hafer liegt bei 14 zu 1, das reicht auch für kleine Schrift. Terrakotta auf Hafer kommt nur auf 4,2 zu 1. Ich nehme es deshalb für Flächen und große Schrift, nie für Fließtext.
- **Bilder:** Zwei der neun Moodboard-Bilder wirken auf dem warmen Grund zu blau. Ich habe sie markiert.

Instagram steht im Kontakt, direkt unter der Mail. Damit fehlen noch die Texte und die Preisliste. Beide laufen in eigenen Branches, sobald sie gemergt sind, ist die Seite inhaltlich vollständig.`, [['new', 'Daten · Instagram']]),
      ],
      farbschema: [
        U('Drei Farbschemata, warm und hell. Sie sollen zum Moodboard passen.'),
        C(`Alle drei kommen aus Materialien im Moodboard, nicht aus einer Farbpalette von der Stange.

1. **Hafer und Espresso:** cremiger Grund, dunkelbrauner Text, Terrakotta als Akzent. Ruhig, gut lesbar, altert langsam.
2. **Salbei und Sand:** gedämpftes Grün auf Sandton. Wirkt frisch, erinnert aber schnell an Naturkosmetik.
3. **Terrakotta und Creme:** kräftiger Grund, helle Schrift. Fällt auf, wird auf langen Seiten aber anstrengend.

Für die Zielgruppe aus Main passt die erste Richtung am besten. Wer eine Pause sucht, will nicht angeschrien werden. Nummer drei würde ich nur nehmen, wenn die Seite auf Plakaten funktionieren muss.`),
        U('Ich schwanke zwischen 1 und 2. Und welche Schrift würdest du dazu nehmen?'),
        C(`Hier der direkte Vergleich:

| | Hafer und Espresso | Salbei und Sand |
| Kontrast Text | 14 zu 1 | 7,9 zu 1 |
| Passt zu Holz und Ton | ja | teilweise |
| Verwechslung im Viertel | gering | zwei Läden mit Grün |
| Fotos | fast alle passen | warme Bilder kippen |

Damit ist es für mich entschieden: **Hafer und Espresso.**

Zur Schrift: Überschriften in einer Serifenschrift, Fließtext serifenlos. Die Serife bringt die Wärme, die serifenlose bleibt auf dem Handy auch bei 15 px gut lesbar. Eine Handschrift würde ich vermeiden. Die sagt „gemütlich“, bevor der Text es beweisen kann.`, [['new', 'Entscheidung · Überschriften in Serif']]),
        U('Überzeugt. Nimm Hafer & Espresso und schreib mir die fünf Töne auf.'),
        C(`Das sind die fünf Töne, vom hellsten zum dunkelsten:

| Name | Wert | Einsatz |
| Hafer | #F6F0E4 | Hintergrund |
| Milchschaum | #FFFDF8 | Karten, Felder |
| Sand | #DCCBB0 | Linien, Trenner |
| Terrakotta | #B5573A | Akzent, sparsam |
| Espresso | #2E1F17 | Text, Symbole |

Für die Umsetzung reicht eine Regel: Pro Bildschirm höchstens ein Element in Terrakotta. Sobald zwei davon sichtbar sind, konkurrieren sie, und der Blick springt.

Das Farbschema kann so nach Main. Ein dunkles Schema habe ich nicht vorbereitet, für eine Seite mit vier Abschnitten lohnt sich der Aufwand nicht.`, [['new', 'Entscheidung · Farbschema'], ['new', 'Ergebnis · Farbpalette']]),
      ],
      texte: [
        U('Wir schreiben jetzt die Texte für die Seite. Fangen wir mit der Grundfrage an: Duzen oder Siezen?'),
        C(`Duzen, und zwar auf der ganzen Seite.

Dafür spricht die Zielgruppe aus Main: 25 bis 40, aus dem Viertel. An der Theke wird ohnehin geduzt. Ein „Sie“ auf der Website wäre ein Bruch, sobald jemand zur Tür hereinkommt.

Dagegen spricht nur ein Punkt. Ältere Stammgäste könnten das Du als aufdringlich empfinden. Das lässt sich lösen, indem wir die Ansprache selten einsetzen:

- **Gut:** „Frisch geröstet, jeden Dienstag.“
- **Zu viel:** „Komm vorbei und hol dir deinen Lieblingskaffee.“

Die besten Sätze kommen ganz ohne Anrede aus. Das Du brauchen wir nur dort, wo wir wirklich um etwas bitten, zum Beispiel bei der Reservierung für Gruppen.`, [['new', 'Entscheidung · Ansprache Du']]),
        U('Verstanden. Dann der Absatz für „Über uns“. Die Besitzerin röstet selbst, dienstags, in einer alten Garage im Hinterhof. Maximal drei Sätze.'),
        C(`Mein Vorschlag:

> Jeden Dienstag riecht der Hinterhof nach Kaffee. Dann rösten wir in der alten Garage die Bohnen für die Woche, immer nur so viel, wie wir brauchen. Wenn eine Sorte aus ist, ist sie aus.

**Warum so:** Der erste Satz zeigt etwas, statt zu behaupten. Das Wort „handgemacht“ kommt nicht vor, obwohl genau das gemeint ist. Der letzte Satz klingt fast unfreundlich, erklärt aber ehrlich, warum nicht immer alles da ist.

**Was ich weggelassen habe:** das Gründungsjahr, den Namen der Röstmaschine und das Wort „Leidenschaft“. Nichts davon hilft jemandem, der überlegt, ob er vorbeikommt.

Eine Frage bleibt. Wenn die Garage von außen zu sehen ist, würde ich das Foto von der Röstung dort machen und nicht im Laden.`, [['new', 'Ergebnis · Über-uns-Absatz']]),
        U('Den Absatz nehme ich genau so. Schreib mir jetzt drei Varianten für die Headline. Ton: warm, nicht kitschig. Und im Footer stimmt die Mail nicht mehr, richtig ist hallo@cafe-ecke.de.'),
        C(`Drei Varianten, alle kurz genug für die mobile Ansicht:

1. **„Guter Kaffee, ohne Eile.“** Sagt, was es gibt und wie es sich anfühlt. 24 Zeichen, passt in eine Zeile.
2. **„Dein Platz an der Ecke.“** Spielt mit dem Namen, verrät aber nicht, dass es um Kaffee geht.
3. **„Frisch geröstet. Gern gesehen.“** Nimmt die Röstung auf. Klingt rhythmisch, aber auch ein wenig nach Werbung.

Variante 1 passt am besten zur Zielgruppe aus Main. Sie spricht Leute an, die bewusst eine Pause machen, und sie hält auch dann, wenn jemand das Café nicht kennt.

Die neue Mail habe ich für den Footer übernommen. In Main steht noch info@cafe-ecke.de. Beim Merge erscheint das als Änderung, damit es nicht untergeht.`, [['changed', 'Daten · Kontakt']]),
        U('Nimm Variante 1. Und das Café öffnet jetzt auch samstags: Mo–Sa 7–18 Uhr.'),
        C(`Notiert. Die Headline steht, und die neuen Zeiten lösen das Problem aus dem Wireframe: Am Samstag hat die Zielgruppe Zeit, und jetzt ist auch offen.

**Achtung beim Mergen:** In Main stehen seit Runde 5 die Zeiten Mo–Fr 8–18 Uhr. Das wurde nach unserem Abzweig eingetragen, deshalb ist es keine einfache Änderung, sondern ein Konflikt. Beim Merge gilt der Wert aus diesem Branch, der alte bleibt im Projekt-Stand daneben lesbar.

Der Hero sieht damit so aus:

> **Guter Kaffee, ohne Eile.**
> Weißenburger Str. 12 · Heute bis 18 Uhr

Für den Merge liegen vier Einträge und der Konflikt bereit. Wenn du noch Texte für die Karte brauchst, würde ich die im Branch „Preise“ schreiben. Dort stehen die Namen der Getränke schon.`, [['new', 'Entscheidung · Headline'], ['conflict', 'Konflikt · Öffnungszeiten']]),
      ],
      slogan: [
        U('Noch zehn Slogan-Ideen, gern frecher. Vielleicht für Aufkleber oder Becher.'),
        C(`Hier sind zehn, sortiert von frech bis sehr frech:

1. „Wach werden ist Teamsport.“
2. „Hier wird nicht gehetzt.“
3. „Koffein mit Aussicht.“
4. „Erst Kaffee, dann Meinung.“
5. „Kein WLAN. Redet miteinander.“
6. „Montag kann warten.“
7. „Wir rösten. Du redest.“
8. „Der frühe Vogel kann uns mal einen Cappuccino bestellen.“
9. „Laptop zu, Mund auf.“
10. „Dein Chef denkt, du arbeitest.“

Nummer 5 finde ich am stärksten, weil sie etwas Echtes aufgreift: Am Wochenende gibt es kein WLAN. Die Nummern 8 bis 10 funktionieren auf einem Becher, auf der Website würden sie den ruhigen Ton zerstören, den wir in Main festgelegt haben.`),
        U('Zu frech für die Zielgruppe. Verwerfen.'),
        C(`Verstanden. Dieser Branch wird nicht gemergt, in Main und im Projekt-Stand ändert sich nichts.

Falls du später doch etwas für Becher brauchst, findest du die Liste hier. Nummer 5 würde ich mir dafür merken.`),
      ],
      preise: [
        U('Mach eine Preisliste für 14 Getränke und 6 Kuchen. Orientier dich an den Preisen in Haidhausen.'),
        C(`Der Entwurf steht. Hier die wichtigsten Positionen:

| Getränk | Preis | Schnitt im Viertel |
| Espresso | 2,20 € | 2,30 € |
| Cappuccino | 3,50 € | 3,60 € |
| Flat White | 3,90 € | 4,00 € |
| Filterkaffee | 3,00 € | 3,10 € |
| Tee, Kanne | 4,20 € | 4,40 € |

Die Kuchen liegen zwischen 3,80 € und 4,90 €. Käsekuchen ist der teuerste, weil er am längsten braucht.

**So habe ich gerechnet:** knapp unter dem Schnitt der fünf nächsten Cafés, aber nie mehr als 20 Cent darunter. Wer deutlich billiger ist, wirkt bei eigener Röstung unglaubwürdig.

**Was ich nicht weiß:** eure Kosten. Wenn die Bohnen mehr als 24 € pro Kilo kosten, sollte der Espresso auf 2,40 € steigen. Das kann ich ohne Zahlen aus dem Café nicht prüfen.`, [['new', 'Daten · Preisliste']]),
        U('Sieht gut aus. Moment, in Main steht doch 3,20 € für den Cappuccino, oder?'),
        C(`Ja. In Main steht seit Runde 4 ein Cappuccino für 3,20 €. Damals war das ausdrücklich ein Platzhalter, bis wir die Karte richtig machen.

Ich habe hier 3,50 € angesetzt. Beide Werte haben einen Grund:

- **3,20 €** steht schon im Wireframe, und das Café hat nicht widersprochen.
- **3,50 €** passt zum Rest der Liste. Mit 3,20 € wäre der Cappuccino nur 20 Cent teurer als ein Filterkaffee, obwohl Milch und Arbeit dazukommen.

Mein Rat ist 3,50 €. Beim Merge gilt dieser Preis, aber ich überschreibe den alten nicht still: Er bleibt im Projekt-Stand daneben stehen. Falls du unsicher bist, klär es vorher mit der Besitzerin.`, [['conflict', 'Konflikt · Cappuccino']]),
      ],
    },
    stateEntries: mkState([
      ['Entscheidung', 'Zielgruppe: 25–40, aus dem Viertel', 'Main · Runde 1'],
      ['Entscheidung', 'Ton: warm, ruhig, ohne Kitsch', 'Main · Runde 1'],
      ['Entscheidung', 'Seitenaufbau: Hero, Karte, Über uns, Kontakt', 'Main · Runde 3'],
      ['Entscheidung', 'Überschriften in Serif', 'Farbschema · Runde 4'],
      ['Entscheidung', 'Farbschema: Hafer & Espresso', 'Farbschema · Runde 5'],
      ['Ergebnis', 'Moodboard mit 9 Bildern', 'Main · Runde 2'],
      ['Ergebnis', 'Wireframe mobil', 'Main · Runde 5'],
      ['Ergebnis', 'Farbpalette mit 5 Tönen', 'Farbschema · Runde 5'],
      ['Daten', 'Adresse: Weißenburger Str. 12', 'Main · Runde 2'],
      ['Daten', 'Kontakt: info@cafe-ecke.de', 'Main · Runde 2'],
      ['Daten', 'Cappuccino: 3,20 €', 'Main · Runde 4'],
      ['Daten', 'Öffnungszeiten: Mo–Fr 8–18 Uhr', 'Main · Runde 5'],
      ['Daten', 'Instagram: @cafe.ecke', 'Main · Runde 7'],
    ]),
    proposals: {
      texte: {
        items: [
          { type: 'new', kind: 'Entscheidung', text: 'Ansprache auf der ganzen Seite: Du', src: 'Texte · Runde 4' },
          { type: 'new', kind: 'Ergebnis', text: 'Über-uns-Absatz, 3 Sätze', src: 'Texte · Runde 5' },
          { type: 'changed', kind: 'Daten', text: 'Kontakt: <del>info@cafe-ecke.de</del> → hallo@cafe-ecke.de', src: 'Texte · Runde 6' },
          { type: 'new', kind: 'Entscheidung', text: 'Headline: „Guter Kaffee, ohne Eile.“', src: 'Texte · Runde 7' },
        ],
        conflict: { topic: 'Öffnungszeiten', main: 'Mo–Fr 8–18 Uhr', mainSrc: 'Runde 5, nach dem Abzweig', branch: 'Mo–Sa 7–18 Uhr', branchSrc: 'Runde 7' },
      },
      preise: {
        items: [{ type: 'new', kind: 'Daten', text: 'Preisliste: 14 Getränke, 6 Kuchen', src: 'Preise · Runde 7' }],
        conflict: { topic: 'Cappuccino', main: '3,20 €', mainSrc: 'Runde 4', branch: '3,50 €', branchSrc: 'Runde 7' },
      },
    },
  },

  // ---------------------------------------------------------------- Bachelorarbeit
  'Bachelorarbeit': {
    side: [{ id: 'n1', type: 'note', name: 'betreuung.md', text: 'Fürs nächste Treffen:\nGliederung zeigen\nFragen zu Kapitel 3\nTermin mit Station 3' }],
    open: 'interviews',
    branches: [
      { id: 'main', name: 'Main', parent: null, from: 1, to: 8, state: 'main', checkpoint: 3, checkpointNote: 'Thema, Gliederung und Forschungsfrage stehen', pos: 280, task: 'Gliederung festlegen', notes: ['Thema: Pflegebett für zuhause', 'Literatur ist gemergt'] },
      { id: 'literatur', name: 'Literatur', parent: 'main', fork: 1, from: 2, to: 4, state: 'merged', mergeRow: 5, pos: 200 },
      { id: 'interviews', name: 'Interviews', parent: 'main', fork: 4, from: 5, to: 8, state: 'open', pos: 400, task: 'Interviewleitfaden', notes: ['12 Fragen an Pflegekräfte', 'Offen: Termin mit Station 3'] },
      { id: 'titel', name: 'Titel-Ideen', parent: 'interviews', fork: 6, from: 7, to: 8, state: 'discarded', pos: 520 },
      { id: 'kapitel3', name: 'Kapitel 3', parent: 'main', fork: 7, from: 8, to: 9, state: 'conflict', pos: 160, task: 'Anforderungen', notes: ['Liegehöhe 40–80 cm', 'Seitengitter: Norm oder Studie?'] },
    ],
    messages: {
      main: [
        U('Meine Bachelorarbeit: ein Pflegebett für die Pflege zuhause. Abgabe ist am 15.03.2027. Hilf mir, das Thema sauber einzugrenzen.'),
        C(`Das Thema ist gut, aber noch zu breit. „Pflegebett für zuhause“ kann Medizintechnik, Möbelbau oder Architektur sein. Für eine Designarbeit würde ich es so fassen:

> Wie muss ein Pflegebett gestaltet sein, damit Angehörige zuhause ohne Rückenschäden pflegen können und der Raum trotzdem ein Schlafzimmer bleibt?

Darin stecken zwei Konflikte, die sich gestalterisch lohnen:

- **Ergonomie gegen Wohnlichkeit.** Klinikbetten funktionieren, sehen aber nach Krankenhaus aus.
- **Pflegende gegen Gepflegte.** Was dem Rücken hilft, ist zum Liegen nicht immer bequem.

**Was ich ausschließen würde:** Intensivpflege, Kinderbetten und die gesamte Elektronik. Das sind eigene Arbeiten.

Bis zur Abgabe sind es gut drei Monate. Die Literatur solltest du sofort beginnen, am besten in einem eigenen Branch.`, [['new', 'Entscheidung · Thema'], ['new', 'Daten · Abgabe']]),
        U('Die Eingrenzung übernehme ich. Wie gliedere ich das am besten?'),
        C(`Sechs Kapitel, jeweils mit einer klaren Aufgabe:

| Kapitel | Frage | Seiten |
| 1 Einleitung | Warum ist das ein Problem? | 4 |
| 2 Nutzergruppen | Wer pflegt, wer liegt? | 8 |
| 3 Anforderungen | Was muss das Bett können? | 10 |
| 4 Konzept | Welche Richtungen gibt es? | 12 |
| 5 Entwurf | Wie sieht die Lösung aus? | 18 |
| 6 Fazit | Was bleibt offen? | 4 |

Das sind 56 Seiten, üblich sind 50 bis 70.

Der häufigste Fehler bei Entwurfsarbeiten liegt zwischen Kapitel 3 und 4: Die Anforderungen werden gesammelt und danach nie wieder erwähnt. Ich würde jede Anforderung nummerieren und in Kapitel 5 auf genau diese Nummern zurückkommen. Das macht die Arbeit prüfbar und spart dir am Ende viel Argumentation.`, [['new', 'Entscheidung · Gliederung']]),
        U('Sehr gut, vor allem das mit den Nummern. Formulier mir noch die Forschungsfrage in einem Satz.'),
        C(`Mein Vorschlag:

> Welche gestalterischen Merkmale eines Pflegebetts verringern die körperliche Belastung pflegender Angehöriger, ohne den Wohnraum zu einem Klinikraum zu machen?

Die Frage hat drei Eigenschaften, auf die Prüfende achten:

1. **Sie ist beantwortbar.** „Merkmale“ lassen sich auflisten und testen.
2. **Sie ist begrenzt.** Es geht um Angehörige, nicht um Pflegedienste.
3. **Sie hat eine Spannung.** Das „ohne“ zwingt dich zu Abwägungen, und Abwägungen sind der interessante Teil.

Ein Risiko sehe ich beim Wort „verringern“. Um das zu belegen, musst du messen oder zumindest vergleichen. Wenn du keinen Prototyp testen kannst, schreib besser „zielen darauf, … zu verringern“.

Damit stehen Thema, Gliederung und Frage. Ich setze einen Checkpoint.`, [['new', 'Entscheidung · Forschungsfrage']]),
        U('Welche Methode? Ich kenne über eine Bekannte ein Pflegeheim, Station 3 wäre offen für Gespräche.'),
        C(`Interviews und Beobachtung zusammen. Eines allein reicht nicht:

- **Interviews** zeigen, was Pflegende für das Problem halten. Sie erzählen dir von Rückenschmerzen.
- **Beobachtung** zeigt, was sie nicht mehr bemerken. Etwa dass sie das Bett gar nicht hochfahren, weil es zu lange dauert.

Realistisch sind fünf bis sieben Interviews und zwei Schichten Beobachtung. Ab dem fünften Gespräch wiederholt sich meist das meiste.

**Ein Haken:** Station 3 ist ein Heim, deine Arbeit handelt von Pflege zuhause. Das musst du in der Methodik offen sagen. Besser wäre es, zusätzlich zwei Angehörige zu finden, die zuhause pflegen.

Für den Leitfaden würde ich abzweigen. Er braucht mehrere Überarbeitungen, und in Main zählt am Ende nur das Ergebnis.`, [['new', 'Entscheidung · Methode']]),
        M('literatur', 'Literatur', 1),
        U('Die Quellen sind drin. Mach mir einen Zeitplan bis zur Abgabe, mit Puffer.'),
        C(`Rückwärts vom 15.03.2027 gerechnet:

| Zeitraum | Arbeit | Ergebnis |
| Bis 10.01. | Interviews, Beobachtung | Notizen, Zitate |
| 11.01.–24.01. | Auswertung, Kapitel 2 und 3 | Nummerierte Anforderungen |
| 25.01.–14.02. | Konzept, Modelle 1:10 | Drei Richtungen, eine Wahl |
| 15.02.–28.02. | Entwurf, Kapitel 4 und 5 | Zeichnungen, Renderings |
| 01.03.–08.03. | Einleitung, Fazit, Korrektur | Vollständige Fassung |
| 09.03.–15.03. | **Puffer** | Druck und Bindung |

Die kritische Stelle ist die erste Zeile. Über die Feiertage haben viele Stationen dünne Besetzung. Wenn der Termin mit Station 3 erst im Januar klappt, verschiebt sich alles um zwei Wochen, und der Puffer ist weg.

Die Einleitung kommt bewusst zum Schluss. Erst dann weißt du, was du wirklich eingeleitet hast.`, [['new', 'Ergebnis · Zeitplan']]),
        U('Plan passt. Für das Seitengitter: Was sagt die Norm?'),
        C(`In deinen Quellen steht als Mindesthöhe **22 cm über der Matratze**, gemessen ohne Auflage. Dazu kommen Grenzen für die Abstände, damit sich niemand einklemmt.

Für deinen Entwurf hat das zwei Folgen:

- **Dicke Matratzen fressen Höhe.** Mit einer Auflage von 8 cm gegen Druckstellen muss das Gitter entsprechend höher werden.
- **Das Gitter prägt das Aussehen.** 22 cm hohe Stäbe sind das, woran man ein Pflegebett sofort erkennt. Genau hier kannst du gestalten.

Ich habe den Wert als Daten eingetragen. Bitte prüf ihn noch einmal im Original der Norm, bevor er in die Arbeit kommt. Ich gebe hier deine Zusammenfassung aus dem Branch „Literatur“ wieder, nicht den Normtext selbst.`, [['new', 'Daten · Seitengitter']]),
        U('Mache ich. Mein Betreuer fragt, ob die Gliederung schon endgültig ist. Was antworte ich?'),
        C(`Ich würde sagen: Die Kapitel stehen, die Gewichtung noch nicht.

**Fest:** die sechs Kapitel, ihre Reihenfolge und die nummerierten Anforderungen.

**Noch offen:** ob Kapitel 3 geteilt wird. Im Moment stehen dort Maße, Normen und Wünsche aus den Interviews nebeneinander. Wenn die Gespräche viel Material bringen, wäre eine Teilung in „gemessen“ und „berichtet“ sauberer.

Ein Satz für die Mail an ihn:

> Die Gliederung mit sechs Kapiteln steht. Nach den Interviews im Januar entscheide ich, ob Kapitel 3 in messbare und berichtete Anforderungen geteilt wird.

Damit zeigst du, dass die Entscheidung begründet ist und einen Termin hat. Das kommt besser an als ein einfaches Ja.`),
      ],
      literatur: [
        U('Sammle die wichtigsten Quellen zu Pflegebetten. Normen, Studien, gern auch Designgeschichte.'),
        C(`Ich habe in drei Gruppen gesucht und 23 Treffer auf acht eingedampft:

- **Normen (3):** Anforderungen an Pflegebetten, Maße von Seitengittern, Prüfung der Kippsicherheit.
- **Studien (2):** Rückenbelastung beim Umlagern, Nutzung der Höhenverstellung im Alltag.
- **Gestaltung (3):** Geschichte des Krankenhausbetts, Wohnen im Alter, ein Katalog zu Möbeln für die Pflege.

Aussortiert habe ich vor allem Herstellerbroschüren. Sie enthalten brauchbare Maße, aber keine unabhängigen Aussagen.

Auffällig ist eine Lücke. Zur Frage, wie Pflegebetten im Wohnraum _wirken_, gibt es fast nichts. Für deine Arbeit ist das eine gute Nachricht.`, [['new', 'Ergebnis · 8 Quellen']]),
        U('Was steht in den beiden Studien? Kurz, ich lese sie danach selbst.'),
        C(`**Studie 1, Umlagern:** Die Belastung der Lendenwirbelsäule hängt stark von der Betthöhe ab. Liegt die Matratze unter der Mitte des Oberschenkels, steigt sie deutlich. Die günstigste Höhe liegt ungefähr auf Höhe der Hüfte.

**Studie 2, Höhenverstellung:** Pflegekräfte nutzten die Verstellung seltener als erwartet. Als häufigster Grund wurde Zeitdruck genannt, nicht Unwissen.

Zusammen ergibt das den vielleicht wichtigsten Gedanken für dein Konzept:

> Eine Höhenverstellung hilft nur, wenn sie schneller ist als das Bücken.

Damit wird Geschwindigkeit zu einer gestalterischen Anforderung. In den Normen taucht sie nicht auf.`),
        U('Das ist stark, das wird ein Leitgedanke. Bring die Quellen in eine Form, die ich zitieren kann, dann mergen wir.'),
        C(`Die Liste liegt als Literaturverzeichnis im Projektordner, einheitlich formatiert und alphabetisch. Pro Quelle steht ein Satz dabei, wofür du sie brauchst.

**Vor dem Zitieren noch prüfen:**

1. Bei zwei Normen kenne ich nur die Ausgabe aus dem Katalog. Schau nach, ob es eine neuere gibt.
2. Der Katalog zu Pflegemöbeln hat keine Seitenzahlen. Zitier dort nach Abbildungen.
3. Die Seitenangaben in Studie 2 habe ich aus der Vorabversion. In der gedruckten Fassung können sie abweichen.

In den Projekt-Stand geht ein Eintrag: acht Quellen, davon drei Normen. Die Einzelheiten bleiben hier im Branch und sind jederzeit nachlesbar.`, [['new', 'Ergebnis · Literaturverzeichnis']]),
      ],
      interviews: [
        U('Ich will fünf bis sieben Pflegekräfte interviewen. Bevor wir Fragen schreiben: Was will ich eigentlich herausfinden?'),
        C(`Gute Reihenfolge, die meisten Leitfäden scheitern genau daran. Aus der Forschungsfrage ergeben sich drei Dinge, die du nur von Pflegenden erfährst:

1. **Wann es wehtut.** Nicht ob, sondern bei welchem Handgriff.
2. **Was sie umgehen.** Jede Abkürzung im Alltag ist ein Hinweis auf schlechte Gestaltung.
3. **Was ihnen peinlich ist.** Zum Beispiel, dass das Gitter nachts offen bleibt, weil es klemmt.

Was du _nicht_ fragen solltest: ob ihnen ein neues Bett gefallen würde. Darauf sagen fast alle Ja, und du lernst nichts.

Wenn du mit diesen drei Punkten einverstanden bist, baue ich daraus drei Blöcke mit je vier Fragen.`),
        U('Einverstanden. Schreib den Leitfaden, etwa 30 Minuten pro Gespräch.'),
        C(`Zwölf Fragen in drei Blöcken. Die ersten beiden sind bewusst leicht, damit das Gespräch in Gang kommt.

### Alltag (8 Min.)

1. Erzählen Sie von Ihrer letzten Schicht. Wo standen Sie am Bett?
2. Wie oft verstellen Sie das Bett pro Schicht?
3. Wann verstellen Sie es nicht, obwohl Sie sollten?
4. Was machen Sie zuerst, wenn Sie ins Zimmer kommen?

### Belastung (12 Min.)

5. Wo tut es nach der Schicht weh?
6. Bei welchem Handgriff merken Sie es sofort?
7. Zeigen Sie mir, wie Sie jemanden umlagern.
8. Was hat sich in den letzten Jahren verbessert?

### Wünsche (10 Min.)

9. Was würden Sie sofort ändern?
10. Was darf sich auf keinen Fall ändern?
11. Wie sollte ein Bett in einer Wohnung aussehen?
12. Was habe ich vergessen zu fragen?

**Frage 7 ist die wichtigste.** Lass dir den Handgriff zeigen und mach, wenn erlaubt, Fotos von der Haltung.`, [['new', 'Ergebnis · Leitfaden']]),
        U('Frage 3 klingt wie ein Vorwurf. Und brauche ich eine Einwilligung?'),
        C(`Du hast recht, „obwohl Sie sollten“ stellt die Person in die Ecke. Besser:

> In welchen Momenten lohnt es sich nicht, das Bett zu verstellen?

So klingt die Abkürzung vernünftig, und genau das ist sie für die Pflegenden auch.

**Ja, du brauchst eine Einwilligung.** Schriftlich, vor dem Gespräch. Hinein gehören:

- Zweck der Arbeit und Name der Hochschule
- Ob aufgenommen wird und wann die Aufnahme gelöscht wird
- Dass die Teilnahme freiwillig ist und jederzeit endet
- Dass keine Namen veröffentlicht werden

Wenn du auf der Station beobachtest, reicht das nicht. Dann sind auch Bewohner im Raum, und die Heimleitung muss zustimmen. Frag das früh an, es dauert meist länger als das Gespräch selbst. Im Zweifel hat deine Hochschule eine Vorlage, die geht vor.`, [['new', 'Ergebnis · Einwilligung']]),
        U('Die neue Frage 3 ist viel besser. Station 3 hat sich übrigens noch nicht auf einen Termin festgelegt.'),
        C(`Dann halte ich das als offenen Punkt fest. Er geht beim Merge mit in den Projekt-Stand, damit er im Zeitplan auftaucht.

So würde ich mit der Lücke umgehen:

1. **Diese Woche** eine zweite Station oder einen ambulanten Dienst anfragen. Ambulant passt ohnehin besser zu „Pflege zuhause“.
2. **Zwei Angehörige** über eine Beratungsstelle suchen. Sie sind deine eigentliche Zielgruppe.
3. **Ein Probeinterview** mit deiner Bekannten führen. Danach weißt du, ob 30 Minuten reichen.

Wenn bis zum 6. Januar kein Termin steht, würde ich Station 3 streichen und mit den Alternativen arbeiten.

Für den Merge liegen Leitfaden, Einwilligung und der offene Termin bereit.`, [['new', 'Daten · Termin offen']]),
      ],
      titel: [
        U('Zehn Titel für die Arbeit, bitte.'),
        C(`Zehn Vorschläge, von sachlich bis bildhaft:

1. „Pflegebetten für den Wohnraum“
2. „Pflegen ohne Bücken“
3. „Das Bett als Werkzeug“
4. „Aufrecht pflegen“
5. „Zwischen Klinik und Schlafzimmer“
6. „Auf Augenhöhe“
7. „Ein Bett für zwei Rollen“
8. „Schneller als das Bücken“
9. „Zuhause bleiben“
10. „Höhe gewinnen“

Nummer 5 trifft die Spannung aus deiner Forschungsfrage am genauesten. Nummer 8 greift den Leitgedanken aus der Literatur auf, ist ohne Erklärung aber schwer zu verstehen. Üblich ist ein kurzer Titel mit sachlichem Untertitel, dann darf der Titel ruhig ein Bild sein.`),
        U('Noch zu früh, ich weiß ja noch gar nicht, was herauskommt. Verwerfen.'),
        C(`Sehe ich auch so. Ein Titel vor dem Entwurf legt dich unnötig fest.

Der Branch bleibt lesbar, falls du im März darauf zurückkommen willst. In den Projekt-Stand geht nichts.`),
      ],
      kapitel3: [
        U('Wir schreiben Kapitel 3, Anforderungen. Welche Liegehöhe braucht das Bett?'),
        C(`**40 bis 80 cm**, gemessen bis zur Oberkante der Matratze. Die beiden Enden haben verschiedene Gründe:

- **40 cm unten:** Eine sitzende Person stellt die Füße flach auf den Boden und kann allein aufstehen. Tiefer wäre bei Sturzgefahr besser, dann wird das Aufstehen aber schwer.
- **80 cm oben:** Das liegt bei den meisten Menschen etwa auf Hüfthöhe. Laut Studie 1 ist die Belastung des Rückens dort am geringsten.

Für die Liste in Kapitel 3 würde ich daraus zwei Anforderungen machen:

| Nr. | Anforderung | Quelle |
| A1 | Liegehöhe stufenlos von 40 bis 80 cm | Studie 1 |
| A2 | Volle Höhe in unter 10 Sek. | Studie 2, abgeleitet |

A2 ist deine eigene Ableitung. Kennzeichne sie so, sonst fragt dich jemand nach der Seitenzahl.`, [['new', 'Daten · Liegehöhe']]),
        U('A2 gefällt mir. Für das Seitengitter nehme ich 26 cm wie in der Studie. In Main steht aber die Norm, oder?'),
        C(`Ja, dort stehen 22 cm aus der Norm. Die beiden Werte widersprechen sich nicht unbedingt, sie beantworten verschiedene Fragen:

- **22 cm (Norm)** ist das Minimum, das erfüllt sein muss.
- **26 cm (Studie)** ist die Höhe, bei der in der Untersuchung auch mit Auflage niemand über das Gitter gerollt ist.

Für die Arbeit wäre „mindestens 22 cm, empfohlen 26 cm“ am saubersten. Gestalterisch tut jeder Zentimeter weh, weil das Gitter das Bett sofort nach Klinik aussehen lässt.

Beim Merge kommen die 26 cm in den Projekt-Stand, die 22 cm aus der Norm bleiben direkt daneben stehen. So hast du beide Werte zur Hand, wenn du das Kapitel ausschreibst.`, [['conflict', 'Konflikt · Seitengitter']]),
      ],
    },
    stateEntries: mkState([
      ['Entscheidung', 'Thema: Pflegebett für zuhause', 'Main · Runde 1'],
      ['Entscheidung', 'Gliederung: 6 Kapitel, nummerierte Anforderungen', 'Main · Runde 2'],
      ['Entscheidung', 'Forschungsfrage: Belastung verringern, Wohnraum erhalten', 'Main · Runde 3'],
      ['Entscheidung', 'Methode: Interviews und Beobachtung', 'Main · Runde 4'],
      ['Ergebnis', '8 Quellen, davon 3 Normen', 'Literatur · Runde 4'],
      ['Ergebnis', 'Zeitplan bis März 2027', 'Main · Runde 6'],
      ['Daten', 'Abgabe: 15.03.2027', 'Main · Runde 1'],
      ['Daten', 'Seitengitter: 22 cm (Norm)', 'Main · Runde 7'],
    ]),
    proposals: {
      interviews: { items: [
        { type: 'new', kind: 'Ergebnis', text: 'Interviewleitfaden mit 12 Fragen', src: 'Interviews · Runde 6' },
        { type: 'new', kind: 'Ergebnis', text: 'Einwilligung: vier Pflichtpunkte', src: 'Interviews · Runde 7' },
        { type: 'new', kind: 'Daten', text: 'Termin Station 3: offen', src: 'Interviews · Runde 8' }] },
      kapitel3: { items: [{ type: 'new', kind: 'Daten', text: 'Liegehöhe: 40–80 cm, in unter 10 Sek.', src: 'Kapitel 3 · Runde 8' }],
        conflict: { topic: 'Seitengitter', main: '22 cm (Norm)', mainSrc: 'Runde 7', branch: '26 cm (Studie)', branchSrc: 'Runde 9' } },
    },
  },

  // ---------------------------------------------------------------- Portfolio 2027
  'Portfolio 2027': {
    side: [{ id: 'n1', type: 'note', name: 'ideen.md', text: 'Scan-App als erstes Projekt\nWeniger Text pro Seite\nScreenshots v2 machen' }],
    open: 'casestudy',
    branches: [
      { id: 'main', name: 'Main', parent: null, from: 1, to: 7, state: 'main', checkpoint: 3, checkpointNote: 'Ziel, Auswahl und Ton stehen', pos: 280, task: 'Projektauswahl', notes: ['5 Projekte, Scan-App zuerst', 'Layout ist gemergt'] },
      { id: 'layout', name: 'Layout', parent: 'main', fork: 2, from: 3, to: 5, state: 'merged', mergeRow: 6, pos: 200 },
      { id: 'casestudy', name: 'Case Study', parent: 'main', fork: 4, from: 5, to: 8, state: 'open', pos: 400, task: 'Case Study gliedern', notes: ['Problem, Prozess, Ergebnis', 'Offen: Screenshots v2'] },
      { id: 'video', name: 'Intro-Video', parent: 'casestudy', fork: 6, from: 7, to: 8, state: 'discarded', pos: 520 },
      { id: 'bio', name: 'Über mich', parent: 'main', fork: 6, from: 7, to: 8, state: 'conflict', pos: 160, task: 'Bio-Text', notes: ['3 Sätze, Ich-Form', 'Standort: München oder remote?'] },
    ],
    messages: {
      main: [
        U('Ich baue mein Portfolio neu, live bis Februar 2027. Bevor wir über Projekte reden: Was muss die Seite leisten?'),
        C(`Eine Sache: Jemand mit wenig Zeit soll verstehen, wie du denkst, und dir danach schreiben.

Die meisten Portfolios werden beim ersten Besuch nur überflogen. Daraus folgt:

1. **Die Startseite entscheidet.** Ein starkes Projekt oben ist mehr wert als zehn in einem Raster.
2. **Jede Case Study braucht eine Kurzfassung.** Problem, Rolle, Ergebnis auf einem Bildschirm, darunter die Details.
3. **Kontakt ohne Formular.** Eine sichtbare Mailadresse genügt.

**Was du nicht brauchst:** einen Blog, Fähigkeiten als Balkendiagramm und ein Logo für dich selbst.

Den Termin im Februar habe ich eingetragen. Schick mir als Nächstes eine Liste deiner Projekte, ruhig ungeordnet.`, [['new', 'Daten · Live bis Februar 2027']]),
        U('Ich habe neun Projekte: Scan-App, ein Stuhl, zwei Hochschulprojekte, ein Rebranding, ein Werkzeug für Notizen, eine Lampe und zwei kleine Websites. Welche kommen rein?'),
        C(`Fünf, in dieser Reihenfolge:

| Nr. | Projekt | Was es zeigt |
| 1 | Scan-App | Den ganzen Weg von der Recherche bis zur fertigen App |
| 2 | Werkzeug für Notizen | Eigene Idee, eigenes Problem |
| 3 | Stuhl | Material, Modellbau, Geduld |
| 4 | Rebranding | Arbeit mit echten Auftraggebern |
| 5 | Lampe | Ein kurzes, rein visuelles Stück zum Schluss |

**Draußen bleiben** die zwei kleinen Websites und beide Hochschulprojekte. Sie sind nicht schlecht, sagen aber nichts, was die anderen fünf nicht besser sagen.

Die Scan-App steht vorn, weil sie als einziges Projekt fertig und benutzbar ist. Das unterscheidet dich stärker als jedes Rendering.

Wenn dir bei einem der gestrichenen das Herz blutet, sag mir warum. Vielleicht steckt darin etwas, das ich übersehen habe.`, [['new', 'Entscheidung · Auswahl']]),
        U('Die Hochschulprojekte tun kurz weh, aber du hast recht. In welcher Form schreiben wir? Ich oder wir?'),
        C(`**Ich-Form, ohne Superlative.**

„Wir“ klingt bescheiden, lässt aber offen, was du gemacht hast. Genau das ist die erste Frage in jedem Gespräch. Bei Teamarbeit schreibst du einmal klar hin, wer beteiligt war, und danach wieder „ich“.

Zwei Beispiele für den Ton:

- **Vorher:** „Eine innovative App, die die Wohnungssuche revolutioniert.“
- **Nachher:** „Ich habe eine App gebaut, die Wohnungen beim Besichtigen vermisst.“

Der zweite Satz ist kürzer, überprüfbar und macht neugieriger. Wenn ein Adjektiv sich nicht belegen lässt, fliegt es raus.

Damit stehen Ziel, Auswahl und Ton. Ich setze hier einen Checkpoint.`, [['new', 'Entscheidung · Ich-Form']]),
        U('Gefällt mir. Standort ist München. Womit fangen wir an?'),
        C(`Mit der Scan-App, und zwar mit der Case Study und nicht mit dem Layout.

Die Reihenfolge ist wichtig. Wer zuerst das Layout baut, schreibt später Text, um Lücken zu füllen. Wer zuerst schreibt, merkt schnell, welche Bilder wirklich fehlen.

**Mein Plan für die nächsten Wochen:**

1. Case Study zur Scan-App gliedern, in einem eigenen Branch.
2. Daraus die Struktur für alle anderen Projekte ableiten.
3. Parallel die Startseite als Wireframe.
4. Über-mich-Text zum Schluss, wenn klar ist, was die Projekte schon erzählen.

München steht im Projekt-Stand. Wenn du auch für Arbeit aus der Ferne offen bist, sollte das später an derselben Stelle stehen, sonst liest es sich wie ein Widerspruch.`, [['new', 'Daten · Standort']]),
        U('Mach schon mal den Wireframe für die Startseite.'),
        C(`Der Wireframe liegt im Projektordner, für 1440 und 390 px.

**Aufbau von oben nach unten:**

- Name und ein Satz, sonst nichts
- Scan-App über die volle Breite, mit einer kurzen Aufnahme statt eines Standbilds
- Vier Projekte, jeweils ein großes Bild und eine Zeile
- Mailadresse in großer Schrift

Bewusst nicht drin ist eine Navigation. Bei fünf Projekten auf einer Seite gibt es nichts zu navigieren. „Über mich“ ist ein Link neben dem Namen.

**Unsicher bin ich bei der Aufnahme.** Auf dem Handy kostet sie Datenvolumen und Ladezeit. Ich würde dort ein Bild zeigen und die Aufnahme erst beim Antippen laden.`, [['new', 'Ergebnis · Wireframe Startseite']]),
        M('layout', 'Layout', 2),
        U('Das Raster passt gut zum Wireframe. Was fehlt noch bis zum Start?'),
        C(`Vier Dinge, nach Aufwand sortiert:

| Was | Stand | Aufwand |
| Case Study Scan-App | läuft im Branch | 2 Wochen |
| Vier kürzere Projekttexte | offen | 1 Woche |
| Über-mich-Text | läuft im Branch | 1 Tag |
| Bilder vereinheitlichen | offen | 3 Tage |

Bis Februar ist das machbar, wenn die Case Study vor Weihnachten eine erste Fassung hat.

**Das größte Risiko sind die Bilder.** Stuhl und Lampe sind vor unterschiedlichen Hintergründen fotografiert. Nebeneinander sieht das nach zwei verschiedenen Leuten aus. Entweder fotografierst du beide neu, oder wir setzen alle Bilder auf denselben neutralen Ton. Neu fotografieren ist mehr Arbeit, sieht aber deutlich besser aus.`),
      ],
      layout: [
        U('Ich brauche ein ruhiges Raster für die Projektseiten.'),
        C(`Mein Vorschlag sind **zwölf Spalten**, von denen der Text nur sechs benutzt.

- **Bilder:** volle Breite oder zehn Spalten. Nie kleiner, sonst wirken sie wie Belege und nicht wie Arbeit.
- **Text:** die mittleren sechs Spalten, etwa 65 Zeichen pro Zeile.
- **Bildunterschriften:** zwei Spalten links neben dem Bild, klein und grau.

Der Abstand zwischen zwei Abschnitten ist immer gleich, 160 px am Desktop und 80 px mobil. Ein einziger Abstand klingt streng, macht die Seite aber sofort ruhiger.

Auf dem Handy bleibt eine Spalte. Die Bildunterschriften rutschen dann unter das Bild.`, [['new', 'Entscheidung · Raster']]),
        U('Welche Schriften?'),
        C(`Ein Paar reicht: eine Serifenschrift für Überschriften und Zitate, eine serifenlose für alles andere.

**Warum zwei:** Deine Projekte reichen vom Möbel bis zur App. Die Serife verbindet das Handwerkliche, die serifenlose das Digitale. Mit nur einer Schrift kippt die Seite in eine der beiden Richtungen.

**Größen, mehr brauchst du nicht:**

1. 56 px für den Projekttitel
2. 24 px für Einleitungen
3. 17 px für Fließtext
4. 13 px für Bildunterschriften

Prüf vor dem Start die Lizenzen für die Nutzung im Web. Freie Schriften sind kein Nachteil, die guten erkennt niemand als frei.`, [['new', 'Ergebnis · Schriftpaar']]),
        U('Beides gut. Teste das Raster einmal mit der Scan-App, dann können wir mergen.'),
        C(`Getestet mit sechs Abschnitten und elf Bildern. Das Raster trägt, zwei Anpassungen waren nötig:

- **Screenshots vom Handy** sind hochkant und sehen auf zehn Spalten verloren aus. Sie stehen jetzt zu dritt nebeneinander auf einer ruhigen Fläche.
- **Der erste Abschnitt** bekommt weniger Abstand nach oben, damit das Bild ohne Scrollen sichtbar ist.

Beides habe ich als Regel notiert und nicht als Ausnahme. Der Stuhl hat später dasselbe Problem mit hochkanten Fotos.

Von mir aus kann das nach Main. Übrig bleiben zwei Einträge: das Raster und das Schriftpaar.`),
      ],
      casestudy: [
        U('Jetzt die Case Study zur Scan-App. Die App vermisst Wohnungen bei der Besichtigung und vergleicht sie danach. Wo fange ich an?'),
        C(`Beim Moment, in dem das Problem wehtut. Nicht bei der Technik.

Stell dir den Einstieg so vor:

> Nach der vierten Besichtigung weiß niemand mehr, welche Wohnung das große Bad hatte.

Das versteht jeder, der einmal gesucht hat. Erst danach kommt, dass deine App Räume scannt.

Sammeln würde ich vor dem Schreiben drei Dinge:

1. **Den Auslöser.** Warum hast du das gebaut?
2. **Die Wendepunkte.** Wo hast du etwas verworfen? Das sind die besten Stellen im Text.
3. **Die Belege.** Skizzen, Tests, alte Versionen. Auch hässliche.

Schreib mir zu jedem Punkt ein paar Stichworte, ungeordnet. Daraus baue ich die Gliederung.`),
        U('Auslöser: meine eigene Suche, elf Besichtigungen. Verworfen: eine Version mit Punkten von 1 bis 10, die keiner benutzt hat. Belege: Interviews, Wireframes, Tests mit sechs Leuten. Gliedere das bitte.'),
        C(`Das Material ist gut, vor allem die verworfene Punktewertung. Drei Teile, je etwa zwei Bildschirmhöhen:

### 1. Problem

Elf Besichtigungen, unübersichtliche Notizen, keine Vergleichbarkeit. Ein Bild von deinen echten Notizen wäre hier stärker als jede Grafik.

### 2. Prozess

- Interviews: Was merken sich Leute, was vergessen sie?
- Wireframes: zwei Richtungen, die Punktewertung und der Vergleich nebeneinander
- **Der Wendepunkt:** Im Test vergaben alle sechs nur 6, 7 oder 8 Punkte. Damit war die Wertung nutzlos.

### 3. Ergebnis

Die App zeigt zwei Wohnungen nebeneinander, mit Maßen aus dem Scan. Keine Wertung, nur Unterschiede.

Der Wendepunkt gehört genau in die Mitte. Er zeigt, dass du auf Tests reagierst, und das ist das, was Leute in einer Case Study suchen.`, [['new', 'Ergebnis · Gliederung']]),
        U('Den Wendepunkt so zu erzählen ist gut. Schreib den Abschnitt aus, Ich-Form.'),
        C(`Entwurf für den Mittelteil:

> Meine erste Version ließ Leute jede Wohnung von 1 bis 10 bewerten. Im Test mit sechs Personen lagen alle Werte zwischen 6 und 8. Niemand wollte einer Wohnung eine 3 geben, für die er gerade eine Stunde gefahren war.
>
> Ich habe die Wertung gestrichen. Statt zu fragen, wie gut eine Wohnung ist, zeigt die App jetzt, worin sich zwei unterscheiden: 4 Quadratmeter mehr Küche, dafür kein Tageslicht im Bad. Die Entscheidung fiel den Testpersonen danach leichter, obwohl die App weniger sagt als vorher.

**Zur Form:** 83 Wörter, zwei Absätze, kein Adjektiv ohne Beleg. Direkt daneben gehören zwei Screenshots, links die alte Wertung, rechts der Vergleich.

Bitte prüf den Satz mit der Stunde Fahrt. Er klingt plausibel, steht aber nicht in deinen Stichworten.`, [['new', 'Ergebnis · Abschnitt Wendepunkt']]),
        U('Stimmt, das mit der Stunde hat eine Testerin wirklich gesagt, kann also bleiben. Die Screenshots von v2 fehlen noch.'),
        C(`Dann mach daraus ein Zitat, das ist noch stärker. Frag sie vorher kurz, ob du es anonym verwenden darfst.

Die fehlenden Screenshots habe ich als offenen Punkt notiert. Im Entwurf steht an der Stelle ein Platzhalter mit der Bildunterschrift „Version 2: zwei Wohnungen nebeneinander“.

**Für die Aufnahmen:**

- Gleiches Gerät und gleiche Uhrzeit in der Statusleiste
- Echte Daten aus deiner Suche, aber ohne Adressen
- Einmal hell, einmal dunkel, entscheiden können wir später

Für den Merge liegen drei Einträge bereit: Gliederung, der fertige Abschnitt und der offene Punkt. Ich würde damit noch warten, bis die Screenshots da sind. Dann ist die Case Study in einem Zug vollständig.`, [['new', 'Daten · Screenshots offen']]),
      ],
      video: [
        U('Brauche ich ein Intro-Video auf der Startseite? Viele haben das gerade.'),
        C(`Ich würde es lassen.

**Dafür spricht:** Bewegung fällt auf, und du könntest die Scan-App in Aktion zeigen.

**Dagegen spricht mehr:**

- Ein gutes Video kostet dich etwa zwei Wochen. In der Zeit schreibst du drei Projekttexte.
- Intros werden oft übersprungen, vor allem mit Ton.
- Es veraltet, sobald sich ein Projekt ändert.

**Mein Gegenvorschlag:** eine Aufnahme der App, sechs Sekunden, ohne Ton, in Schleife. Das zeigt dasselbe, ist an einem Nachmittag fertig und lässt sich jederzeit austauschen. Im Wireframe ist der Platz dafür schon vorgesehen.`),
        U('Stimmt, die kurze Aufnahme reicht. Verwerfen.'),
        C(`Gut. Dieser Branch bleibt liegen und geht nicht in den Projekt-Stand.

Die Aufnahme der App steht ohnehin im Wireframe der Startseite, dafür braucht es keinen eigenen Eintrag.`),
      ],
      bio: [
        U('Schreib drei Sätze über mich. Ich entwerfe Möbel und Apps und baue beides selbst fertig.'),
        C(`Entwurf, Ich-Form, ohne Superlative:

> Ich entwerfe Möbel und Apps und baue beides selbst fertig. Das eine in der Werkstatt, das andere am Rechner. Am liebsten arbeite ich an Problemen, die ich selbst habe, denn dann merke ich schnell, wenn eine Lösung nichts taugt.

**Warum das funktioniert:** Der erste Satz sagt, was dich unterscheidet. Der zweite belegt es mit Beispielen aus beiden Welten. Der dritte verrät etwas über deine Haltung, ohne dass das Wort „Leidenschaft“ fällt.

**Was bewusst fehlt:** Jahreszahlen, Werkzeuglisten und Auszeichnungen. Das gehört in den Lebenslauf, der eine Zeile darunter verlinkt ist.

Wenn dir der dritte Satz zu persönlich ist, streich ihn. Zwei Sätze sind auch genug.`, [['new', 'Ergebnis · Bio']]),
        U('Der dritte Satz bleibt. Setz noch „remote“ als Standort dazu. In Main steht München, oder?'),
        C(`Ja, dort steht München seit Runde 4. Ich habe „remote“ hier eingetragen, deshalb gibt es beim Merge einen Konflikt.

Die beiden Angaben schließen sich nicht aus, sie beantworten nur verschiedene Fragen:

- **München** sagt, wo man dich treffen kann.
- **Remote** sagt, wie du arbeiten möchtest.

Auf der Seite würde ich beides in eine Zeile setzen: „München, gern auch remote“. Beim Merge bleiben beide Angaben nebeneinander im Projekt-Stand stehen.

Wenn du nur eines willst, nimm München. Viele Studios arbeiten zumindest teilweise vor Ort, und ein reines „remote“ liest sich für sie wie eine Absage.`, [['conflict', 'Konflikt · Standort']]),
      ],
    },
    stateEntries: mkState([
      ['Entscheidung', '5 Projekte, Scan-App zuerst', 'Main · Runde 2'],
      ['Entscheidung', 'Texte in Ich-Form, ohne Superlative', 'Main · Runde 3'],
      ['Entscheidung', 'Raster mit 12 Spalten', 'Layout · Runde 3'],
      ['Ergebnis', 'Startseite als Wireframe', 'Main · Runde 5'],
      ['Ergebnis', 'Schriftpaar: Serif und Sans', 'Layout · Runde 4'],
      ['Daten', 'Live bis Februar 2027', 'Main · Runde 1'],
      ['Daten', 'Standort: München', 'Main · Runde 4'],
    ]),
    proposals: {
      casestudy: { items: [
        { type: 'new', kind: 'Ergebnis', text: 'Gliederung der Case Study in 3 Teilen', src: 'Case Study · Runde 6' },
        { type: 'new', kind: 'Ergebnis', text: 'Abschnitt „Wendepunkt“, ausgeschrieben', src: 'Case Study · Runde 7' },
        { type: 'new', kind: 'Daten', text: 'Screenshots v2: offen', src: 'Case Study · Runde 8' }] },
      bio: { items: [{ type: 'new', kind: 'Ergebnis', text: 'Bio-Text, 3 Sätze', src: 'Über mich · Runde 7' }],
        conflict: { topic: 'Standort', main: 'München', mainSrc: 'Runde 4', branch: 'remote', branchSrc: 'Runde 8' } },
    },
  },
}
const DEFAULTS = JSON.stringify(DATA) // unberührte Beispieldaten für „Zurücksetzen“ in den Einstellungen
const EXAMPLES = Object.keys(DATA)

// ---------- Attrappen-Antworten ----------
// Plausibel, ohne KI. Später ersetzt durch lokales Claude Code. n wechselt die Variante, damit sich nichts sofort wiederholt.
const REPLIES = {
  frage: [
    (q, b) => `Kurz gesagt: Das hängt davon ab, was in ${b} schon feststeht.

Ich sehe zwei Wege:

- **Einfach anfangen:** die kleinste Variante bauen, ansehen, dann entscheiden. Kostet wenig und zeigt schnell, ob die Richtung stimmt.
- **Erst vergleichen:** zwei oder drei Varianten nebeneinander stellen. Dauert länger, dafür ist die Entscheidung danach begründet.

Ich würde mit dem ersten Weg beginnen. Falls dir dabei Zweifel kommen, zweig hier ab und probier den zweiten aus, ohne dass sich dieser Chat verändert.`,
    (q, b) => `Ja, mit einer Einschränkung.

Die Idee passt zu dem, was wir in ${b} bisher festgelegt haben. Was noch fehlt, ist ein Kriterium, an dem du erkennst, ob es funktioniert hat. Ohne das diskutieren wir später über Geschmack.

1. Schreib in einem Satz auf, was danach besser sein soll.
2. Leg fest, woran man das sieht.
3. Dann erst die Umsetzung.

Soll ich dir für Schritt 1 einen Vorschlag machen?`,
  ],
  entscheidung: [
    (q, b, where) => `Notiert. Die Entscheidung geht ${where}.

**Was sich dadurch ändert:** Alles, was ab jetzt in ${b} entsteht, richtet sich danach. Frühere Antworten bleiben unverändert stehen, damit nachvollziehbar ist, wie wir hierher gekommen sind.

Falls du es dir anders überlegst, sag es einfach. Dann ersetze ich den Eintrag, und beide Stände bleiben im Verlauf sichtbar.`,
    (q, b, where) => `Gut, damit ist dieser Punkt geklärt. Der Eintrag geht ${where}.

Als Nächstes würde ich prüfen, ob etwas Älteres dagegen spricht. Im Moment sehe ich keinen Widerspruch. Offen bleibt nur, wie weit wir das ausarbeiten, bevor du es jemandem zeigst.`,
  ],
  ergebnis: [
    (q, b, where) => `Hier ist ein erster Entwurf zu „${q}“:

1. **Kern:** ein Satz, der auch ohne Vorwissen verständlich ist.
2. **Ausarbeitung:** drei Punkte, vom wichtigsten zum unwichtigsten. Was sich nicht belegen lässt, fällt weg.
3. **Offene Frage:** eine Sache, die wir in der nächsten Runde klären sollten.

Ich habe mich an das gehalten, was in ${b} schon feststeht, und nichts davon verändert. Das Ergebnis geht ${where}.

Wenn dir die Richtung nicht gefällt, sag mir lieber, was stört, als was du stattdessen willst. Daraus lerne ich mehr für den nächsten Versuch.`,
    (q, b, where) => `Erledigt. „${q}“ steht als erste Fassung.

**Darauf habe ich geachtet:**

- kurz genug, um es in einem Durchgang zu lesen
- keine Behauptung ohne Grund
- im gleichen Ton wie bisher in ${b}

**Noch nicht gelöst:** Der Übergang zum nächsten Teil wirkt abrupt. Das würde ich erst angehen, wenn der Rest steht, sonst machen wir die Arbeit doppelt.

Das Ergebnis geht ${where}.`,
  ],
}
