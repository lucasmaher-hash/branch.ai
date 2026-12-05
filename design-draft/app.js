// Branch AI · interaktiver Design-Draft. Alles ist Attrappe: keine KI, kein Speichern.
const $ = (s, el = document) => el.querySelector(s)
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const icon = (id) => `<svg class="icon"><use href="#i-${id}"/></svg>`

// ---------- Daten ----------
// Waagerecht: Zeit läuft nach rechts (t), jeder Branch ist eine Zeile (pos = senkrechte Lage)
const LANE = 120, STEP = 44, T0 = 24, HEAD_W = 0, CARD_GAP = 14, CARD_W = 232
const t = (r) => T0 + r * STEP

// state: main · open · conflict · merged · discarded   ·   pending = Einträge aus dem Eltern-Branch, die noch fehlen
const branches = [
  { id: 'main', name: 'Main', parent: null, from: 1, to: 7, state: 'main', checkpoint: 4, pos: 280, task: 'Seitenstruktur abstimmen', notes: ['Zielgruppe und Ton stehen', 'Farbschema ist gemergt'] },
  { id: 'farbschema', name: 'Farbschema', parent: 'main', fork: 2, from: 3, to: 5, state: 'merged', mergeRow: 6, pos: 200 },
  { id: 'texte', name: 'Texte', parent: 'main', fork: 3, from: 4, to: 7, state: 'open', pending: 2, pos: 400, task: 'Headline und Footer', notes: ['Headline: „Guter Kaffee, ohne Eile.“', 'Offen: Öffnungszeiten'] },
  { id: 'slogan', name: 'Slogan-Ideen', parent: 'texte', fork: 5, from: 6, to: 7, state: 'discarded', pos: 520 },
  { id: 'preise', name: 'Preise', parent: 'main', fork: 6, from: 7, to: 8, state: 'conflict', pos: 160, task: 'Preisliste erstellen', notes: ['14 Getränke, 6 Kuchen', 'Cappuccino 3,50 € statt 3,20 €?'] },
]
const byId = (id) => branches.find((b) => b.id === id)

