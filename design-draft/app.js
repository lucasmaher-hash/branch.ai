// Branch AI · interaktiver Design-Draft. Alles ist Attrappe: keine KI, kein Speichern.
const $ = (s, el = document) => el.querySelector(s)
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const icon = (id) => `<svg class="icon"><use href="#i-${id}"/></svg>`

// ---------- Daten ----------
// Waagerecht: Zeit läuft nach rechts (t), jeder Branch ist eine Zeile (pos = senkrechte Lage)
const LANE = 120, STEP = 120, T0 = 24, HEAD_W = 0, CARD_GAP = 14, CARD_W = 176
const t = (r) => T0 + r * STEP

// state: main · open · conflict · merged · discarded
let branches = [
  { id: 'main', name: 'Main', parent: null, from: 1, to: 7, state: 'main', checkpoint: 4, pos: 280, task: 'Seitenstruktur abstimmen', notes: ['Zielgruppe und Ton stehen', 'Farbschema ist gemergt'] },
  { id: 'farbschema', name: 'Farbschema', parent: 'main', fork: 2, from: 3, to: 5, state: 'merged', mergeRow: 6, pos: 200 },
  { id: 'texte', name: 'Texte', parent: 'main', fork: 3, from: 4, to: 7, state: 'open', pos: 400, task: 'Headline und Footer', notes: ['Headline: „Guter Kaffee, ohne Eile.“', 'Offen: Öffnungszeiten'] },
  { id: 'slogan', name: 'Slogan-Ideen', parent: 'texte', fork: 5, from: 6, to: 7, state: 'discarded', pos: 520 },
  { id: 'preise', name: 'Preise', parent: 'main', fork: 6, from: 7, to: 8, state: 'conflict', pos: 160, task: 'Preisliste erstellen', notes: ['14 Getränke, 6 Kuchen', 'Cappuccino 3,50 € statt 3,20 €?'] },
]
const byId = (id) => branches.find((b) => b.id === id)

const U = (t) => ({ r: 'user', t: esc(t) })
const C = (t, chips) => ({ r: 'claude', t, chips })
let messages = {
  main: [
    U('Wir bauen eine Landingpage für ein kleines Café in Haidhausen. Wer ist die Zielgruppe?'),
    C('<p>Mein Vorschlag: Leute zwischen 25 und 40 aus dem Viertel, die bewusst eine Pause machen. Ton: warm, ruhig, ohne Kitsch.</p>', [['new', 'Entscheidung · Zielgruppe']]),
    U('Passt. Öffnungszeiten erst mal Mo–Fr 8–18 Uhr.'),
    C('<p>Notiert. Für Farben und Texte lohnt sich je ein eigener Branch, dann bleibt Main übersichtlich.</p>', [['new', 'Daten · Öffnungszeiten']]),
  ],
  farbschema: [
    U('Drei Farbschemata, warm und hell.'),
    C('<ol><li>Hafer &amp; Espresso</li><li>Salbei &amp; Sand</li><li>Terrakotta &amp; Creme</li></ol><p>Für die Zielgruppe passt Hafer &amp; Espresso am besten.</p>'),
    U('Nimm Hafer & Espresso.'),
    C('<p>Erledigt. Das Farbschema ist in Main gemergt.</p>', [['merged', 'Gemergt · Farbschema']]),
  ],
  texte: [
    U('Schreib mir drei Varianten für die Headline. Ton: warm, nicht kitschig.'),
    C('<p>Hier sind drei Varianten, alle kurz genug für die mobile Ansicht:</p><ol><li>„Guter Kaffee, ohne Eile.“</li><li>„Dein Platz an der Ecke.“</li><li>„Frisch geröstet. Gern gesehen.“</li></ol><p>Variante 1 passt am besten zur Zielgruppe aus Main: Sie spricht Leute an, die bewusst eine Pause machen.</p>'),
    U('Nimm Variante 1. Und für den Footer: Öffnungszeiten Mo–Sa 7–18 Uhr.'),
    C('<p>Notiert. Beides geht beim nächsten Merge in den Projekt-Stand.</p>', [['new', 'Entscheidung · Headline'], ['changed', 'Daten · Öffnungszeiten']]),
  ],
  slogan: [
    U('Noch zehn Slogan-Ideen, gern frecher.'),
    C('<ol><li>„Wach werden ist Teamsport.“</li><li>„Hier wird nicht gehetzt.“</li><li>„Koffein mit Aussicht.“</li></ol><p>… und sieben weitere.</p>'),
    U('Zu frech für die Zielgruppe. Verwerfen.'),
  ],
  preise: [
    U('Mach eine Preisliste für 14 Getränke und 6 Kuchen.'),
    C('<p>Entwurf steht. Cappuccino habe ich mit 3,50 € angesetzt, das liegt im Schnitt für Haidhausen.</p>', [['new', 'Daten · Preisliste']]),
    U('In Main steht 3,20 € für Cappuccino, oder?'),
    C('<p>Ja, Main sagt 3,20 €. Beim Merge zeige ich das als Konflikt, und du entscheidest.</p>', [['conflict', 'Konflikt · Cappuccino']]),
  ],
}

let stateEntries = [
  ['Entscheidung', 'Zielgruppe: 25–40, aus dem Viertel', 'Main · Runde 1'],
  ['Entscheidung', 'Ton: warm, ruhig, ohne Kitsch', 'Main · Runde 1'],
  ['Entscheidung', 'Seitenaufbau: Hero, Karte, Über uns, Kontakt', 'Main · Runde 3'],
  ['Entscheidung', 'Farbschema „Hafer & Espresso“', 'Farbschema · Runde 5'],
  ['Entscheidung', 'Überschriften in Serif', 'Farbschema · Runde 4'],
  ['Ergebnis', 'Moodboard mit 9 Bildern', 'Main · Runde 2'],
  ['Ergebnis', 'Wireframe mobil', 'Main · Runde 5'],
  ['Ergebnis', 'Farbpalette mit 5 Tönen', 'Farbschema · Runde 5'],
  ['Daten', 'Öffnungszeiten: Mo–Fr 8–18 Uhr', 'Main · Runde 5'],
  ['Daten', 'Kontakt: info@cafe-ecke.de', 'Main · Runde 2'],
  ['Daten', 'Adresse: Weißenburger Str. 12', 'Main · Runde 2'],
  ['Daten', 'Instagram: @cafe.ecke', 'Main · Runde 6'],
].map(([kind, text, src]) => ({ kind, text, src }))

let proposals = {
  texte: {
    items: [
      { type: 'new', kind: 'Entscheidung', text: 'Headline: „Guter Kaffee, ohne Eile.“', src: 'Texte · Runde 7' },
      { type: 'new', kind: 'Ergebnis', text: 'Über-uns-Absatz, 3 Sätze, Du-Form', src: 'Texte · Runde 5' },
      { type: 'new', kind: 'Entscheidung', text: 'Ansprache auf der ganzen Seite: Du', src: 'Texte · Runde 4' },
      { type: 'changed', kind: 'Daten', text: 'Kontakt: <del>info@cafe-ecke.de</del> → hallo@cafe-ecke.de', src: 'Texte · Runde 6' },
    ],
    conflict: { topic: 'Öffnungszeiten', main: 'Mo–Fr 8–18 Uhr', mainSrc: 'Runde 5, nach dem Abzweig', branch: 'Mo–Sa 7–18 Uhr', branchSrc: 'Runde 7' },
  },
  preise: {
    items: [{ type: 'new', kind: 'Daten', text: 'Preisliste: 14 Getränke, 6 Kuchen', src: 'Preise · Runde 8' }],
    conflict: { topic: 'Cappuccino', main: '3,20 €', mainSrc: 'Runde 6', branch: '3,50 €', branchSrc: 'Runde 9' },
  },
}

// ---------- Weitere Mock-Projekte (immer mindestens drei befüllt) ----------
const mkState = (rows) => rows.map(([kind, text, src]) => ({ kind, text, src }))
const DATA = {
  'Café-Landingpage': { branches, messages, stateEntries, proposals, open: 'texte' },
  'Bachelorarbeit': {
    open: 'interviews',
    branches: [
      { id: 'main', name: 'Main', parent: null, from: 1, to: 8, state: 'main', checkpoint: 5, pos: 280, task: 'Gliederung festlegen', notes: ['Thema: Pflegebett für zuhause', 'Literatur ist gemergt'] },
      { id: 'literatur', name: 'Literatur', parent: 'main', fork: 1, from: 2, to: 4, state: 'merged', mergeRow: 5, pos: 200 },
      { id: 'interviews', name: 'Interviews', parent: 'main', fork: 4, from: 5, to: 8, state: 'open', pos: 400, task: 'Interviewleitfaden', notes: ['12 Fragen an Pflegekräfte', 'Offen: Termin mit Station 3'] },
      { id: 'titel', name: 'Titel-Ideen', parent: 'interviews', fork: 6, from: 7, to: 8, state: 'discarded', pos: 520 },
      { id: 'kapitel3', name: 'Kapitel 3', parent: 'main', fork: 7, from: 8, to: 9, state: 'conflict', pos: 160, task: 'Anforderungen', notes: ['Liegehöhe 40–80 cm', 'Seitengitter: Norm oder Studie?'] },
    ],
    messages: {
      main: [U('Meine Bachelorarbeit: ein Pflegebett für die Pflege zuhause. Hilf mir mit der Gliederung.'),
        C('<p>Vorschlag: Einleitung, Nutzergruppen, Anforderungen, Konzept, Entwurf, Fazit. Die Literatur würde ich in einem eigenen Branch sammeln.</p>', [['new', 'Entscheidung · Gliederung']])],
      literatur: [U('Sammle die wichtigsten Quellen zu Pflegebetten.'), C('<p>Acht Quellen, davon drei Normen und zwei Studien zur Rückenbelastung beim Umlagern.</p>', [['merged', 'Gemergt · Literatur']])],
      interviews: [U('Schreib einen Leitfaden für Interviews mit Pflegekräften.'),
        C('<p>Zwölf Fragen in drei Blöcken: Alltag, Belastung, Wünsche. Pro Interview etwa 30 Minuten.</p><ol><li>Wie oft verstellen Sie das Bett pro Schicht?</li><li>Wo tut es nach der Schicht weh?</li><li>Was würden Sie sofort ändern?</li></ol>', [['new', 'Ergebnis · Leitfaden']]),
        U('Gut. Station 3 hat noch keinen Termin.'), C('<p>Notiert als offener Punkt. Er geht beim Merge mit in den Projekt-Stand.</p>', [['new', 'Daten · Termin offen']])],
      titel: [U('Zehn Titel für die Arbeit.'), C('<ol><li>„Aufrecht pflegen“</li><li>„Das Bett als Werkzeug“</li></ol><p>… und acht weitere.</p>'), U('Noch zu früh. Verwerfen.')],
      kapitel3: [U('Welche Liegehöhe braucht das Bett?'), C('<p>40 bis 80 cm, damit Pflegekräfte ohne Bücken arbeiten.</p>', [['new', 'Daten · Liegehöhe']]),
        U('In Main steht die Norm für das Seitengitter, oder?'), C('<p>Ja. Ich habe die Werte aus einer Studie genommen. Beim Merge zeige ich das als Konflikt.</p>', [['conflict', 'Konflikt · Seitengitter']])],
    },
    stateEntries: mkState([
      ['Entscheidung', 'Thema: Pflegebett für zuhause', 'Main · Runde 1'],
      ['Entscheidung', 'Gliederung mit 6 Kapiteln', 'Main · Runde 2'],
      ['Entscheidung', 'Methode: Interviews und Beobachtung', 'Main · Runde 4'],
      ['Ergebnis', '8 Quellen, davon 3 Normen', 'Literatur · Runde 4'],
      ['Ergebnis', 'Zeitplan bis März 2027', 'Main · Runde 6'],
      ['Daten', 'Abgabe: 15.03.2027', 'Main · Runde 1'],
      ['Daten', 'Seitengitter laut Norm: 22 cm über Matratze', 'Main · Runde 7'],
    ]),
    proposals: {
      interviews: { items: [
        { type: 'new', kind: 'Ergebnis', text: 'Interviewleitfaden mit 12 Fragen', src: 'Interviews · Runde 6' },
        { type: 'new', kind: 'Daten', text: 'Termin Station 3: offen', src: 'Interviews · Runde 8' }] },
      kapitel3: { items: [{ type: 'new', kind: 'Daten', text: 'Liegehöhe 40–80 cm', src: 'Kapitel 3 · Runde 8' }],
        conflict: { topic: 'Seitengitter', main: '22 cm (Norm)', mainSrc: 'Runde 7', branch: '26 cm (Studie)', branchSrc: 'Runde 9' } },
    },
  },
  'Portfolio 2027': {
    open: 'casestudy',
    branches: [
      { id: 'main', name: 'Main', parent: null, from: 1, to: 7, state: 'main', checkpoint: 3, pos: 280, task: 'Projektauswahl', notes: ['5 Projekte, Scan-App zuerst', 'Layout ist gemergt'] },
      { id: 'layout', name: 'Layout', parent: 'main', fork: 2, from: 3, to: 5, state: 'merged', mergeRow: 6, pos: 200 },
      { id: 'casestudy', name: 'Case Study', parent: 'main', fork: 4, from: 5, to: 8, state: 'open', pos: 400, task: 'Case Study gliedern', notes: ['Problem, Prozess, Ergebnis', 'Offen: Screenshots v2'] },
      { id: 'video', name: 'Intro-Video', parent: 'casestudy', fork: 6, from: 7, to: 8, state: 'discarded', pos: 520 },
      { id: 'bio', name: 'Über mich', parent: 'main', fork: 6, from: 7, to: 8, state: 'conflict', pos: 160, task: 'Bio-Text', notes: ['3 Sätze, Ich-Form', 'Standort: München oder remote?'] },
    ],
    messages: {
      main: [U('Welche Projekte kommen ins Portfolio 2027?'), C('<p>Fünf, mit der Scan-App vorn. Sie zeigt den ganzen Weg von der Recherche bis zur fertigen App.</p>', [['new', 'Entscheidung · Auswahl']])],
      layout: [U('Ein ruhiges Raster für die Projektseiten.'), C('<p>Zwölf Spalten, große Bilder, Text nur in der mittleren Breite. Ist in Main gemergt.</p>', [['merged', 'Gemergt · Layout']])],
      casestudy: [U('Gliedere die Case Study zur Scan-App.'),
        C('<p>Drei Teile, je eine Bildschirmhöhe:</p><ol><li>Problem: Wohnungssuche ist unübersichtlich.</li><li>Prozess: Interviews, Wireframes, Tests.</li><li>Ergebnis: App mit Scan und Vergleich.</li></ol>', [['new', 'Ergebnis · Gliederung']]),
        U('Die Screenshots von v2 fehlen noch.'), C('<p>Notiert. Ich lasse an der Stelle einen Platzhalter mit Bildunterschrift.</p>', [['new', 'Daten · Screenshots offen']])],
      video: [U('Brauche ich ein Intro-Video?'), C('<p>Es kostet viel Zeit und wird selten ganz angesehen. Ein Bild mit Bewegung reicht.</p>'), U('Stimmt. Verwerfen.')],
      bio: [U('Schreib drei Sätze über mich.'), C('<p>Entwurf steht, Ich-Form, ohne Superlative.</p>', [['new', 'Ergebnis · Bio']]),
        U('In Main steht München als Standort.'), C('<p>Ich habe „remote“ geschrieben. Beim Merge zeige ich das als Konflikt.</p>', [['conflict', 'Konflikt · Standort']])],
    },
    stateEntries: mkState([
      ['Entscheidung', '5 Projekte, Scan-App zuerst', 'Main · Runde 2'],
      ['Entscheidung', 'Raster mit 12 Spalten', 'Layout · Runde 5'],
      ['Entscheidung', 'Texte in Ich-Form, ohne Superlative', 'Main · Runde 3'],
      ['Ergebnis', 'Startseite als Wireframe', 'Main · Runde 5'],
      ['Ergebnis', 'Schriftpaar: Serif und Sans', 'Layout · Runde 4'],
      ['Daten', 'Standort: München', 'Main · Runde 6'],
      ['Daten', 'Live bis Februar 2027', 'Main · Runde 1'],
    ]),
    proposals: {
      casestudy: { items: [
        { type: 'new', kind: 'Ergebnis', text: 'Gliederung der Case Study in 3 Teilen', src: 'Case Study · Runde 6' },
        { type: 'new', kind: 'Daten', text: 'Screenshots v2: offen', src: 'Case Study · Runde 8' }] },
      bio: { items: [{ type: 'new', kind: 'Ergebnis', text: 'Bio-Text, 3 Sätze', src: 'Über mich · Runde 7' }],
        conflict: { topic: 'Standort', main: 'München', mainSrc: 'Runde 6', branch: 'remote', branchSrc: 'Runde 8' } },
    },
  },
}
function loadProject(name) {
  const d = DATA[name]; if (!d) return
  ;({ branches, messages, stateEntries, proposals } = d)
  panes = [{ type: 'chat', id: d.open }]; focus = 0
  shown = null // anderes Projekt: sofort zeichnen, nicht hinübergleiten
  fitPaneWidth(); render(); fit()
}

// ---------- Ansicht ----------
const view = { x: 24, y: 40, z: 1 }
let autoFit = true // true, bis man selbst verschiebt oder zoomt: dann passt sich der Baum nicht mehr von allein an
let panes = [{ type: 'chat', id: 'texte' }]
let focus = 0
const drafts = {} // angefangene Nachrichten je Branch, überleben jedes Neuzeichnen
const focusedBranch = () => (panes[focus]?.type === 'chat' ? byId(panes[focus].id) : null)

// ---------- Baum ----------
const laneColorClass = (b) => {
  const f = focusedBranch()
  if (b.state === 'merged' || b.state === 'discarded' || b.state === 'conflict' || b.state === 'main') return b.state + (f === b ? ' is-focus' : '')
  return f === b ? 'active is-focus' : 'open'
}
const chipFor = (b) => {
  const out = []
  if (b.state === 'main') out.push(`<span class="chip plain open">${b.to} Runden</span>`)
  if (b.state === 'merged') out.push('<span class="chip merged">gemergt</span>')
  if (b.state === 'discarded') out.push('<span class="chip discarded">verworfen</span>')
  if (b.state === 'conflict') out.push('<span class="chip conflict">Konflikt</span>')
  return out.join('')
}
const hasCard = (b) => !['merged', 'discarded'].includes(b.state)
const tipRow = (b) => Math.max(b.from, b.to)
// Ohne eigene Runde gibt es nichts zu mergen (Lucas, 18.12.2026). Main selbst wird nie gemergt
const isEmptyBranch = (b) => b.to < b.from
const emptyHint = (b) => toast(`${b.name} ist noch leer: erst eine Nachricht schreiben, dann mergen`)
const KNOWS = 'Kennt alles aus ' // Platzhalter auf der Karte, kein Ergebnis: geht nie in den Projekt-Stand
const mergeTarget = (m) => byId(m.into || m.parent)
const mergedInto = (b) => branches.filter((m) => m.state === 'merged' && mergeTarget(m) === b)
const curve = (x1, y1, x2, y2) => { const dx = x2 - x1, k = dx < 0 ? Math.min(24, -dx) : dx * 0.8; return `M${x1} ${y1} C${x1 + k} ${y1} ${x2 - k} ${y2} ${x2} ${y2}` }

// Eine Uhr für Baum und Kamera: step(e, fertig) läuft je Bild mit ease-out, Rückgabe bricht ab
function tween(dur, step) {
  const D = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : dur, t0 = performance.now()
  let raf = requestAnimationFrame(function frame(now) {
    const k = D ? Math.min(1, Math.max(0, (now - t0) / D)) : 1
    if (k < 1) raf = requestAnimationFrame(frame)
    step(1 - Math.pow(1 - k, 3), k === 1)
  })
  return () => cancelAnimationFrame(raf)
}
const mix = (a, b, e) => a + (b - a) * e

// ---------- Waagerechte Lage (18.12.2026) ----------
// x hängt nicht an der Rundennummer, sondern an dem, was vorher passiert ist: Ein Branch beginnt rechts von seinem Abzweigpunkt,
// ein Merge-Punkt liegt rechts vom Ende des gemergten Branches. So läuft keine Linie rückwärts und keine beginnt im Leeren.
// Abgezweigt wird immer am letzten Punkt der Linie, links von der Karte, nie an der Karte selbst (Lucas, 18.12.2026).
// So stehen alle Karten offener Branches in einer gemeinsamen Spalte.
function layoutX() {
  const memo = new Map()
  const once = (key, f) => { if (!memo.has(key)) { memo.set(key, 0); memo.set(key, f()) } return memo.get(key) }
  // Startpunkt auf der eigenen Linie: nötig, wenn ein Branch ohne Runde gemergt wurde oder jemand vor seiner ersten Runde abzweigt
  const hasDot = (b) => !b.parent || (!hasCard(b) && isEmptyBranch(b)) || branches.some((o) => o.parent === b.id && o.fork < b.from)
  const forkX = (b) => { const p = byId(b.parent); return b.fork >= p.from && !isEmptyBranch(p) ? roundX(p, Math.min(b.fork, p.to)) : startX(p) }
  const startX = (b) => once('start|' + b.id, () => (b.parent ? forkX(b) + STEP : t(0)))
  const roundX = (b, r) => once(`${r}|${b.id}`, () => Math.max(
    r > b.from ? roundX(b, r - 1) + STEP : startX(b) + (hasDot(b) ? STEP : 0),
    ...mergedInto(b).filter((m) => m.mergeRow === r).map((m) => endX(m) + STEP)))
  const endX = (b) => (isEmptyBranch(b) ? startX(b) : roundX(b, b.to))
  const cards = Math.max(...branches.filter(hasCard).map(endX)) + CARD_GAP
  return new Map(branches.map((b) => [b.id, {
    y: 0, my: null, // Höhe der Zeile und des Merge-Ziels, setzt layoutTree
    sx: b.parent ? forkX(b) : startX(b), x0: startX(b), // Abzweigpunkt und Beginn der eigenen Linie
    xs: Array.from({ length: Math.max(0, b.to - b.from + 1) }, (_, i) => roundX(b, b.from + i)),
    cx: hasCard(b) ? cards : null, mx: b.state === 'merged' ? roundX(mergeTarget(b), b.mergeRow) : null,
    tail: hasCard(b) ? null : endX(b), // Rest der Linie zur verschwundenen Karte, zieht sich beim Merge zurück
    dot: hasDot(b),
  }]))
}
const endOf = (g) => g.xs.at(-1) ?? g.x0
const rightOf = (g) => (g.cx != null ? g.cx + CARD_W : g.mx ?? Math.max(endOf(g), g.x0 + STEP))

// ---------- Etagen (Lucas, 18.12.2026) ----------
// Feste Ebenen im Abstand LANE. Main ist Ebene 0. Ein Branch liegt eine Ebene weiter außen als sein Eltern-Branch,
// auf dessen Seite (oben = negativ, unten = positiv). Ist die Etage in seinem Zeitraum belegt, rückt er eine weiter nach außen.
// Wer zeitlich hintereinander liegt, teilt sich die Etage.
function layoutTree() {
  const main = byId('main'), next = layoutX()
  const depth = (b) => (b.parent ? 1 + depth(byId(b.parent)) : 0)
  branches.forEach((b) => { if (b !== main && !b.side) b.side = b.pos < main.pos ? -1 : 1 })
  const taken = new Map() // Ebene → belegte Zeiträume
  main.level = 0
  branches.filter((b) => b !== main).sort((a, b) => depth(a) - depth(b) || a.fork - b.fork).forEach((b) => {
    const p = byId(b.parent), side = p === main ? b.side : Math.sign(p.level) || b.side
    let level = p.level + side
    if (b.prefLevel && Math.sign(b.prefLevel) === side && Math.abs(b.prefLevel) > Math.abs(level)) level = b.prefLevel
    const g = next.get(b.id), s = g.sx, e = rightOf(g)
    while ((taken.get(level) || []).some(([s2, e2]) => s < e2 && s2 < e)) level += side
    taken.set(level, [...(taken.get(level) || []), [s, e]])
    b.level = level; b.side = side
  })
  const top = Math.min(0, ...branches.map((b) => b.level))
  branches.forEach((b) => { next.get(b.id).y = b.pos = 160 + (b.level - top) * LANE })
  branches.forEach((b) => { if (b.state === 'merged') next.get(b.id).my = mergeTarget(b).pos })
  return next
}