const U = (t) => ({ r: 'user', t: esc(t) })
const C = (t, chips) => ({ r: 'claude', t, chips })
const messages = {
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

const stateEntries = [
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

const proposals = {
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

// ---------- Ansicht ----------
const view = { x: 24, y: 40, z: 1 }
let panes = [{ type: 'chat', id: 'texte' }]
let focus = 0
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
  if (b.pending) out.push('<span class="chip stale">veraltet</span>')
  if (b.state === 'open' && !b.pending) out.push('<span class="chip plain open">offen</span>')
  return out.join('')
}
const hasCard = (b) => !['merged', 'discarded'].includes(b.state)
const tipRow = (b) => Math.max(b.from, b.to)
const mergeRowsInto = (b) => branches.filter((m) => m.state === 'merged' && m.parent === b.id).map((m) => m.mergeRow)
const curve = (x1, y1, x2, y2) => { const k = Math.max(24, (x2 - x1) * 0.8); return `M${x1} ${y1} C${x1 + k} ${y1} ${x2 - k} ${y2} ${x2} ${y2}` }

function renderTree() {
  const maxRow = Math.max(...branches.map((b) => Math.max(b.to, b.from, b.mergeRow ?? 0)))
  const w = Math.max(...branches.map((b) => t(tipRow(b)) + CARD_GAP + CARD_W)) + 48
  const h = Math.max(...branches.map((b) => b.pos)) + 100
  const svg = $('#graph')
  svg.setAttribute('width', w); svg.setAttribute('height', h); svg.setAttribute('viewBox', `0 0 ${w} ${h}`)
  $('#lane-heads').style.height = h + 'px'

  const guides = branches.map((b) => `<line x1="0" y1="${b.pos}" x2="${w}" y2="${b.pos}"/>`).join('')
  const order = [...branches.filter((b) => b.id !== 'main'), byId('main')] // Main zuletzt = oben
  const lanes = order.map((b) => {
    const p = byId(b.parent)
    const Y = b.pos
    const rounds = b.to - b.from + 1
    let g = `<rect class="hit" x="${t(b.from) - 14}" y="${Y - 14}" width="${Math.max(28, t(b.to) - t(b.from) + 28)}" height="28"/>`
    if (p) { const fromTip = hasCard(p) && b.fork >= tipRow(p); const sx = fromTip ? t(tipRow(p)) + CARD_GAP + CARD_W : t(b.fork); g += `<path class="edge" d="${curve(sx, p.pos, Math.max(t(b.from), sx + 48), Y)}"/>` }
    if (b.id === 'main') g += `<line class="spine" x1="${t(0)}" y1="${Y}" x2="${t(b.to)}" y2="${Y}"/><circle class="node start" cx="${t(0)}" cy="${Y}" r="4"/>`
    else if (rounds > 1) g += `<line class="spine" x1="${t(b.from)}" y1="${Y}" x2="${t(b.to)}" y2="${Y}"/>`
    if (b.state === 'merged') {
      const tg = byId(b.parent), mx = t(b.mergeRow)
      g += `<path class="edge" d="${curve(t(b.to), Y, mx - 2, tg.pos)}"/><path class="arrow" d="M${mx - 8.5} ${tg.pos - 4.5} ${mx - 3} ${tg.pos} ${mx - 8.5} ${tg.pos + 4.5}"/>`
    }
    const merges = mergeRowsInto(b)
    for (let r = b.from; r <= b.to; r++) {
      const X = t(r)
      const isHead = r === b.to && !['merged', 'discarded'].includes(b.state)
      if (b.checkpoint === r) g += `<rect class="checkpoint" data-tip="Checkpoint · Runde ${r}|Zielgruppe und Ton festgelegt" x="${X - 5}" y="${Y - 5}" width="10" height="10" rx="1.5" transform="rotate(45 ${X} ${Y})"/>`
      else if (merges.includes(r)) g += `<circle class="node merge-commit" data-tip="Merge · Runde ${r}|${branches.filter((m) => m.mergeRow === r && m.parent === b.id).map((m) => m.name).join(', ')} → ${b.name}" cx="${X}" cy="${Y}" r="4"/>`
      else if (isHead && !hasCard(b)) g += `<circle class="head" cx="${X}" cy="${Y}" r="6"/>${focusedBranch() === b ? `<circle class="halo" cx="${X}" cy="${Y}" r="10"/>` : ''}`
      else g += `<circle class="node" data-tip="${esc(b.name)} · Runde ${r}|${r - b.from + 1}. Runde in diesem Branch" cx="${X}" cy="${Y}" r="4"/>`
    }
    if (hasCard(b)) g += `<line class="spine" x1="${t(Math.max(b.from, b.to)) - (rounds < 1 ? 0 : 0)}" y1="${Y}" x2="${t(Math.max(b.from, b.to)) + CARD_GAP}" y2="${Y}"/>`
    if (rounds < 1 && !hasCard(b)) g += `<circle class="node pending" cx="${t(b.from)}" cy="${Y}" r="6"/>`
    if (b.state === 'discarded') { const X = t(b.to) + 24; g += `<path class="end-x" d="M${X - 4} ${Y - 4} ${X + 4} ${Y + 4}M${X + 4} ${Y - 4} ${X - 4} ${Y + 4}"/>` }
    return `<g class="lane ${laneColorClass(b)}" data-id="${b.id}">${g}</g>`
  }).join('')
  svg.innerHTML = `<g class="guides">${guides}</g>${lanes}`

  $('#lane-heads').innerHTML = branches.map((b) => hasCard(b) ? `
    <div class="lane-head bcard ${laneColorClass(b)} ${focusedBranch() === b ? 'is-active' : ''}" data-id="${b.id}" style="left:${t(tipRow(b)) + CARD_GAP}px; top:${b.pos - 26}px" title="Klick: öffnen · Ziehen: verschieben">
      <i class="port in"></i><i class="port out"></i>
      <div class="bcard-head"><span class="bcard-branch"><span class="dot ${laneColorClass(b).split(' ')[0]}"></span>${esc(b.name)}</span><span class="lane-chips">${b.state === 'main' ? '' : chipFor(b)}</span></div>
      <div class="bcard-task">${esc(b.task || 'Noch keine Nachricht')}</div>
      ${b.notes?.length ? `<ul>${b.notes.slice(0, 2).map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
    </div>` : `
    <div class="lane-head bmini ${b.state}" data-id="${b.id}" style="left:${t(b.from) - 6}px; top:${b.pos + (b.state === 'discarded' ? 12 : -32)}px" title="Klick: öffnen · Ziehen: verschieben">${esc(b.name)} · ${b.state === 'merged' ? 'gemergt' : 'verworfen'}</div>`).join('')
}

function renderSidebar() {
  const depth = (b) => (b.parent ? depth(byId(b.parent)) + 1 : 0)
  const ordered = []
  const walk = (id) => branches.filter((b) => b.parent === id).forEach((b) => { ordered.push(b); walk(b.id) })
  ordered.push(byId('main')); walk('main')
  $('#sb-branches').innerHTML = ordered.map((b) => {
    const cls = laneColorClass(b).split(' ')[0]
    const chip = chipFor(b).replace(/class="chip /g, 'class="chip plain label ')
    return `<a class="sb-row ${focusedBranch() === b ? 'is-selected' : ''}" href="#" data-open="${b.id}" title="${esc(b.name)} (⌘-Klick: neue Pane)" style="padding-left:calc(var(--pad-md) + ${Math.max(0, depth(b) - 1) * 18}px)">
      <span class="dot ${cls}"></span><span class="label">${esc(b.name)}</span>${b.state === 'main' ? '' : chip}</a>`
  }).join('')
  $('#branch-count').textContent = branches.length
  $('#state-count').textContent = stateEntries.length + ' Einträge'
  $('#sb-state').classList.toggle('is-selected', panes[focus]?.type === 'state')
  const open = branches.filter((b) => b.state !== 'merged' && b.state !== 'discarded').length
  $('#crumb').textContent = `${branches.length} Branches · ${open} offen`
}

// ---------- Panes ----------
const readOnly = (b) => b.state === 'merged' || b.state === 'discarded'
function paneChat(b, i) {
  const p = byId(b.parent)
  const crumb = p ? `von ${p.name} · Runde ${b.fork}` : `${b.to} Runden · Checkpoint bei Runde ${b.checkpoint}`
  const msgs = messages[b.id] || []
  const list = msgs.length ? msgs.map((m) => m.r === 'user'
    ? `<div class="msg user">${m.t}</div>`
    : `<div class="msg claude${m.typing ? ' typing' : ''}">${m.t}${m.chips ? `<div class="results">${m.chips.map(([c, l]) => `<span class="chip ${c}">${l}</span>`).join('')}</div>` : ''}</div>`).join('')
    : `<div class="empty-pane"><h3>Was willst du in ${esc(b.name)} ausprobieren?</h3><p>Dieser Branch kennt alles aus ${esc(p?.name || 'Main')} bis Runde ${b.fork}. Was du hier entscheidest, kommt erst mit dem Merge zurück.</p></div>`
  const note = p ? `<div class="fork-note">${icon('branch')}Abgezweigt von ${esc(p.name)} bei Runde ${b.fork}</div>` : ''
  const composer = readOnly(b)
    ? `<div class="readonly-note">${b.state === 'merged' ? `Gemergt in ${esc(p.name)} · nur lesbar` : 'Verworfen · nur lesbar'}</div>`
    : `<form class="composer" data-send="${i}"><textarea rows="2" placeholder="Antworte in ${esc(b.name)} …" aria-label="Nachricht"></textarea>
        <div class="composer-bar"><button class="icon-btn" type="button" data-soon title="Datei anhängen">${icon('paperclip')}</button>
        <span class="model">Claude Code · lokal</span><button class="send" type="submit" title="Senden (Enter)">${icon('arrow-up')}</button></div></form>`
  return `
    <header class="titlebar pane-head">
      <span class="dot ${laneColorClass(b).split(' ')[0]}"></span>
      <div class="titlebar-title"><span class="title">${esc(b.name)}</span><span class="crumb">${crumb}</span></div>
      <div class="titlebar-actions">${b.state === 'main' ? '' : chipFor(b)}
        <button class="icon-btn" data-split="${i}" title="In neuer Pane öffnen">${icon('split')}</button>
        <button class="icon-btn" data-menu="${i}" title="Mehr">${icon('more')}</button>
        ${panes.length > 1 ? `<button class="icon-btn" data-close="${i}" title="Pane schließen">${icon('x')}</button>` : ''}
      </div>
    </header>
    ${b.pending ? `<div class="push-hint" role="status"><span>${esc(p?.name || 'Main')} hat <strong>${b.pending} neue Einträge</strong> seit dem Abzweig</span><button class="btn btn-ghost" data-pull="${b.id}">Übernehmen</button></div>` : ''}
    <div class="messages">${note}${list}</div>
    ${composer}`
}
function paneState(i) {
  const groups = ['Entscheidung', 'Ergebnis', 'Daten']
  return `
    <header class="titlebar pane-head">
      ${icon('doc')}
      <div class="titlebar-title"><span class="title">Projekt-Stand</span><span class="crumb">state.md · ${stateEntries.length} Einträge</span></div>
      <div class="titlebar-actions">${panes.length > 1 ? `<button class="icon-btn" data-close="${i}" title="Pane schließen">${icon('x')}</button>` : ''}</div>
    </header>
    <div class="state-list">
      ${groups.map((g) => `<section><h3>${{ Entscheidung: 'Entscheidungen', Ergebnis: 'Ergebnisse', Daten: 'Daten' }[g]}</h3>${stateEntries.filter((e) => e.kind === g).map((e) => `
        <div class="state-row${e.fresh ? ' is-fresh' : ''}"><span>${e.text}</span><span class="diff-src">${esc(e.src)}</span></div>`).join('')}</section>`).join('')}
    </div>`
}
function renderPanes() {
  $('#panes').innerHTML = panes.map((p, i) => `<section class="pane${i === focus ? ' is-focus' : ''}" data-pane="${i}">${p.type === 'state' ? paneState(i) : paneChat(byId(p.id), i)}</section>`).join('')
  $('#panes').querySelectorAll('.messages').forEach((m) => (m.scrollTop = m.scrollHeight))
  updateToolbar()
}
function updateToolbar() {
  $('#panes').querySelectorAll('.pane').forEach((el, i) => el.classList.toggle('is-focus', i === focus))
  const f = focusedBranch()
  const mergeBtn = $('#btn-merge')
  mergeBtn.disabled = !f || !proposals[f.id] || readOnly(f)
  mergeBtn.querySelector('span').textContent = f && f.state !== 'main' ? `${f.name} mergen` : 'Mergen'
  $('#btn-fork').disabled = !f || readOnly(f)
}
const maxPanes = () => Math.max(1, Math.floor((innerWidth - ($('#window').classList.contains('sidebar-closed') ? 48 : 280) - 6 - 360) / 360))
function fitPaneWidth() {
  const sidebar = $('#window').classList.contains('sidebar-closed') ? 48 : 280
  const free = innerWidth - sidebar - 6 - 360
  $('#window').style.setProperty('--chat-w', Math.min(free, panes.length * 420 + (panes.length === 1 ? 20 : 0)) + 'px')
}
function render() { renderTree(); renderSidebar(); renderPanes() }

function openBranch(id, newPane = false) {
  const target = { type: 'chat', id }
  const existing = panes.findIndex((p) => p.type === 'chat' && p.id === id)
  if (existing >= 0 && !newPane) focus = existing
  else if (newPane && panes.length < maxPanes()) { panes.push(target); focus = panes.length - 1; fitPaneWidth() }
  else panes[focus] = target
  render()
}
function openState() {
  const i = panes.findIndex((p) => p.type === 'state')
  if (i >= 0) focus = i
  else if (panes.length < maxPanes()) { panes.push({ type: 'state' }); focus = panes.length - 1; fitPaneWidth() }
  else panes[focus] = { type: 'state' }
  render()
}

// ---------- Toast, Menü, Tooltip ----------
let toastTimer
function toast(text) {
  const t = $('#toast'); t.textContent = text; t.hidden = false
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), 2600)
}
function openMenu(anchor, items) {
  const m = $('#menu')
  m.innerHTML = items.map(([label, fn, danger], k) => `<button class="menu-item${danger ? ' danger' : ''}" data-k="${k}">${label}</button>`).join('')
  m.hidden = false
  const r = anchor.getBoundingClientRect()
  m.style.top = r.bottom + 4 + 'px'; m.style.left = Math.min(r.right - 200, innerWidth - 208) + 'px'
  m.onclick = (e) => { const k = e.target.closest('[data-k]')?.dataset.k; if (k != null) { m.hidden = true; items[k][1]() } }
}
const closeOverlays = () => { $('#menu').hidden = true; $('#fork-pop').hidden = true }

// ---------- Canvas: verschieben, zoomen, Spuren ziehen ----------
const canvas = $('#canvas'), world = $('#world')
function applyView() {
  world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.z})`
  canvas.style.backgroundSize = `${24 * view.z}px ${24 * view.z}px`
  canvas.style.backgroundPosition = `${view.x}px ${view.y}px`
  $('#zoom-value').textContent = Math.round(view.z * 100) + ' %'
}
function zoomAt(cx, cy, factor) {
  const r = canvas.getBoundingClientRect()
  const px = cx - r.left, py = cy - r.top
  const z = Math.min(2.5, Math.max(0.3, view.z * factor))
  view.x = px - ((px - view.x) / view.z) * z
  view.y = py - ((py - view.y) / view.z) * z
  view.z = z
  applyView()
}
const zoomCenter = (f) => { const r = canvas.getBoundingClientRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, f) }
function fit() {
  const r = canvas.getBoundingClientRect()
  const w = Math.max(...branches.map((b) => t(tipRow(b)) + CARD_GAP + CARD_W)) + 24
  const h = Math.max(...branches.map((b) => b.pos)) + 100
  const sheet = $('#merge').hidden ? 0 : $('#merge').offsetHeight + 8
  const availH = r.height - 56 - sheet - 16
  view.z = Math.min(1.4, (r.width - 48) / w, availH / h)
  view.x = (r.width - w * view.z) / 2
  view.y = 56 + Math.max(0, (availH - h * view.z) / 2)
  applyView()
}

canvas.addEventListener('wheel', (e) => {
  if (e.target.closest('.merge-card, .popover')) return
  e.preventDefault()
  if (e.ctrlKey || e.metaKey) zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002)))
  else { view.x -= e.deltaX; view.y -= e.deltaY; applyView() }
}, { passive: false })

// Safari meldet Pinch nicht als ctrl+Scrollen, sondern als Gesten-Events
let gestureScale = 1
canvas.addEventListener('gesturestart', (e) => { e.preventDefault(); gestureScale = 1 })
canvas.addEventListener('gesturechange', (e) => { e.preventDefault(); zoomAt(e.clientX, e.clientY, e.scale / gestureScale); gestureScale = e.scale })

let drag = null
canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return
  const head = e.target.closest('.lane-head')
  if (head) { drag = { kind: 'lane', b: byId(head.dataset.id), sy: e.clientY, p0: byId(head.dataset.id).pos, moved: false }; head.setPointerCapture(e.pointerId); return }
  if (e.target.closest('button, input, .merge-card, .popover, .lane')) return
  drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, x0: view.x, y0: view.y }
  canvas.classList.add('is-panning'); canvas.setPointerCapture(e.pointerId)
})
canvas.addEventListener('pointermove', (e) => {
  if (!drag) return
  if (drag.kind === 'pan') { view.x = drag.x0 + e.clientX - drag.sx; view.y = drag.y0 + e.clientY - drag.sy; applyView(); return }
  const dy = (e.clientY - drag.sy) / view.z
  if (Math.abs(dy) > 3) drag.moved = true
  if (drag.moved) { drag.b.pos = Math.max(LANE / 2, Math.round((drag.p0 + dy) / 4) * 4); renderTree(); world.classList.add('is-dragging') }
})
canvas.addEventListener('pointerup', (e) => {
  if (drag?.kind === 'lane' && !drag.moved) openBranch(drag.b.id, e.metaKey)
  drag = null; canvas.classList.remove('is-panning'); world.classList.remove('is-dragging')
})