// ---------- Übergänge im Baum ----------
// geo = Ziel-Lage je Branch, shown = gerade gezeichnete Lage. Jede Änderung gleitet von shown nach geo, auch mitten in einer Bewegung.
let geo = new Map(), shown = null, stopTree = null
function startOf(b) { // von wo aus ein Branch ins neue Layout gleitet
  const g = geo.get(b.id), old = shown.get(b.id)
  if (!old) { // neu: löst sich von der Linie des Eltern-Branches, die Karte kommt unter dessen Karte hervor
    const p = shown.get(b.parent); if (!p) return g
    return { ...g, y: p.y, x0: g.sx, xs: g.xs.map(() => g.sx), cx: p.cx ?? g.sx }
  }
  const end = endOf(old)
  return { ...g, tail: old.cx ?? old.tail, y: old.y, sx: old.sx, x0: old.x0, xs: g.xs.map((_, i) => old.xs[i] ?? end), cx: old.cx ?? end, mx: old.mx ?? end, my: old.my ?? old.y }
}
// Gibt zurück, um wie viel sich alles nach unten verschoben hat, weil oben eine Etage dazukam oder wegfiel
function relayout(dur) {
  const old = geo; geo = layoutTree()
  if (!shown) { stopTree?.(); shown = geo; return 0 }
  if (JSON.stringify([...old]) === JSON.stringify([...geo])) return 0
  $('#tip').hidden = true
  const shift = geo.get('main').y - old.get('main').y
  if (shift) { // Ansicht gegenrechnen, damit der Baum ruhig bleibt
    shown = new Map([...shown].map(([id, g]) => [id, { ...g, y: g.y + shift, my: g.my == null ? null : g.my + shift }]))
    for (const v of cam ? [view, cam.from, cam.to] : [view]) v.y -= shift * v.z
    applyView()
    if (drag?.desired != null) { drag.p0 += shift; drag.desired += shift }
  }
  const from = new Map(branches.map((b) => [b.id, startOf(b)]))
  const at = (e) => new Map([...geo].map(([id, g]) => {
    const a = from.get(id), m = (k) => (g[k] == null ? null : mix(a[k], g[k], e))
    return [id, { ...g, y: m('y'), my: m('my'), sx: m('sx'), x0: m('x0'), cx: m('cx'), mx: m('mx'), tail: m('tail'), xs: g.xs.map((x, i) => mix(a.xs[i], x, e)) }]
  }))
  stopTree?.(); shown = at(0)
  stopTree = tween(dur, (e, done) => { shown = done ? geo : at(e); renderTree({ layout: false }) })
  if (autoFit && !drag) fit({ animate: true, dur }) // Baum und Kamera fahren gemeinsam
  return shift
}

// ---------- Schwebende Karte und Merge per Drop (Lucas, 18.12.2026) ----------
// Beim Ziehen folgt die Karte dem Zeiger: waagerecht ganz, senkrecht halb (weiches Einrasten auf die Etage).
// Liegt der Zeiger über einer anderen offenen Karte, folgt sie ganz und Loslassen startet den Merge dorthin.
const SOFT = 0.55 // wie stark die Karte senkrecht dem Zeiger folgt, solange sie auf ihrer Etage einrastet
let settle = null // Rückweg der Karte nach dem Loslassen
let dropPulse = null
let bornId = null // gerade abgezweigter Branch, seine Karte blendet ein
let picking = null // Quelle, solange ein Merge-Ziel gewählt wird
function floatOf(b) {
  if (drag?.kind === 'lane' && drag.moved && drag.b === b && drag.desired != null) return { x: drag.fx, y: (drag.desired - shown.get(b.id).y) * drag.k }
  if (settle?.id === b.id) return settle
  return null
}
function cardState(b) {
  let c = ''
  if (drag?.kind === 'lane' && drag.moved && drag.b === b) c += ' is-floating' + (drag.target ? ' is-merging' : '')
  if (drag?.target === b.id) c += ' is-drop-target'
  if (dropPulse === b.id) c += ' is-drop-pulse'
  if (bornId === b.id) c += ' is-new'
  if (picking) c += picking === b ? ' is-source' : ' is-target'
  return c
}
// Karten werden wiederverwendet statt neu gebaut: so laufen CSS-Übergänge (Schatten, Skalierung) weich durch
function reconcileHeads(html) {
  const host = $('#lane-heads'), tpl = document.createElement('div'); tpl.innerHTML = html
  const key = (el) => el.dataset.id + (el.classList.contains('bcard') ? ':c' : ':m')
  const old = new Map([...host.children].map((el) => [key(el), el]))
  for (const n of [...tpl.children]) {
    const el = old.get(key(n))
    if (!el) { host.appendChild(n); continue }
    old.delete(key(n))
    if (el.className !== n.className) el.className = n.className
    el.style.left = n.style.left; el.style.top = n.style.top; el.style.translate = n.style.translate
    if (el.innerHTML !== n.innerHTML) el.innerHTML = n.innerHTML
  }
  old.forEach((el) => el.remove())
}
function cardUnder(cx, cy, exceptId) {
  for (const el of document.querySelectorAll('#lane-heads .bcard')) {
    if (el.dataset.id === exceptId) continue
    const r = el.getBoundingClientRect()
    if (cx >= r.left - 6 && cx <= r.right + 6 && cy >= r.top - 6 && cy <= r.bottom + 6) return el.dataset.id
  }
  return null
}
// Karte gleitet nach dem Loslassen weich an ihren Platz zurück (ease-out, wie das Einrasten)
let settleAnim = 0
function settleFloat(b, f) {
  cancelAnimationFrame(settleAnim)
  if (!f) { settle = null; return }
  const t0 = performance.now(), D = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 320
  const step = (now) => {
    const k = D ? Math.min(1, (now - t0) / D) : 1, e = 1 - Math.pow(1 - k, 3)
    settle = k < 1 ? { id: b.id, x: f.x * (1 - e), y: f.y * (1 - e) } : null
    renderTree({ layout: false })
    settleAnim = k < 1 ? requestAnimationFrame(step) : 0
  }
  settleAnim = requestAnimationFrame(step)
}

function renderTree({ layout = true, dur = 320 } = {}) {
  const shift = layout ? relayout(dur) : 0
  const w = Math.max(...[...geo.values()].map(rightOf)) + 48
  const h = Math.max(...branches.map((b) => b.pos)) + 100
  const svg = $('#graph')
  svg.setAttribute('width', w); svg.setAttribute('height', h); svg.setAttribute('viewBox', `0 0 ${w} ${h}`)
  $('#lane-heads').style.height = h + 'px'

  const guides = [...shown.values()].map((g) => `<line x1="0" y1="${g.y}" x2="${w}" y2="${g.y}"/>`).join('')
  const order = [...branches.filter((b) => b.id !== 'main'), byId('main')] // Main zuletzt = oben
  const lanes = order.map((b) => {
    const a = shown.get(b.id), Y = a.y, end = endOf(a)
    let g = `<rect class="hit" x="${a.x0 - 14}" y="${Y - 14}" width="${end - a.x0 + 28}" height="28"/>`
    if (b.parent) g += `<path class="edge" d="${curve(a.sx, shown.get(b.parent).y, a.x0, Y)}"/>`
    // Gemergt: die Linie läuft auf ihrer Etage bis kurz vor das Ziel und biegt erst dort ab
    const bend = a.mx == null ? end : Math.max(end, a.mx - STEP), stop = Math.max(bend, a.tail ?? bend)
    if (stop > a.x0) g += `<line class="spine" x1="${a.x0}" y1="${Y}" x2="${stop}" y2="${Y}"/>`
    if (a.dot) g += `<circle class="node start" cx="${a.x0}" cy="${Y}" r="4"/>`
    if (a.mx != null) g += `<path class="edge" d="${curve(bend, Y, a.mx - 2, a.my)}"/><path class="arrow" d="M${a.mx - 8.5} ${a.my - 4.5} ${a.mx - 3} ${a.my} ${a.mx - 8.5} ${a.my + 4.5}"/>`
    const merges = mergedInto(b)
    a.xs.forEach((X, i) => {
      const r = b.from + i, into = merges.filter((m) => m.mergeRow === r)
      if (b.checkpoint === r) g += `<rect class="checkpoint" data-tip="Checkpoint · Runde ${r}|Zielgruppe und Ton festgelegt" x="${X - 5}" y="${Y - 5}" width="10" height="10" rx="1.5" transform="rotate(45 ${X} ${Y})"/>`
      else if (into.length) g += `<circle class="node merge-commit" data-tip="Merge · Runde ${r}|${esc(into.map((m) => m.name).join(', '))} → ${esc(b.name)}" cx="${X}" cy="${Y}" r="4"/>`
      else g += `<circle class="node" data-tip="${esc(b.name)} · Runde ${r}|${i + 1}. Runde in diesem Branch" cx="${X}" cy="${Y}" r="4"/>`
    })
    if (a.cx != null) { const f = floatOf(b); g += f ? `<path class="spine" d="${curve(end, Y, a.cx + f.x, Y + f.y)}"/>` : `<line class="spine" x1="${end}" y1="${Y}" x2="${a.cx}" y2="${Y}"/>` }
    return `<g class="lane ${laneColorClass(b)}" data-id="${b.id}">${g}</g>`
  }).join('')
  svg.innerHTML = `<g class="guides">${guides}</g>${lanes}`

  reconcileHeads(branches.map((b) => hasCard(b) ? `
    <div class="lane-head bcard ${laneColorClass(b)} ${focusedBranch() === b ? 'is-active' : ''}${cardState(b)}" data-id="${b.id}" style="left:${shown.get(b.id).cx}px; top:${shown.get(b.id).y - 18}px;${floatOf(b) ? ` translate:${floatOf(b).x}px ${floatOf(b).y}px;` : ''}">
      <div class="bcard-task">${esc(b.task || 'Noch keine Nachricht')}</div>
      ${b.notes?.length ? `<ul>${b.notes.slice(0, 2).map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
      <div class="card-ports">
        <button class="card-port" data-port-fork="${b.id}" aria-label="Von ${esc(b.name)} abzweigen" data-title="Abzweigen">${icon('branch')}</button>
      </div>
    </div>` : `
    <div class="lane-head bmini ${b.state}" data-id="${b.id}" style="left:${shown.get(b.id).x0 - 6}px; top:${shown.get(b.id).y + (b.state === 'discarded' ? 12 : -32)}px">${esc(b.name)} · ${b.state === 'merged' ? 'gemergt' : 'verworfen'}</div>`).join(''))
  return shift
}

// Projekt-Stand (state.md) klappt in der linken Leiste auf, nicht als Pane rechts (Lucas, 18.12.2026)
let stateShown = false
function renderSidebar() {
  renderTabs()
  const groups = [['Entscheidung', 'Entscheidungen'], ['Ergebnis', 'Ergebnisse'], ['Daten', 'Daten']]
  $('#side-state').innerHTML = stateShown ? groups.map(([g, h]) => `<section><h3>${h}</h3>${stateEntries.filter((e) => e.kind === g).map((e) => `
    <div class="state-row${e.fresh ? ' is-fresh' : ''}"><span>${e.text}</span><span class="diff-src">${esc(e.src)}</span></div>`).join('')}</section>`).join('') : ''
  $('#open-state').classList.toggle('is-active', stateShown); $('#open-state').setAttribute('aria-expanded', stateShown)
}

// ---------- Panes ----------
const readOnly = (b) => b.state === 'merged' || b.state === 'discarded'
function paneChat(b, i) {
  const p = byId(b.parent)
  const msgs = messages[b.id] || []
  const list = msgs.length ? msgs.map((m) => m.r === 'user'
    ? `<div class="msg user">${m.t}</div>`
    : `<div class="msg claude${m.typing ? ' typing' : ''}">${m.t}${m.chips ? `<div class="results">${m.chips.map(([c, l]) => `<span class="chip ${c}">${l}</span>`).join('')}</div>` : ''}</div>`).join('')
    : (p ? `<div class="empty-pane"><h3>Was willst du in ${esc(b.name)} ausprobieren?</h3><p>Dieser Branch kennt alles aus ${esc(p.name)} bis Runde ${b.fork}. Was du hier entscheidest, kommt erst mit dem Merge zurück.</p></div>`
      : `<div class="empty-pane"><h3>Worum geht es in ${esc(projects[activeProject]?.name || 'diesem Projekt')}?</h3><p>Das ist Main. Was hier feststeht, landet direkt im Projekt-Stand. Für Varianten zweigst du ab.</p></div>`)
  const composer = readOnly(b)
    ? `<div class="readonly-note">${b.state === 'merged' ? `Gemergt in ${esc(mergeTarget(b).name)} · nur lesbar` : 'Verworfen · nur lesbar'}</div>`
    : `<form class="composer composer-line" data-send="${i}" data-id="${b.id}">
        <button class="composer-btn" type="button" data-dummy="Anhänge" aria-label="Anhang hinzufügen" data-title="Anhang hinzufügen">${icon('plus')}</button>
        <textarea rows="1" placeholder="Antworte in ${esc(b.name)} …" aria-label="Nachricht">${esc(drafts[b.id] || '')}</textarea>
        <button class="composer-btn" type="button" data-dummy="Sprachmodus" aria-label="Sprachmodus" data-title="Sprachmodus">${icon('wave')}</button>
        <button class="composer-btn" type="button" data-dummy="Diktieren" aria-label="Diktieren" data-title="Diktieren">${icon('mic')}</button>
        <button class="send" type="submit" aria-label="Senden" data-title="Senden (Enter)" ${drafts[b.id]?.trim() ? '' : 'disabled'}>${icon('arrow-up')}</button></form>
      <div class="composer-foot">
        <button class="foot-btn" type="button" data-foot-fork="${i}" data-title="Neuen Branch von ${esc(b.name)} abzweigen">${icon('branch')}Abzweigen</button>
        ${b.id !== 'main' ? `<button class="foot-btn" type="button" data-foot-merge="${i}" ${isEmptyBranch(b) ? 'aria-disabled="true" data-title="Noch leer, nichts zu mergen"' : `data-title="${esc(b.name)} in einen anderen Chat mergen"`}>${icon('merge')}Mergen</button>` : ''}
        <button class="foot-btn foot-model" type="button" data-dummy="Modellwahl" data-title="Modell und Aufwand">Opus 5.5 <span class="foot-effort">High</span><span class="foot-meter" aria-hidden="true"><span></span></span></button>
      </div>`
  return `
    <header class="titlebar pane-head">
      <div class="titlebar-title"><span class="title">${esc(b.name)}</span><button class="icon-btn chat-switch" data-switch="${i}" aria-haspopup="menu" aria-expanded="false" aria-label="Chat wechseln" data-title="Chat wechseln">${icon('chevron-down')}</button></div>
      <div class="titlebar-actions">${b.state === 'main' ? '' : chipFor(b)}
        ${panes.length > 1 ? `<button class="icon-btn" data-close="${i}" title="Pane schließen">${icon('x')}</button>` : ''}
        <button class="icon-btn" data-split-pick="${i}" aria-haspopup="menu" aria-expanded="false" aria-label="Zweiten Chat daneben öffnen" data-title="Chat daneben öffnen">${icon('split')}</button>
        ${i === panes.length - 1 ? fullBtn() : ''}${hideRight(i)}
      </div>
    </header>
    <div class="messages">${list}</div>
    ${composer}`
}
// Vollbild: der Chat nimmt die ganze Fläche ein, der Baum verschwindet. Nochmal klicken holt ihn zurück.
const fullBtn = () => { const on = $('#window').classList.contains('chat-full'); return `<button class="icon-btn${on ? ' is-on' : ''}" data-full aria-pressed="${on}" aria-label="Chat im Vollbild" data-title="${on ? 'Vollbild beenden' : 'Chat im Vollbild'}">${icon('full')}</button>` }
function toggleFull(force) {
  const w = $('#window'), on = force ?? !w.classList.contains('chat-full')
  w.classList.toggle('chat-full', on); if (on) w.classList.remove('right-closed')
  renderPanes()
}
// Abzweigen und Mergen passieren im Baum: Vollbild vorher beenden, sonst öffnen sich Popover und Auswahl unsichtbar
const showTree = () => { const full = $('#window').classList.contains('chat-full'); if (full) toggleFull(false); return full }
const hideRight = (i) => (i === panes.length - 1 ? `<button class="icon-btn" data-toggle="right" title="Rechte Leiste ausblenden (⌥⌘B)">${icon('sidebar-right')}</button>` : '')
const autosize = (ta) => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 220) + 'px' }
function renderPanes() {
  const host = $('#panes')
  // Fokus, Cursor und Scroll-Lage merken, damit Neuzeichnen beim Tippen oder Lesen nicht stört
  const ae = document.activeElement
  const focusId = ae?.matches?.('.composer textarea') ? ae.form.dataset.id : null
  const caret = focusId ? ae.selectionStart : 0
  const scroll = {}
  host.querySelectorAll('.pane').forEach((el) => {
    const m = el.querySelector('.messages'); if (!m) return
    scroll[el.dataset.bid] = m.scrollHeight - m.scrollTop - m.clientHeight < 24 ? null : m.scrollTop
  })
  host.innerHTML = panes.map((p, i) => `<section class="pane${i === focus ? ' is-focus' : ''}" data-pane="${i}" data-bid="${p.id}">${paneChat(byId(p.id), i)}</section>`).join('')
  host.querySelectorAll('.pane').forEach((el) => { const m = el.querySelector('.messages'); if (m) m.scrollTop = scroll[el.dataset.bid] ?? m.scrollHeight })
  host.querySelectorAll('.composer textarea').forEach((ta) => ta.value && autosize(ta))
  if (focusId) { const ta = host.querySelector(`.composer[data-id="${focusId}"] textarea`); if (ta) { ta.focus(); ta.setSelectionRange(caret, caret) } }
  updateToolbar()
}
function updateToolbar() {
  $('#panes').querySelectorAll('.pane').forEach((el, i) => el.classList.toggle('is-focus', i === focus))
  const f = focusedBranch()
}
const leftW = () => ($('#window').classList.contains('left-closed') ? 0 : 280)
// Drei Chats nebeneinander passen ab 1024 px Fensterbreite (Lucas, 18.12.2026): Wird es eng,
// geben erst der Baum und dann die Panes nach, zuletzt klappt die linke Leiste ein. Mehr als drei nur, wenn alle bequem Platz haben.
const PANE_OK = 360, PANE_SNUG = 300, PANE_TIGHT = 256, TREE_OK = 360, TREE_SNUG = 300, TREE_TIGHT = 240, GRIP = 6
let treeMin = TREE_OK
const maxPanes = () => Math.max(1, Math.floor((innerWidth - leftW() - GRIP - TREE_OK) / PANE_OK), Math.min(3, Math.floor((innerWidth - GRIP - TREE_TIGHT) / PANE_TIGHT)))
function fitPaneWidth() {
  const n = panes.length, room = (tree) => (innerWidth - leftW() - GRIP - tree) / n
  if (n > 1 && leftW() && room(TREE_TIGHT) < PANE_TIGHT) $('#window').classList.add('left-closed')
  treeMin = n === 1 || room(TREE_OK) >= PANE_OK ? TREE_OK : room(TREE_SNUG) >= PANE_SNUG ? TREE_SNUG : TREE_TIGHT
  const w = $('#window').style
  w.setProperty('--pane-min', treeMin + 'px')
  w.setProperty('--chat-w', Math.min(n * room(treeMin), n * 420 + (n === 1 ? 20 : 0)) + 'px')
}
function render() { renderTree(); renderSidebar(); renderPanes(); save() }

function openBranch(id, newPane = false) {
  $('#window').classList.remove('right-closed')
  const target = { type: 'chat', id }
  const existing = panes.findIndex((p) => p.type === 'chat' && p.id === id)
  if (existing >= 0) focus = existing // schon offen: hinspringen statt verdoppeln
  else if (newPane && panes.length < maxPanes()) { panes.push(target); focus = panes.length - 1; fitPaneWidth() }
  else { if (newPane) toast('Kein Platz für einen weiteren Chat: erst einen schließen oder das Fenster breiter ziehen'); panes[focus] = target }
  if (!$('#merge').hidden && draft?.b.id !== id) closeMerge()
  render()
}

// ---------- Toast, Menü, Tooltip ----------
let toastTimer
// action = [Beschriftung, Funktion], z. B. Rückgängig
function toast(text, action) {
  const t = $('#toast')
  t.innerHTML = `<span>${esc(text)}</span>${action ? `<button class="toast-action">${esc(action[0])}</button>` : ''}`
  t.hidden = false
  t.onclick = action ? (e) => { if (e.target.closest('.toast-action')) { t.hidden = true; action[1]() } } : null
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), action ? 5000 : 2600)
}
// items: [Beschriftung, Funktion, gefährlich?] oder '-' für einen Trenner
let menuAnchor = null
function openMenu(anchor, items, align = 'right') {
  const m = $('#menu')
  m.setAttribute('role', 'menu')
  m.innerHTML = items.map((it, k) => it === '-' ? '<div class="menu-sep" role="separator"></div>'
    : `<button class="menu-item${it[2] ? ' danger' : ''}" role="menuitem" data-k="${k}">${it[0]}</button>`).join('')
  m.hidden = false
  closeMenuAnchor(); menuAnchor = anchor; anchor.classList.add('is-on'); anchor.setAttribute('aria-expanded', 'true')
  const r = anchor.getBoundingClientRect()
  const below = r.bottom + 4 + m.offsetHeight <= innerHeight - 8
  m.style.top = (below ? r.bottom + 4 : r.top - 4 - m.offsetHeight) + 'px'
  m.style.left = Math.max(8, Math.min(align === 'left' ? r.left : r.right - m.offsetWidth, innerWidth - m.offsetWidth - 8)) + 'px'
  m.onclick = (e) => { const k = e.target.closest('[data-k]')?.dataset.k; if (k != null) { closeMenu(); items[k][1]() } }
  m.querySelector('.menu-item')?.focus()
}
function closeMenuAnchor() { if (menuAnchor) { menuAnchor.classList.remove('is-on'); menuAnchor.setAttribute('aria-expanded', 'false') } }
function closeMenu(refocus) {
  $('#menu').hidden = true; closeMenuAnchor()
  if (refocus && menuAnchor?.isConnected) menuAnchor.focus()
  menuAnchor = null
}
$('#menu').addEventListener('keydown', (e) => {
  const list = [...$('#menu').querySelectorAll('.menu-item')], i = list.indexOf(document.activeElement)
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); list[(i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length].focus() }
  else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); closeMenu(true) }
})
const closeFork = () => { $('#fork-pop').hidden = true }
const closeOverlays = () => { closeMenu(); closeFork() }

// Bestätigen im Stil der App statt confirm() des Browsers
function confirmDialog({ title, text, ok }) {
  return new Promise((resolve) => {
    const d = $('#dialog'), back = document.activeElement
    $('#dlg-title').textContent = title; $('#dlg-text').textContent = text; $('#dlg-ok').textContent = ok
    d.hidden = false; $('#dlg-ok').focus()
    const done = (v) => { d.hidden = true; d.onclick = d.onkeydown = null; back?.focus?.(); resolve(v) }
    d.onclick = (e) => { if (e.target === d || e.target.closest('#dlg-cancel')) done(false); else if (e.target.closest('#dlg-ok')) done(true) }
    d.onkeydown = (e) => { if (e.key === 'Escape') { e.stopPropagation(); done(false) } }
  })
}

// ---------- Canvas: verschieben, zoomen, Spuren ziehen ----------
const canvas = $('#canvas'), world = $('#world')
// Punktraster als SVG-Muster: bleibt bei jedem Zoom scharf (kein gekachelter CSS-Verlauf mit krummen Kachelgrößen).
// Punkte immer 1 px groß; wird das Raster zu dicht, verdoppelt sich der Abstand.
const dots = $('#dots'), dot = dots.firstElementChild
function drawGrid(x, y, z) {
  if (!(z > 0)) return // sonst verdoppelt die Schleife endlos
  let s = 24 * z; while (s < 12) s *= 2
  const off = 12 * z - s / 2 // Punkte bleiben auf denselben Weltkoordinaten wie vorher
  dots.setAttribute('width', s); dots.setAttribute('height', s)
  dots.setAttribute('x', x + off); dots.setAttribute('y', y + off)
  dot.setAttribute('cx', s / 2); dot.setAttribute('cy', s / 2)
}
function applyView() {
  world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.z})`
  drawGrid(view.x, view.y, view.z)
}
// Kamerafahrt, gleiche Uhr wie der Baum. Wer selbst scrollt, zoomt oder schiebt, übernimmt sofort
let cam = null, stopCam = null
function moveView(to, dur) {
  stopCam?.(); cam = null
  if (!dur) { Object.assign(view, to); applyView(); return }
  cam = { from: { ...view }, to: { ...view, ...to } }
  stopCam = tween(dur, (e, done) => {
    for (const k of ['x', 'y', 'z']) view[k] = mix(cam.from[k], cam.to[k], e)
    if (done) cam = null
    applyView()
  })
}
const holdView = () => { autoFit = false; stopCam?.(); cam = null }
function zoomAt(cx, cy, factor) {
  holdView()
  const r = canvas.getBoundingClientRect()
  const px = cx - r.left, py = cy - r.top
  const z = Math.min(2.5, Math.max(0.3, view.z * factor))
  view.x = px - ((px - view.x) / view.z) * z
  view.y = py - ((py - view.y) / view.z) * z
  view.z = z
  applyView()
}
const zoomCenter = (f) => { const r = canvas.getBoundingClientRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, f) }
function fit({ animate, dur = 320 } = {}) {
  autoFit = true
  const r = canvas.getBoundingClientRect()
  const w = Math.max(...[...geo.values()].map(rightOf)) + 24
  const h = Math.max(...branches.map((b) => b.pos)) + 100
  const sheet = $('#merge').hidden ? 0 : $('#merge').offsetHeight + 8
  const availH = r.height - 56 - sheet - 16
  if (r.width < 120 || availH < 80) return // Fläche verdeckt, z. B. Chat im Vollbild: der ResizeObserver holt es nach, sobald sie wieder da ist
  const z = Math.max(0.1, Math.min(1.4, (r.width - 48) / w, availH / h))
  moveView({ z, x: (r.width - w * z) / 2, y: 56 + Math.max(0, (availH - h * z) / 2) }, animate ? dur : 0)
}
// Hat man die Ansicht selbst gewählt, rückt sie nur so weit, bis die Karte samt Kreis rechts daneben zu sehen ist
function reveal(b, dur) {
  const g = geo.get(b.id), r = canvas.getBoundingClientRect()
  if (autoFit || r.width < 120) return
  const need = (lo, hi, size, from, to) => (hi > size - to ? Math.max(size - to - hi, from - lo) : lo < from ? from - lo : 0)
  const dx = need(view.x + g.cx * view.z, view.x + (g.cx + CARD_W + 44) * view.z, r.width, 24, 24)
  const dy = need(view.y + (g.y - 18) * view.z, view.y + (g.y + 82) * view.z, r.height, 56, 64)
  if (dx || dy) moveView({ x: view.x + dx, y: view.y + dy }, dur)
}
// Fläche ändert die Größe (Leisten, zweite Pane, Fenster): Baum passt sich an, statt hinter Panes zu verschwinden
let lastCanvasW = 0
new ResizeObserver(([e]) => {
  const w = e.contentRect.width; if (!w) return
  if (autoFit) fit()
  else if (lastCanvasW) { view.x += (w - lastCanvasW) / 2; applyView() }
  lastCanvasW = w
}).observe(canvas)

canvas.addEventListener('wheel', (e) => {
  if (e.target.closest('.merge-card, .popover')) return
  e.preventDefault()
  if (e.ctrlKey || e.metaKey) zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002)))
  else { holdView(); view.x -= e.deltaX; view.y -= e.deltaY; applyView() }
}, { passive: false })