$('#graph').addEventListener('click', (e) => { const lane = e.target.closest('.lane'); if (lane) openBranch(lane.dataset.id, e.metaKey) })
$('#graph').addEventListener('mouseover', (e) => {
  const el = e.target.closest('[data-tip]'); const tip = $('#tip')
  if (!el) { tip.hidden = true; return }
  const [title, sub] = el.dataset.tip.split('|')
  tip.innerHTML = `<strong>${esc(title)}</strong><span>${esc(sub)}</span>`
  const bb = el.getBBox()
  tip.style.left = HEAD_W + bb.x + bb.width / 2 - 20 + 'px'; tip.style.top = bb.y + bb.height + 8 + 'px'; tip.hidden = false
})
$('#graph').addEventListener('mouseleave', () => ($('#tip').hidden = true))

$('#zoom-in').onclick = () => zoomCenter(1.2)
$('#zoom-out').onclick = () => zoomCenter(1 / 1.2)
$('#zoom-value').onclick = () => zoomCenter(1 / view.z)
$('#zoom-fit').onclick = fit

// ---------- Merge ----------
let draft = null // aktueller Merge-Vorschlag mit Auswahl
function openMerge() {
  const b = focusedBranch(); const p = proposals[b?.id]; if (!p) return
  draft = { b, items: p.items.map((it) => ({ ...it, on: true })), conflict: p.conflict && { ...p.conflict, pick: null } }
  renderMerge(); $('#merge').hidden = false
}
function renderMerge() {
  const { b, items, conflict } = draft
  const parent = byId(b.parent)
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
  else if (t.hasAttribute('data-merge-close')) $('#merge').hidden = true
  else if (t.hasAttribute('data-merge-apply')) applyMerge()
})
function applyMerge() {
  const { b, items, conflict } = draft
  const parent = byId(b.parent)
  const fresh = items.filter((i) => i.on).map((i) => ({ kind: i.kind, text: i.text.replace(/<del>.*?<\/del> → /, ''), src: i.src, fresh: true }))
  if (conflict?.pick) {
    const v = { main: conflict.main, branch: conflict.branch, both: `${conflict.branch} (Alternative: ${conflict.main})` }[conflict.pick]
    fresh.push({ kind: 'Daten', text: `${conflict.topic}: ${v}`, src: `${b.name} · Konflikt gelöst`, fresh: true })
  }
  stateEntries.forEach((e) => (e.fresh = false)); stateEntries.push(...fresh)
  parent.to += 1
  b.state = 'merged'; b.mergeRow = parent.to; b.pending = 0
  branches.filter((o) => o.parent === parent.id && !['merged', 'discarded'].includes(o.state)).forEach((o) => (o.pending = (o.pending || 0) + fresh.length))
  delete proposals[b.id]
  $('#merge').hidden = true
  render()
  toast(`${b.name} in ${parent.name} gemergt · ${fresh.length} Einträge im Projekt-Stand`)
}
$('#btn-merge').onclick = openMerge