// Safari meldet Pinch nicht als ctrl+Scrollen, sondern als Gesten-Events
let gestureScale = 1
canvas.addEventListener('gesturestart', (e) => { e.preventDefault(); gestureScale = 1 })
canvas.addEventListener('gesturechange', (e) => { e.preventDefault(); zoomAt(e.clientX, e.clientY, e.scale / gestureScale); gestureScale = e.scale })

// ---------- Karte auf den Chat ziehen: Split (Lucas, 18.12.2026, Vorbild Claude Desktop) ----------
// Über einer Pane folgt ein Namensschild dem Zeiger, die blaue Fläche zeigt, wo der Chat landet: linke oder rechte Hälfte.
const dropZone = Object.assign(document.createElement('div'), { className: 'drop-zone', innerHTML: '<span></span>' })
const dragChip = Object.assign(document.createElement('div'), { className: 'drag-chip', hidden: true })
document.body.append(dropZone, dragChip)
const overPanes = (x, y) => {
  const w = $('#window').classList; if (w.contains('right-closed') || w.contains('is-empty')) return false
  const r = $('#panes').getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom
}
// Wohin der Chat käme: at = Platz in panes, replace = kein Platz für eine weitere Pane. null, wenn sich nichts ändern würde
function splitAt(x, id) {
  const els = [...$('#panes').querySelectorAll('.pane')], i = els.findIndex((el) => x <= el.getBoundingClientRect().right)
  if (i < 0) return null
  const r = els[i].getBoundingClientRect(), right = x > r.left + r.width / 2, at = i + (right ? 1 : 0)
  const cur = panes.findIndex((p) => p.id === id)
  if (cur < 0 && panes.length >= maxPanes()) return { at: i, replace: true, left: r.left, top: r.top, width: r.width, height: r.height }
  if (cur >= 0 && (at === cur || at === cur + 1)) return null
  return { at, cur, left: r.left + (right ? r.width / 2 : 0), top: r.top, width: r.width / 2, height: r.height }
}
function showSplit(z) {
  if (z) {
    const fresh = !dropZone.classList.contains('is-on')
    if (fresh) dropZone.style.transition = 'none' // nicht von der letzten Stelle herüberfliegen
    for (const k of ['left', 'top', 'width', 'height']) dropZone.style[k] = z[k] + 'px'
    dropZone.firstChild.textContent = z.replace ? 'Hier öffnen' : 'Daneben öffnen'
    if (fresh) { dropZone.offsetWidth; dropZone.style.transition = '' }
  }
  dropZone.classList.toggle('is-on', !!z)
}
function dropSplit(z, id) {
  let at = z.at
  if (z.replace) panes[at] = { type: 'chat', id }
  else {
    const pane = z.cur >= 0 ? panes.splice(z.cur, 1)[0] : { type: 'chat', id }
    if (z.cur >= 0 && z.cur < at) at--
    panes.splice(at, 0, pane)
    fitPaneWidth()
  }
  focus = at
  if (!$('#merge').hidden && draft?.b.id !== id) closeMerge()
  render()
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) $('#panes').children[at]?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' })
}

let drag = null
function endDrag() {
  drag = null; canvas.classList.remove('is-panning'); world.classList.remove('is-dragging')
  showSplit(null); dragChip.hidden = true
}
canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return
  const head = e.target.closest('.lane-head')
  if (head) { drag = { kind: 'lane', b: byId(head.dataset.id), sx: e.clientX, sy: e.clientY, p0: byId(head.dataset.id).pos, l0: byId(head.dataset.id).level, moved: false }; try { canvas.setPointerCapture(e.pointerId) } catch {} return }
  if (e.target.closest('button, input, .merge-card, .popover, .lane')) return
  stopCam?.(); cam = null
  drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, x0: view.x, y0: view.y }
  canvas.classList.add('is-panning'); try { canvas.setPointerCapture(e.pointerId) } catch {}
})
canvas.addEventListener('pointermove', (e) => {
  if (!drag) return
  if (drag.kind === 'pan') { holdView(); view.x = drag.x0 + e.clientX - drag.sx; view.y = drag.y0 + e.clientY - drag.sy; applyView(); return }
  const dy = (e.clientY - drag.sy) / view.z
  if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6) drag.moved = true
  if (!drag.moved) return
  const b = drag.b, over = overPanes(e.clientX, e.clientY)
  canvas.classList.add('is-panning')
  drag.split = over ? splitAt(e.clientX, b.id) : null
  showSplit(drag.split)
  dragChip.hidden = !over && b.id !== 'main' // Main bleibt im Baum stehen, dort zeigt nur das Schild, dass man zieht
  dragChip.textContent = b.name
  dragChip.style.translate = `${e.clientX}px ${e.clientY}px`
  if (b.id === 'main') return
  world.classList.add('is-dragging')
  if (drag.desired == null) { cancelAnimationFrame(settleAnim); drag.p0 = shown.get(b.id).y; settle = null; drag.k = SOFT; drag.home = { side: b.side, prefLevel: b.prefLevel } }
  // Ziel unter dem Zeiger? Dann folgt die Karte ganz, und die Etage bleibt, wo sie ist
  drag.target = hasCard(b) && !over ? cardUnder(e.clientX, e.clientY, b.id) : null
  drag.k += ((drag.target ? 1 : SOFT) - drag.k) * 0.35
  drag.fx = (e.clientX - drag.sx) / view.z
  drag.desired = drag.p0 + dy
  renderTree({ layout: false })
  if (over) { // Ziel ist der Chat, nicht der Baum: Etage wie vor dem Ziehen
    if (drag.lvl != null) { Object.assign(b, drag.home); drag.lvl = null; relayout(280) }
    return
  }
  if (drag.target) return
  // Einrasten beim Ziehen: ab der halben Etagenhöhe gleitet der Branch auf die nächste Etage
  // Wechsel erst ab 60 % der Etagenhöhe (weniger sprunghaft); über Main hinweg erst, wenn die Etage jenseits erreicht ist
  const steps = Math.sign(dy) * Math.floor(Math.abs(dy) / LANE + 0.4)
  let lvl = drag.l0 + steps
  if (lvl === 0) lvl = Math.sign(drag.l0) || b.side
  if (lvl === drag.lvl) return
  drag.lvl = lvl
  if (b.parent === 'main') b.side = Math.sign(lvl)
  b.prefLevel = lvl
  relayout(280)
})
canvas.addEventListener('pointerup', (e) => {
  if (drag?.kind === 'lane' && !drag.moved) openBranch(drag.b.id, e.metaKey)
  else if (drag?.kind === 'lane' && drag.moved) {
    // Etage steht schon fest (beim Ziehen eingerastet). Über einer anderen Karte losgelassen: Merge dorthin
    const b = drag.b, target = drag.target && byId(drag.target), f = floatOf(b), split = drag.split
    endDrag()
    settle = f && { id: b.id, ...f }; settleFloat(b, f)
    if (split) dropSplit(split, b.id)
    else if (target && isEmptyBranch(b)) emptyHint(b)
    else if (target) {
      pulse(target)
      openBranch(b.id); openMerge(b, target)
    } else { save(); if (autoFit) fit({ animate: true }) }
    return
  }
  endDrag()
})

// Bricht System oder Trackpad die Geste ab, kommt kein pointerup: Karte zurückgleiten lassen, nichts hängen lassen
canvas.addEventListener('pointercancel', () => {
  if (!drag) return
  const b = drag.kind === 'lane' && drag.moved ? drag.b : null, f = b && floatOf(b)
  endDrag()
  if (b) { settle = f && { id: b.id, ...f }; settleFloat(b, f); renderTree(); save() }
})

$('#graph').addEventListener('click', (e) => { const lane = e.target.closest('.lane'); if (lane && !swallowClick) openBranch(lane.dataset.id, e.metaKey) })
$('#graph').addEventListener('mouseover', (e) => {
  const el = e.target.closest('[data-tip]'); const tip = $('#tip')
  if (!el) { tip.hidden = true; return }
  const [title, sub] = el.dataset.tip.split('|')
  tip.innerHTML = `<strong>${esc(title)}</strong><span>${esc(sub)}</span>`
  const bb = el.getBBox()
  tip.style.left = HEAD_W + bb.x + bb.width / 2 - 20 + 'px'; tip.style.top = bb.y + bb.height + 8 + 'px'; tip.hidden = false
})
$('#graph').addEventListener('mouseleave', () => ($('#tip').hidden = true))


// ---------- Merge ----------
let draft = null // aktueller Merge-Vorschlag mit Auswahl
function openMerge(src, target) {
  const b = src || focusedBranch(); if (!b || b.id === 'main') return
  if (isEmptyBranch(b)) return emptyHint(b)
  const into = target || byId(b.parent)
  // Ohne vorbereiteten Vorschlag (oder bei anderem Ziel als dem Eltern-Branch): Notizen des Branches als neue Einträge
  const notes = (b.notes || []).filter((n) => !n.startsWith(KNOWS))
  const p = into.id === b.parent && proposals[b.id] ? proposals[b.id]
    : { items: (notes.length ? notes : [b.task || b.name]).map((n) => ({ type: 'new', kind: 'Ergebnis', text: esc(n), src: b.name + ' · Runde ' + tipRow(b) })) }
  draft = { b, into, items: p.items.map((it) => ({ ...it, on: true })), conflict: p.conflict && { ...p.conflict, pick: null } }
  closeOverlays(); renderMerge(); $('#merge').hidden = false
  fit({ animate: true }) // Baum rückt über das Sheet, nichts bleibt verdeckt
  updateToolbar()
}
function closeMerge() {
  if ($('#merge').hidden) return
  $('#merge').hidden = true
  if (autoFit) fit({ animate: true })
  updateToolbar()
}
function renderMerge() {
  const { b, items, conflict } = draft
  const parent = draft.into
  const n = (t) => items.filter((i) => i.type === t).length
  const count = items.filter((i) => i.on).length + (conflict?.pick ? 1 : 0)
  const blocked = conflict && !conflict.pick
  const row = (it, k) => `
    <div class="diff ${it.type}${it.on ? '' : ' is-skipped'}">
      <span class="diff-kind">${it.kind}</span><span class="diff-text">${it.text}</span><span class="diff-src">${esc(it.src)}</span>
      <div class="diff-actions"><button class="icon-btn${it.on ? ' is-on' : ''}" data-item="${k}" data-on="1" title="Übernehmen">${icon('check')}</button><button class="icon-btn${it.on ? '' : ' is-on'}" data-item="${k}" data-on="0" title="Weglassen">${icon('x')}</button></div>
    </div>`
  const pick = (v, label) => `<button role="radio" aria-checked="${conflict.pick === v}" data-pick="${v}">${label}</button>`
  $('#merge').innerHTML = `
    <header class="mc-head">${icon('merge')}
      <div class="mc-title"><strong>Merge-Vorschlag</strong><span>${esc(b.name)} → ${esc(parent.name)}</span></div>
      <div class="mc-counts">${n('new') ? `<span class="chip new">${n('new')} neu</span>` : ''}${n('changed') ? `<span class="chip changed">${n('changed')} geändert</span>` : ''}${conflict ? '<span class="chip conflict">1 Konflikt</span>' : ''}</div>
      <button class="icon-btn" data-merge-close title="Schließen (Esc)">${icon('x')}</button>
    </header>
    <div class="mc-body">${items.map(row).join('')}
      ${conflict ? `<div class="diff conflict"><div class="diff-main">
        <div class="conflict-head"><span class="diff-kind">Konflikt · ${conflict.topic}</span>
          <div class="segmented" role="radiogroup" aria-label="Konflikt lösen">${pick('main', parent.name + ' behalten')}${pick('branch', b.name + ' übernehmen')}${pick('both', 'Beides notieren')}</div></div>
        <div class="conflict-cols">
          <div><span class="side">${esc(parent.name)}</span><strong>${conflict.main}</strong><span class="diff-src">${conflict.mainSrc}</span></div>
          <div><span class="side">${esc(b.name)}</span><strong>${conflict.branch}</strong><span class="diff-src">${conflict.branchSrc}</span></div>
        </div></div></div>` : ''}
    </div>
    <footer class="mc-foot">
      <span class="mc-note">Schreibt ${count} Einträge in <code>state.md</code>${blocked ? ' · erst den Konflikt lösen' : ''}.</span>
      <button class="btn btn-secondary" data-merge-close>Abbrechen</button>
      <button class="btn btn-primary" data-merge-apply ${blocked || !count ? 'disabled' : ''}>Übernehmen (${count})</button>
    </footer>`
}
$('#merge').addEventListener('click', (e) => {
  const t = e.target.closest('button'); if (!t) return
  if (t.dataset.item != null) { draft.items[t.dataset.item].on = t.dataset.on === '1'; renderMerge() }
  else if (t.dataset.pick) { draft.conflict.pick = t.dataset.pick; renderMerge() }
  else if (t.hasAttribute('data-merge-close')) closeMerge()
  else if (t.hasAttribute('data-merge-apply')) applyMerge()
})
const MERGE_MS = 450
function pulse(b) {
  dropPulse = b.id; renderTree({ layout: false })
  setTimeout(() => { if (dropPulse === b.id) { dropPulse = null; renderTree({ layout: false }) } }, 520)
}
function dockCard(card, target, shift) {
  setTimeout(() => byId(target.id) === target && pulse(target), MERGE_MS * 0.6)
  if (!card || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const g = geo.get(target.id), x = parseFloat(card.style.left), y = parseFloat(card.style.top) + shift
  const ghost = card.cloneNode(true)
  ghost.className = 'lane-head bcard is-docking'; ghost.removeAttribute('data-id'); ghost.querySelector('.card-ports')?.remove()
  ghost.style.top = y + 'px'
  world.appendChild(ghost)
  ghost.animate([
    { translate: '0 0', scale: 1, opacity: 1 },
    { opacity: 1, offset: 0.35 },
    { translate: `${g.cx - x}px ${g.y - 18 - y}px`, scale: 0.8, opacity: 0 },
  ], { duration: MERGE_MS, easing: 'cubic-bezier(.215, .61, .355, 1)', fill: 'forwards' })
  setTimeout(() => ghost.remove(), MERGE_MS)
}
function applyMerge() {
  const { b, items, conflict } = draft
  const parent = draft.into
  const fresh = items.filter((i) => i.on).map((i) => ({ kind: i.kind, text: i.text.replace(/<del>.*?<\/del> → /, ''), src: i.src, fresh: true }))
  if (conflict?.pick) {
    const v = { main: conflict.main, branch: conflict.branch, both: `${conflict.branch} (Alternative: ${conflict.main})` }[conflict.pick]
    fresh.push({ kind: 'Daten', text: `${conflict.topic}: ${v}`, src: `${b.name} · Konflikt gelöst`, fresh: true })
  }
  stateEntries.forEach((e) => (e.fresh = false)); stateEntries.push(...fresh)
  if (isEmptyBranch(parent)) parent.notes = [`${b.name} ist gemergt`] // statt des Platzhalters, wie bei „Layout ist gemergt“
  parent.to += 1
  b.state = 'merged'; b.mergeRow = parent.to
  if (parent.id !== b.parent) b.into = parent.id
  delete proposals[b.id]
  // Die Karte gleitet unter ihr Ziel, während die Linie dorthin wächst; am Ende pulsiert das Ziel
  const card = $(`#lane-heads .bcard[data-id="${b.id}"]`)
  $('#merge').hidden = true; updateToolbar()
  const shift = renderTree({ dur: MERGE_MS })
  dockCard(card, parent, shift)
  reveal(parent, MERGE_MS)
  render()
  toast(`${b.name} in ${parent.name} gemergt · ${fresh.length} ${fresh.length === 1 ? 'Eintrag' : 'Einträge'} im Projekt-Stand`)
}

// ---------- Abzweigen ----------
function openFork(anchor) {
  const f = focusedBranch(); if (!f) return
  const pop = $('#fork-pop')
  $('#fork-sub').textContent = `Zweigt ab von ${f.name} bei Runde ${f.to} und kennt alles bis dahin.`
  $('#fork-name').value = freeName('Neuer Branch')
  pop.hidden = false
  // direkt unter dem Button, innerhalb der Fläche
  const b = anchor.getBoundingClientRect(), c = canvas.getBoundingClientRect()
  pop.style.top = Math.min(b.bottom - c.top + 6, c.height - pop.offsetHeight - 8) + 'px'
  pop.style.left = Math.max(8, Math.min(b.left - c.left, c.width - pop.offsetWidth - 8)) + 'px'
  pop.style.right = 'auto'
  $('#fork-name').select()
}
// Seite eines neuen Branches: Unterbranches folgen ihrem Eltern-Branch, direkt von Main geht es auf die leerere Seite
function sideFor(p) {
  if (p.id !== 'main') return p.side || 1
  const up = branches.filter((o) => o.side === -1).length, down = branches.filter((o) => o.side === 1).length
  return up < down ? -1 : 1
}
// Gleichnamige Branches sind im Baum und in „X in Y gemergt“ nicht zu unterscheiden: „Neuer Branch 2“
function freeName(name) {
  let n = name
  for (let k = 2; branches.some((b) => b.name === n); k++) n = `${name} ${k}`
  return n
}
function doFork() {
  const f = focusedBranch(); const name = freeName($('#fork-name').value.trim() || 'Neuer Branch')
  const id = 'b' + branches.length + name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  branches.push({ id, name, parent: f.id, fork: f.to, from: f.to + 1, to: f.to, state: 'open', task: name, notes: [KNOWS + f.name + ' bis Runde ' + f.to], pos: f.pos, side: sideFor(f) })
  messages[id] = []
  closeFork()
  bornId = id; setTimeout(() => { if (bornId === id) { bornId = null; renderTree({ layout: false }) } }, 400)
  openBranch(id) // Baum und Kamera gleiten in relayout
  reveal(byId(id), 320)
  toast(`Branch „${name}“ von ${f.name} abgezweigt`)
}
$('#fork-go').onclick = doFork
$('#fork-name').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') doFork()
  if (e.key === 'Escape') { e.stopPropagation(); closeFork() }
})
$('#fork-pop').addEventListener('click', (e) => { if (e.target.closest('[data-close-pop]')) closeFork() })

// ---------- Panes: Klicks und Senden ----------
$('#panes').addEventListener('pointerdown', (e) => {
  const pane = e.target.closest('[data-pane]'); if (!pane) return
  const i = +pane.dataset.pane
  if (i !== focus && !e.target.closest('button')) { focus = i; renderTree(); renderSidebar(); updateToolbar() }
})
$('#panes').addEventListener('click', (e) => {
  const comp = e.target.closest('.composer')
  if (comp && !e.target.closest('button, textarea')) comp.querySelector('textarea').focus()
  const t = e.target.closest('button'); if (!t) return
  if (t.dataset.dummy) { toast(`${t.dataset.dummy}: im Entwurf nur Attrappe`); return }
  if (t.dataset.footFork != null) { const i = +t.dataset.footFork; focus = i
    const open = () => openFork($(`[data-pane="${i}"] [data-foot-fork]`) || t), wasFull = showTree()
    renderTree(); updateToolbar()
    wasFull ? Promise.allSettled($('#window').getAnimations().map((a) => a.finished)).then(open) : open() // erst aufklappen lassen, dann neben dem Button öffnen
    return }
  if (t.dataset.footMerge != null) { const b = byId(panes[+t.dataset.footMerge].id); if (isEmptyBranch(b)) return emptyHint(b); showTree(); startPick(b); return }
  if (t.dataset.split != null) { const p = panes[+t.dataset.split]; if (panes.length < maxPanes()) { panes.splice(+t.dataset.split + 1, 0, { ...p }); focus = +t.dataset.split + 1; fitPaneWidth(); render() } else toast('Kein Platz für einen weiteren Chat: erst einen schließen oder das Fenster breiter ziehen') }
  else if (t.dataset.close != null) { panes.splice(+t.dataset.close, 1); focus = Math.min(focus, panes.length - 1); fitPaneWidth(); render() }
  else if (t.dataset.switch != null) {
    // Chat wechseln: alle Chats des Projekts, Main zuerst, der offene mit Häkchen
    if (!$('#menu').hidden && menuAnchor === t) return closeMenu()
    const i = +t.dataset.switch, cur = panes[i].id
    const label = (o) => `<span class="switch-check">${o.id === cur ? icon('check') : ''}</span><span class="switch-name">${esc(o.name)}</span>${o.state === 'merged' ? '<span class="switch-state">gemergt</span>' : o.state === 'discarded' ? '<span class="switch-state">verworfen</span>' : ''}`
    const list = [byId('main'), ...branches.filter((o) => o.id !== 'main' && hasCard(o)), ...branches.filter((o) => !hasCard(o))]
    openMenu(t, list.map((o) => [label(o), () => { focus = i; openBranch(o.id) }]), 'left')
    $('#menu').querySelectorAll('.menu-item')[list.findIndex((o) => o.id === cur)]?.focus() // Fokus auf dem offenen Chat
  }
  else if (t.dataset.splitPick != null) {
    // Split: Menü mit allen Chats, die noch nicht offen sind; Auswahl öffnet sich in einer Pane daneben
    if (!$('#menu').hidden && menuAnchor === t) return closeMenu()
    const open = new Set(panes.map((p) => p.id))
    const list = [byId('main'), ...branches.filter((o) => o.id !== 'main' && hasCard(o)), ...branches.filter((o) => !hasCard(o))].filter((o) => !open.has(o.id))
    if (!list.length) return toast('Alle Chats sind schon offen')
    openMenu(t, list.map((o) => [`<span class="switch-name">${esc(o.name)}</span>${o.state === 'merged' ? '<span class="switch-state">gemergt</span>' : o.state === 'discarded' ? '<span class="switch-state">verworfen</span>' : ''}`, () => { focus = +t.dataset.splitPick; openBranch(o.id, true) }]))
  }
  else if (t.dataset.full != null) toggleFull()
})
// Umbenennen direkt im Pane-Kopf: Enter übernimmt, Esc bricht ab
function startRename(i) {
  const b = byId(panes[i]?.id); const span = $(`[data-pane="${i}"] .pane-head .title`); if (!b || !span) return
  const input = Object.assign(document.createElement('input'), { className: 'title-input', value: b.name })
  input.setAttribute('aria-label', 'Name des Branches')
  span.replaceWith(input); input.select()
  let done = false
  const finish = (ok) => {
    if (done) return; done = true
    const n = input.value.trim()
    if (ok && n && n !== b.name) { b.name = n; render() } else renderPanes()
  }
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') finish(true); if (e.key === 'Escape') { e.stopPropagation(); finish(false) } })
  input.addEventListener('blur', () => finish(true))
}
$('#panes').addEventListener('dblclick', (e) => {
  const title = e.target.closest('.pane-head .title'); if (!title) return
  const i = +title.closest('[data-pane]').dataset.pane
  if (panes[i].type === 'chat') startRename(i)
})
// Pane-Breite ändert sich (Leisten, Griff, Projektwechsel): Composer-Höhe neu messen
new ResizeObserver(() => $('#panes').querySelectorAll('.composer textarea').forEach((ta) => ta.value && autosize(ta))).observe($('#panes'))
$('#panes').addEventListener('input', (e) => {
  const ta = e.target; if (!ta.matches('.composer textarea')) return
  drafts[ta.form.dataset.id] = ta.value
  ta.form.querySelector('.send').disabled = !ta.value.trim()
  autosize(ta)
})
$('#panes').addEventListener('submit', (e) => {
  e.preventDefault()
  const form = e.target; const ta = form.querySelector('textarea'); const text = ta.value.trim(); if (!text) return
  const b = byId(panes[+form.dataset.send].id)
  drafts[b.id] = ''
  const list = form.closest('.pane').querySelector('.messages'); list.scrollTop = list.scrollHeight // eigene Nachricht immer sichtbar
  messages[b.id].push(U(text), { r: 'claude', t: '<p>…</p>', typing: true })
  b.notes = ['Zuletzt: ' + (text.length > 34 ? text.slice(0, 33) + '…' : text), ...(b.notes || [])].slice(0, 2)
  b.to += 1
  render()
  const short = text.length > 40 ? text.slice(0, 39) + '…' : text
  if (b.task === b.name || b.task === 'Neues Projekt' || !b.task) b.task = short
  setTimeout(() => {
    messages[b.id].pop()
    const r = mockReply(text, b)
    messages[b.id].push(C(r.html, [[r.type, `${r.kind} · ${r.label}`]]))
    if (b.state !== 'main') {
      const p = proposals[b.id] || (proposals[b.id] = { items: [] })
      p.items.push({ type: r.type, kind: r.kind, text: esc(short), src: `${b.name} · Runde ${b.to}` })
    } else {
      stateEntries.forEach((e) => (e.fresh = false))
      stateEntries.push({ kind: r.kind, text: esc(short), src: `Main · Runde ${b.to}`, fresh: true })
    }
    render()
  }, 900)
})
$('#panes').addEventListener('keydown', (e) => {
  if (e.target.matches('textarea') && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.target.form.requestSubmit() }
})