// ---------- Abzweigen ----------
$('#btn-fork').onclick = () => {
  const f = focusedBranch(); if (!f) return
  $('#fork-sub').textContent = `Zweigt ab von ${f.name} bei Runde ${f.to} und kennt alles bis dahin.`
  $('#fork-pop').hidden = false; $('#fork-name').select()
}
// Neue Zeile nah am Eltern-Branch: oberhalb von Main nach oben, sonst nach unten
function freeSlotNear(p) {
  const main = byId('main'); const dir = p.pos < main.pos ? -1 : 1
  let pos = p.pos + dir * LANE
  while (branches.some((o) => Math.abs(o.pos - pos) < 60)) pos += dir * LANE
  if (pos < 40) { branches.forEach((o) => (o.pos += LANE)); pos += LANE; view.y -= LANE * view.z; applyView() }
  return pos
}
function doFork() {
  const f = focusedBranch(); const name = $('#fork-name').value.trim() || 'Neuer Branch'
  const id = 'b' + branches.length + name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  branches.push({ id, name, parent: f.id, fork: f.to, from: f.to + 1, to: f.to, state: 'open', task: name, notes: ['Kennt alles aus ' + f.name + ' bis Runde ' + f.to], pos: freeSlotNear(f) })
  messages[id] = []
  $('#fork-pop').hidden = true; $('#fork-name').value = 'Neuer Branch'
  openBranch(id)
  toast(`Branch „${name}“ von ${f.name} abgezweigt`)
}
$('#fork-go').onclick = doFork
$('#fork-name').addEventListener('keydown', (e) => { if (e.key === 'Enter') doFork() })
$('#fork-pop').addEventListener('click', (e) => { if (e.target.closest('[data-close-pop]')) $('#fork-pop').hidden = true })

// ---------- Panes: Klicks und Senden ----------
$('#panes').addEventListener('pointerdown', (e) => {
  const pane = e.target.closest('[data-pane]'); if (!pane) return
  const i = +pane.dataset.pane
  if (i !== focus && !e.target.closest('button')) { focus = i; renderTree(); renderSidebar(); updateToolbar() }
})
$('#panes').addEventListener('click', (e) => {
  const t = e.target.closest('button'); if (!t) return
  if (t.dataset.split != null) { const p = panes[+t.dataset.split]; if (panes.length < maxPanes()) { panes.splice(+t.dataset.split + 1, 0, { ...p }); focus = +t.dataset.split + 1; fitPaneWidth(); render() } else toast('Kein Platz für eine weitere Pane: Fenster breiter ziehen oder Leiste einklappen') }
  else if (t.dataset.close != null) { panes.splice(+t.dataset.close, 1); focus = Math.min(focus, panes.length - 1); fitPaneWidth(); render() }
  else if (t.dataset.pull) { const b = byId(t.dataset.pull); toast(`${b.pending} Einträge aus ${byId(b.parent).name} übernommen`); b.pending = 0; render() }
  else if (t.dataset.menu != null) {
    const b = byId(panes[+t.dataset.menu].id)
    const items = [['In neuer Pane öffnen', () => openBranch(b.id, true)], ['Projekt-Stand öffnen', openState],
      ['Umbenennen …', () => { const n = prompt('Neuer Name', b.name); if (n) { b.name = n.trim(); render() } }]]
    if (!readOnly(b) && b.state !== 'main') items.push(['Verwerfen', () => { b.state = 'discarded'; b.pending = 0; render(); toast(`${b.name} verworfen`) }, true])
    openMenu(t, items)
  }
})
$('#panes').addEventListener('submit', (e) => {
  e.preventDefault()
  const form = e.target; const ta = form.querySelector('textarea'); const text = ta.value.trim(); if (!text) return
  const b = byId(panes[+form.dataset.send].id)
  messages[b.id].push(U(text), { r: 'claude', t: '<p>…</p>', typing: true })
  b.notes = ['Zuletzt: ' + (text.length > 34 ? text.slice(0, 33) + '…' : text), ...(b.notes || [])].slice(0, 2)
  b.to += 1
  if (b.id === 'main') branches.filter((o) => o.parent === 'main' && !['merged', 'discarded'].includes(o.state)).forEach((o) => (o.pending = (o.pending || 0) + 1))
  render()
  setTimeout(() => {
    messages[b.id].pop()
    messages[b.id].push(C('<p>Hier stünde Claudes Antwort. Im Prototyp läuft das später über dein lokales Claude Code. Im Baum ist gerade eine neue Runde dazugekommen.</p>'))
    renderPanes()
  }, 900)
})
$('#panes').addEventListener('keydown', (e) => {
  if (e.target.matches('textarea') && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.target.form.requestSubmit() }
})