// Attrappen-Antwort: plausibel, ohne KI. Später ersetzt durch lokales Claude Code
function mockReply(text, b) {
  const q = /\?\s*$/.test(text), lower = text.toLowerCase()
  const kind = /nimm|entscheid|passt|ja,|machen wir|festleg/.test(lower) ? 'Entscheidung' : /\d/.test(text) ? 'Daten' : 'Ergebnis'
  const label = text.split(/\s+/).slice(0, 3).join(' ').replace(/[.,!?:]+$/, '')
  const where = b.state === 'main' ? 'in den Projekt-Stand' : `beim Merge in ${byId(b.parent)?.name || 'Main'}`
  const html = q
    ? `<p>Kurz gesagt: Das hängt davon ab, was in ${esc(b.state === 'main' ? 'Main' : b.name)} schon feststeht. Ich würde mit der einfachsten Variante anfangen und sie im nächsten Schritt prüfen.</p><p>Soll ich das so ${where === 'in den Projekt-Stand' ? 'festhalten' : 'vormerken'}?</p>`
    : kind === 'Entscheidung'
      ? `<p>Notiert. Die Entscheidung geht ${where}.</p>`
      : `<p>Erledigt. Hier ist ein erster Entwurf zu „${esc(label)}“:</p><ol><li>Kern in einem Satz</li><li>Drei Punkte zur Ausarbeitung</li><li>Offene Frage für die nächste Runde</li></ol><p>Das Ergebnis geht ${where}.</p>`
  return { html, kind, label, type: b.state === 'main' ? 'new' : kind === 'Daten' ? 'changed' : 'new' }
}

// ---------- Speichern im Browser ----------
const KEY = 'branch-ai-draft-v1'
let saveTimer = null // gesetzt, solange eine Änderung noch nicht gespeichert ist
function save() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 200) }
function saveNow() {
  clearTimeout(saveTimer); saveTimer = null
  const clean = JSON.parse(JSON.stringify(DATA)); Object.values(clean).forEach((d) => Object.values(d.messages).forEach((list) => list.forEach((m, i) => m.typing && list.splice(i, 1))))
  localStorage.setItem(KEY, JSON.stringify({ DATA: clean, projects, activeProject }))
}
function restore() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY)); if (!s) return
    Object.keys(DATA).forEach((k) => delete DATA[k]); Object.assign(DATA, s.DATA)
    projects.splice(0, projects.length, ...s.projects); activeProject = Math.min(s.activeProject || 0, projects.length - 1)
  } catch { localStorage.removeItem(KEY) }
}
// Nach dem automatischen Neuladen dieselben Chats wieder öffnen
const VIEW_KEY = 'branch-ai-view'
function restoreView() {
  try {
    const v = JSON.parse(sessionStorage.getItem(VIEW_KEY)); sessionStorage.removeItem(VIEW_KEY)
    if (!v || v.activeProject !== activeProject || !v.panes.length || !v.panes.every((p) => byId(p.id))) return
    panes = v.panes; focus = v.focus
    if (v.full) toggleFull(true)
  } catch {}
}
function resetDemo() { localStorage.removeItem(KEY); location.reload() }

// ---------- Neues Projekt: erster Chat ----------
function startProject(name) {
  DATA[name] = {
    open: 'main',
    branches: [{ id: 'main', name: 'Main', parent: null, from: 1, to: 1, state: 'main', checkpoint: 99, pos: 280, task: 'Neues Projekt', notes: ['Noch keine Einträge'] }],
    messages: { main: [] }, stateEntries: [], proposals: {},
  }
  const p = projects.find((x) => x.name === name); if (p) p.full = true
  loadProject(name)
  $('#panes textarea')?.focus()
}
$('#start-chat').onclick = () => startProject(projects[activeProject].name)

// ---------- Projektleiste, Titelleiste, Tastatur ----------
// state.md klappt den Projekt-Stand in der linken Leiste auf und zu
$('#open-state').addEventListener('click', () => { stateShown = !stateShown; renderSidebar() })
document.addEventListener('click', (e) => {
  const soon = e.target.closest('[data-soon]'); if (soon) { e.preventDefault(); toast(soon.dataset.soon || 'Im Draft noch ohne Funktion') }
  if (!e.target.closest('#menu, [data-split-pick], [data-switch]')) closeMenu()
})
// Beim Drücken schließen, nicht beim Klick: Das Popover kann unter dem Zeiger aufgehen, dann zählte schon das Loslassen als Klick daneben
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#fork-pop, [data-foot-fork]')) closeFork() })
const toggleLeft = () => {
  const opened = !$('#window').classList.toggle('left-closed'); fitPaneWidth()
  if (opened && !leftW()) toast('Kein Platz für die linke Leiste: erst einen Chat schließen')
}
const toggleRight = () => { const w = $('#window'); if (w.classList.contains('chat-full')) toggleFull(false); w.classList.toggle('right-closed'); updateToolbar() }
document.addEventListener('click', (e) => { const t = e.target.closest('[data-toggle]'); if (t) (t.dataset.toggle === 'left' ? toggleLeft : toggleRight)() })
// Hell / Dunkel: Icon zeigt, wohin der Klick schaltet; Wahl bleibt gespeichert
// Erscheinungsbild: hell, dunkel oder wie das System. 'system' folgt prefers-color-scheme auch später noch.
const darkQuery = matchMedia('(prefers-color-scheme: dark)')
let modePref = 'light'
function setMode(mode) {
  modePref = mode
  document.documentElement.dataset.mode = mode === 'system' ? (darkQuery.matches ? 'dark' : 'light') : mode
  try { localStorage.setItem('branch-ai-mode', mode) } catch {}
}
darkQuery.addEventListener('change', () => modePref === 'system' && setMode('system'))

// Einstellungen: Seite über der App, links Bereiche, rechts Optionen. Nur Erscheinungsbild und Demo wirken, der Rest ist Attrappe.
let settingsTab = 'general'
const SETTINGS = {
  general: ['Allgemein', 'settings'],
  model: ['Modell', 'monitor'],
  data: ['Daten', 'folder'],
}
const seg = (key, cur, opts) => `<div class="segmented" role="radiogroup" data-set="${key}">${opts.map(([v, l]) => `<button type="button" role="radio" data-val="${v}" aria-checked="${v === cur}">${l}</button>`).join('')}</div>`
const row = (title, sub, control) => `<div class="set-row"><div class="set-text"><div class="set-title">${title}</div>${sub ? `<div class="set-sub">${sub}</div>` : ''}</div>${control}</div>`
function renderSettings() {
  $('#settings-nav').innerHTML = Object.entries(SETTINGS).map(([k, [n, i]]) => `<button class="place${k === settingsTab ? ' is-active' : ''}" data-set-tab="${k}">${icon(i)}<span>${n}</span></button>`).join('')
  $('#settings-heading').textContent = SETTINGS[settingsTab][0]
  $('#settings-body').innerHTML = {
    general: row('Erscheinungsbild', 'System folgt der Einstellung von macOS.', seg('mode', modePref, [['system', 'System'], ['light', 'Hell'], ['dark', 'Dunkel']]))
      + row('Sprache', null, seg('lang', 'de', [['de', 'Deutsch'], ['en', 'English']])),
    model: row('Standardmodell', 'Gilt für neue Chats.', seg('model', 'opus', [['opus', 'Opus 5.5'], ['sonnet', 'Sonnet 5.5'], ['haiku', 'Haiku 5.5']]))
      + row('Aufwand', 'Mehr Aufwand denkt länger nach.', seg('effort', 'high', [['low', 'Niedrig'], ['medium', 'Mittel'], ['high', 'Hoch']])),
    data: row('Demo zurücksetzen', 'Alle Änderungen gehen verloren, die drei Beispielprojekte werden neu geladen.', '<button class="btn btn-secondary danger-text" type="button" data-set-reset>Zurücksetzen …</button>'),
  }[settingsTab]
}
function openSettings() { closeOverlays(); hideTip(); $('#settings').hidden = false; renderSettings(); $('#settings-nav .is-active')?.focus() }
const closeSettings = () => { $('#settings').hidden = true; $('#open-settings').focus() }
$('#open-settings').onclick = openSettings
$('#settings-close').onclick = closeSettings
$('#settings').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) return closeSettings() // Klick neben die Seite schließt
  const tab = e.target.closest('[data-set-tab]'); if (tab) { settingsTab = tab.dataset.setTab; renderSettings(); $('#settings-nav .is-active')?.focus(); return }
  const opt = e.target.closest('[data-val]')
  if (opt) {
    const key = opt.closest('[data-set]').dataset.set
    if (key === 'mode') setMode(opt.dataset.val)
    else { opt.parentElement.querySelectorAll('[data-val]').forEach((b) => b.setAttribute('aria-checked', b === opt)); return toast('Im Entwurf nur Attrappe') }
    return renderSettings()
  }
  if (e.target.closest('[data-set-reset]')) {
    $('#settings').hidden = true
    confirmDialog({ title: 'Demo zurücksetzen?', text: 'Alle Änderungen gehen verloren, die drei Beispielprojekte werden neu geladen.', ok: 'Zurücksetzen' }).then((ok) => ok && resetDemo())
  }
})
document.addEventListener('keydown', (e) => {
  if (!$('#dialog').hidden) return
  if (!$('#finder').hidden) return finderKey(e)
  if (!$('#settings').hidden) { if (e.key === 'Escape') { e.preventDefault(); closeSettings() } return }
  if (e.metaKey && e.key === ',') { e.preventDefault(); return openSettings() }
  if (e.target.matches('input, textarea')) { if (e.key === 'Escape') e.target.blur(); return }
  if (e.metaKey && e.code === 'KeyB') { e.preventDefault(); e.altKey ? toggleRight() : toggleLeft() }
  else if (e.metaKey && e.code === 'KeyO') { e.preventDefault(); openFinder() }
  else if (e.metaKey && e.key === '0') { e.preventDefault(); fit() }
  else if (e.metaKey && (e.key === '=' || e.key === '+')) { e.preventDefault(); zoomCenter(1.2) }
  else if (e.metaKey && e.key === '-') { e.preventDefault(); zoomCenter(1 / 1.2) }
  else if (e.key === 'Escape') { closeOverlays(); closeMerge() }
})

// Pane-Breite ziehen; Doppelklick setzt die Breite zurück
$('#grip').addEventListener('pointerdown', (e) => {
  e.preventDefault()
  const sx = e.clientX, w0 = $('#panes').getBoundingClientRect().width
  document.body.classList.add('is-resizing')
  const move = (m) => $('#window').style.setProperty('--chat-w', Math.min(innerWidth - leftW() - GRIP - treeMin, Math.max((panes.length > 1 ? PANE_TIGHT : PANE_OK) * panes.length, w0 + sx - m.clientX)) + 'px')
  const up = () => { document.body.classList.remove('is-resizing'); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up) }
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up)
})
$('#grip').addEventListener('dblclick', fitPaneWidth)
addEventListener('resize', fitPaneWidth)