// ---------- Projektleiste, Titelleiste, Tastatur ----------
$('#sb-branches').addEventListener('click', (e) => { const a = e.target.closest('[data-open]'); if (a) { e.preventDefault(); openBranch(a.dataset.open, e.metaKey) } })
$('#sb-state').addEventListener('click', (e) => { e.preventDefault(); openState() })
document.addEventListener('click', (e) => {
  const soon = e.target.closest('[data-soon]'); if (soon) { e.preventDefault(); toast(soon.dataset.soon || 'Im Draft noch ohne Funktion') }
  if (!e.target.closest('#menu, [data-menu]')) $('#menu').hidden = true
  if (!e.target.closest('#fork-pop, #btn-fork')) $('#fork-pop').hidden = true
})
const toggleSidebar = () => { $('#window').classList.toggle('sidebar-closed'); fitPaneWidth() }
$('#toggle-sidebar').onclick = toggleSidebar
$('#toggle-mode').onclick = () => { const r = document.documentElement; r.dataset.mode = r.dataset.mode === 'dark' ? 'light' : 'dark' }
document.addEventListener('keydown', (e) => {
  if (e.target.matches('input, textarea')) { if (e.key === 'Escape') e.target.blur(); return }
  if (e.metaKey && e.key.toLowerCase() === 'b') { e.preventDefault(); toggleSidebar() }
  else if (e.metaKey && e.key === '0') { e.preventDefault(); fit() }
  else if (e.metaKey && (e.key === '=' || e.key === '+')) { e.preventDefault(); zoomCenter(1.2) }
  else if (e.metaKey && e.key === '-') { e.preventDefault(); zoomCenter(1 / 1.2) }
  else if (e.key === 'Escape') { closeOverlays(); $('#merge').hidden = true }
})

// Pane-Breite ziehen
$('#grip').addEventListener('pointerdown', (e) => {
  const sx = e.clientX, w0 = $('#panes').getBoundingClientRect().width
  const move = (m) => $('#window').style.setProperty('--chat-w', Math.min(innerWidth - 400 - 280, Math.max(360 * panes.length, w0 + sx - m.clientX)) + 'px')
  const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up) }
  addEventListener('pointermove', move); addEventListener('pointerup', up)
})
addEventListener('resize', fitPaneWidth)

// ---------- Start ----------
if (location.hash.includes('dark')) document.documentElement.dataset.mode = 'dark'
fitPaneWidth(); render(); applyView()
if (location.hash.includes('merge')) openMerge()