// ---------- Tooltips: eigene statt Browser-Titel, 400 ms Verzögerung, Tastenkürzel abgesetzt ----------
const uiTip = Object.assign(document.createElement('div'), { className: 'ui-tip', hidden: true })
uiTip.setAttribute('role', 'tooltip'); document.body.append(uiTip)
let tipTimer, tipEl = null
function hideTip() { clearTimeout(tipTimer); tipEl = null; uiTip.hidden = true }
function showTip(el) {
  if (!el.isConnected || !el.dataset.title) return
  const [, label, key] = el.dataset.title.match(/^(.*?)(?:\s*\(([^()]*(?:⌘|⌥|Enter|Esc)[^()]*)\))?$/)
  uiTip.innerHTML = esc(label) + (key ? `<span class="kbd">${esc(key)}</span>` : '')
  uiTip.hidden = false; uiTip.style.left = uiTip.style.top = '0px' // erst links oben messen, sonst bricht er am Rand um
  const r = el.getBoundingClientRect(), w = uiTip.offsetWidth, h = uiTip.offsetHeight
  const top = r.bottom + 6 + h > innerHeight - 4 ? r.top - h - 6 : r.bottom + 6
  uiTip.style.left = Math.max(4, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 4)) + 'px'
  uiTip.style.top = top + 'px'
}
document.addEventListener('pointerover', (e) => {
  const el = e.target.closest?.('[title], [data-title]')
  if (el === tipEl) return
  hideTip()
  if (!el || e.pointerType === 'touch' || e.buttons || drag) return
  if (el.hasAttribute('title')) {
    el.dataset.title = el.title; el.removeAttribute('title')
    if (!el.hasAttribute('aria-label') && !el.textContent.trim()) el.setAttribute('aria-label', el.dataset.title)
  }
  tipEl = el; tipTimer = setTimeout(() => showTip(el), 400)
})
document.addEventListener('pointerout', (e) => { if (!e.relatedTarget) hideTip() })
addEventListener('pointerdown', hideTip, true)
addEventListener('keydown', hideTip, true)
addEventListener('wheel', hideTip, { capture: true, passive: true })

// ---------- Projekte als Tabs ----------
const projects = Object.keys(DATA).map((name) => ({ name, full: true }))
let activeProject = 0
function renderTabs() {
  $('#tabs').innerHTML = projects.map((p, k) => `
    <div class="tab${k === activeProject ? ' is-active' : ''}" role="tab" aria-selected="${k === activeProject}" data-tab="${k}" title="${esc(p.name)}"><span class="tab-name">${esc(p.name)}</span>
      <button class="tab-close" data-tab-close="${k}" title="Projekt schließen">${icon('x')}</button></div>`).join('')
  const p = projects[activeProject]
  $('#window').classList.toggle('is-empty', !p.full)
  document.body.classList.toggle('is-empty-project', !p.full)
  $('#empty-project').hidden = !!p.full
  $('#empty-name').textContent = p.name
  document.title = `${p.name} · Branch AI`
}
function activateProject(k) {
  save()
  const changed = k !== activeProject; activeProject = k; closeOverlays(); $('#merge').hidden = true; updateToolbar()
  if (!projects[k].full) showTree() // „Ersten Chat starten“ steht auf der Baumfläche, im Vollbild wäre es unsichtbar
  if (changed && projects[k].full) loadProject(projects[k].name); else renderTabs()
}
$('#tabs').addEventListener('click', (e) => {
  const close = e.target.closest('[data-tab-close]')
  if (close) {
    if (projects.length === 1) return toast('Ein Projekt bleibt immer offen')
    const k = +close.dataset.tabClose
    projects.splice(k, 1)
    if (k === activeProject) { activeProject = -1; return activateProject(Math.max(0, k - 1)) }
    if (activeProject > k) activeProject--
    return renderTabs()
  }
  const tab = e.target.closest('[data-tab]'); if (tab) activateProject(+tab.dataset.tab)
})

// ---------- Finder: Ordner öffnen oder anlegen ----------
const fs = {
  'Schreibtisch': [['Entwürfe', 'Heute, 09:12'], ['Screenshots', 'Gestern, 18:40']],
  'Dokumente': [['Projekte', 'Heute, 10:03'], ['Uni', '28.11.2026'], ['Rechnungen', '14.11.2026']],
  'Dokumente/Projekte': [['Café-Landingpage', 'Heute, 10:03'], ['Bachelorarbeit', 'Gestern, 21:15'], ['Portfolio 2027', '02.12.2026'], ['Werkstatt-Website', '24.11.2026'], ['Umzug 2027', '19.11.2026']],
  'Dokumente/Uni': [['Ergonomie', '27.11.2026'], ['Designfabrik', '26.11.2026']],
  'Downloads': [['Moodboard-Export', '01.12.2026']],
  'iCloud Drive': [['Notizen', '30.11.2026'], ['Fotos Café', '29.11.2026']],
}
const places = [['Schreibtisch', 'monitor'], ['Dokumente', 'folder'], ['Downloads', 'download'], ['iCloud Drive', 'cloud']]
let fPath = 'Dokumente/Projekte', fSel = null
function renderFinder() {
  const root = fPath.split('/')[0]
  $('#finder-places').innerHTML = places.map(([n, i]) => `<button class="place${n === root ? ' is-active' : ''}" data-place="${n}">${icon(i)}<span>${n}</span></button>`).join('')
  $('#finder-path').innerHTML = fPath.split('/').map((p) => `<span>${esc(p)}</span>`).join(icon('chevron-right'))
  $('#finder-back').disabled = !fPath.includes('/')
  const items = fs[fPath] || []
  $('#finder-list').innerHTML = items.length ? items.map(([n, d]) => {
    return `<button class="frow${fSel === n ? ' is-selected' : ''}" data-f="${esc(n)}"><span class="fname">${icon('folder')}<b>${esc(n)}</b></span></button>`
  }).join('') : '<div class="finder-empty">Ordner ist leer</div>'
}
function openFinder() { closeOverlays(); fSel = null; $('#finder').hidden = false; renderFinder() }
const closeFinder = () => ($('#finder').hidden = true)
function finderOpen() {
  const name = fSel || fPath.split('/').pop()
  const k = projects.findIndex((p) => p.name === name)
  closeFinder()
  if (k >= 0) return activateProject(k)
  projects.push({ name, full: !!DATA[name] }); activateProject(projects.length - 1)
  toast(`„${name}“ als Projekt geöffnet`)
}
function finderNew() {
  const items = fs[fPath] || (fs[fPath] = [])
  const row = document.createElement('div'); row.className = 'frow is-selected'
  row.innerHTML = `<span class="fname">${icon('folder')}<input value="Neuer Ordner" aria-label="Ordnername"></span>`
  $('#finder-list').querySelector('.finder-empty')?.remove()
  $('#finder-list').prepend(row)
  const input = row.querySelector('input'); input.select()
  let done = false
  const commit = () => {
    if (done || !row.isConnected) return
    done = true
    let name = input.value.trim() || 'Neuer Ordner', n = 2
    while (items.some(([x]) => x === name)) name = `${input.value.trim() || 'Neuer Ordner'} ${n++}`
    items.unshift([name, 'Jetzt']); fSel = name; renderFinder()
  }
  input.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') commit(); if (e.key === 'Escape') renderFinder() })
  input.addEventListener('blur', commit)
}
function finderKey(e) {
  if (e.key === 'Escape') closeFinder()
  else if (e.key === 'Enter' && !e.target.matches('input')) finderOpen()
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    const names = (fs[fPath] || []).map(([n]) => n); if (!names.length) return
    const i = names.indexOf(fSel), d = e.key === 'ArrowDown' ? 1 : -1
    fSel = names[i < 0 ? (d > 0 ? 0 : names.length - 1) : Math.max(0, Math.min(names.length - 1, i + d))]
    renderFinder(); $('#finder-list .is-selected')?.scrollIntoView({ block: 'nearest' })
  }
}
$('#open-project').onclick = openFinder
$('#finder-cancel').onclick = closeFinder
$('#finder-open').onclick = finderOpen
$('#finder-new').onclick = finderNew
$('#finder-back').onclick = () => { fSel = fPath.split('/').pop(); fPath = fPath.split('/').slice(0, -1).join('/'); renderFinder() }
$('#finder').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) return closeFinder()
  const pl = e.target.closest('[data-place]'); if (pl) { fPath = pl.dataset.place; fSel = null; return renderFinder() }
  const row = e.target.closest('[data-f]'); if (row) { fSel = row.dataset.f; renderFinder() }
})
$('#finder').addEventListener('dblclick', (e) => {
  const row = e.target.closest('[data-f]'); if (!row) return
  fPath += '/' + row.dataset.f; fSel = null; renderFinder()
})

// ---------- Start ----------
let storedMode = null; try { storedMode = localStorage.getItem('branch-ai-mode') } catch {}
setMode(location.hash.includes('dark') ? 'dark' : storedMode || 'light')
restore()
if (projects[activeProject]?.full && DATA[projects[activeProject].name]) loadProject(projects[activeProject].name)
restoreView()
fitPaneWidth(); render(); renderTabs(); applyView()
if (location.hash.includes('merge')) openMerge()

// ---------- Neue Version: lädt sich selbst neu, sobald man zum Tab zurückkehrt (Lucas, 18.12.2026) ----------
// Maßgeblich ist die Nummer ?v= in index.html. Offene Chats und Vollbild bleiben, Angefangenes wird nie verworfen.
const versionIn = (html) => html.match(/app\.js\?v=(\d+)/)?.[1]
const VERSION = versionIn(document.documentElement.innerHTML)
const isBusy = () => drag || picking || !$('#merge').hidden || !$('#fork-pop').hidden || !$('#finder').hidden || $('.title-input')
  || Object.values(drafts).some((d) => d?.trim()) || Object.values(messages).some((list) => list.some((m) => m.typing))
function reloadNow() {
  if (saveTimer) saveNow() // nur Ungespeichertes: ein alter Tab soll den Stand eines neueren nicht überschreiben
  sessionStorage.setItem(VIEW_KEY, JSON.stringify({ activeProject, panes, focus, full: $('#window').classList.contains('chat-full') }))
  location.reload()
}
let checking = false
async function checkVersion() {
  if (checking || document.hidden) return
  checking = true
  try {
    const next = versionIn(await (await fetch(location.pathname, { cache: 'no-store' })).text())
    if (next && next !== VERSION && sessionStorage.getItem(VIEW_KEY + '-v') !== next) {
      if (isBusy()) toast('Neue Version verfügbar', ['Neu laden', reloadNow])
      else { sessionStorage.setItem(VIEW_KEY + '-v', next); reloadNow() } // je Version nur einmal, sonst droht eine Schleife
    }
  } catch {} // offline oder Server aus: einfach weiterarbeiten
  checking = false
}
addEventListener('focus', checkVersion)
document.addEventListener('visibilitychange', checkVersion)

// Label eines gemergten oder verworfenen Branches erscheint, solange seine Linie gehovert wird
$('#graph').addEventListener('mouseover', (e) => {
  const id = e.target.closest('.lane')?.dataset.id
  document.querySelectorAll('.bmini').forEach((el) => el.classList.toggle('is-hover', el.dataset.id === id))
})
$('#graph').addEventListener('mouseleave', () => document.querySelectorAll('.bmini.is-hover').forEach((el) => el.classList.remove('is-hover')))

// Safari startet beim Ziehen trotz user-select manchmal eine Markierung: Markieren außerhalb von Eingabefeldern ganz unterbinden
const editable = (el) => el?.closest?.('input, textarea, [contenteditable="true"]')
document.addEventListener('selectstart', (e) => { if (!editable(e.target)) e.preventDefault() })
canvas.addEventListener('mousedown', (e) => { if (!editable(e.target)) e.preventDefault() })

// ---------- Karten-Ports und Merge-Auswahl (Lucas, 18.12.2026) ----------
// Hover über eine Karte zeigt rechts einen Kreis zum Abzweigen. Gemergt wird per Ziehen auf eine andere Karte (Lucas, 18.12.2026).
// Mergen unter dem Eingabefeld dunkelt die Fläche ab, nur die offenen Chats bleiben hell und lassen sich als Ziel anklicken. Klick daneben oder Esc bricht ab.
let swallowClick = false // der Klick, der die Auswahl abbricht, soll keine Linie darunter öffnen
function startPick(src) {
  if (isEmptyBranch(src)) return emptyHint(src)
  closeOverlays(); closeMerge()
  picking = src
  canvas.classList.add('is-picking')
  renderTree({ layout: false })
}
function endPick() {
  if (!picking) return
  picking = null
  canvas.classList.remove('is-picking')
  renderTree({ layout: false })
}
document.addEventListener('pointerdown', (e) => {
  swallowClick = false
  if (e.button !== 0) return
  const port = e.target.closest(".card-port")
  if (picking) {
    const card = e.target.closest('.bcard.is-target')
    const src = picking
    endPick()
    if (card && !port) { e.preventDefault(); e.stopPropagation(); openBranch(src.id); openMerge(src, byId(card.dataset.id)) }
    else if (canvas.contains(e.target)) { swallowClick = true; e.preventDefault(); e.stopPropagation() } // Klick daneben: nur abbrechen
    return
  }
  if (!port) return
  e.preventDefault(); e.stopPropagation() // kein Ziehen der Karte
  if (port.dataset.portFork) {
    // Lage vor dem Neuzeichnen merken: Popover erscheint rechts neben dem Kreis
    const r = port.getBoundingClientRect()
    openBranch(port.dataset.portFork)
    openFork({ getBoundingClientRect: () => ({ left: r.right + 8, bottom: r.top - 6 }) })
  }
}, true)
document.addEventListener('keydown', (e) => { if (picking && e.key === 'Escape') { e.stopPropagation(); endPick() } }, true)
