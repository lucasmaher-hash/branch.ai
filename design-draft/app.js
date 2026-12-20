// Branch AI · interaktiver Design-Draft. Keine KI: Antworten kommen aus data.js, gespeichert wird nur in diesem Browser.
const $ = (s, el = document) => el.querySelector(s)
const icon = (id) => `<svg class="icon"><use href="#i-${id}"/></svg>`

// ---------- Daten ----------
// Waagerecht: Zeit läuft nach rechts (t), jeder Branch ist eine Zeile (pos = senkrechte Lage)
const LANE = 120, STEP = 120, T0 = 24, HEAD_W = 0, CARD_GAP = 14, CARD_W = 176
const t = (r) => T0 + r * STEP
const clip = (text, n) => { const s = text.replace(/\s+/g, ' ').trim(); return s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, '') + ' …' } // kürzt an der Wortgrenze
const plain = (html) => Object.assign(document.createElement('div'), { innerHTML: html }).textContent
const entries = (n) => (n ? `${n} ${n === 1 ? 'Eintrag' : 'Einträge'}` : 'keine neuen Einträge')

// state: main · open · conflict · merged · discarded. Beispieldaten und Textbausteine stehen in data.js
let branches, messages, stateEntries, proposals, drafts
const byId = (id) => branches.find((b) => b.id === id)
// Main ist eine Rolle, kein fester Chat: Wird Main in einen anderen Chat gemergt, ist der das neue Main (Lucas, 18.12.2026).
// Die Wurzel bleibt dabei die erste Linie im Baum, auf Ebene 0
const isMain = (b) => b.state === 'main'
const mainChat = () => branches.find(isMain)
const rootLine = () => branches.find((b) => !b.parent)

function loadProject(name) {
  const d = DATA[name]; if (!d) return
  ;({ branches, messages, stateEntries, proposals } = d)
  drafts = d.drafts ||= {} // angefangene Nachrichten je Chat, gehören zum Projekt
  side = d.side ||= JSON.parse(DEFAULTS)[name]?.side || []; renderSide() // Notizen und Dateien links, siehe side.js
  panes = (d.view?.panes || []).filter((p) => byId(p.id)).slice(0, maxPanes()) // zuletzt offene Chats dieses Projekts
  if (!panes.length) panes = [{ type: 'chat', id: byId(d.open) ? d.open : mainChat().id }]
  focus = Math.min(d.view?.focus || 0, panes.length - 1)
  shown = null // anderes Projekt: sofort zeichnen, nicht hinübergleiten
  fitPaneWidth(); render(); fit()
}

// ---------- Ansicht ----------
const view = { x: 24, y: 40, z: 1 }
let autoFit = true // true, bis man selbst verschiebt oder zoomt: dann passt sich der Baum nicht mehr von allein an
let panes = []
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
  if (isMain(b) && b.name !== 'Main') out.push('<span class="chip main">Main</span>')
  if (b.state === 'merged') out.push('<span class="chip merged">gemergt</span>')
  if (b.state === 'discarded') out.push('<span class="chip discarded">verworfen</span>')
  if (b.state === 'conflict') out.push('<span class="chip conflict">Konflikt</span>')
  return out.join('')
}
const hasCard = (b) => !['merged', 'discarded'].includes(b.state)
const tipRow = (b) => Math.max(b.from, b.to)
// Runde = Punkt im Baum = Nutzer-Nachricht oder Merge im Chat
const roundsOf = (b) => (messages[b.id] || []).filter((m) => m.r !== 'claude')
const upTo = (r) => (r > 0 ? ` bis Runde ${r}` : '')
// Ohne eigene Runde. Mergen geht trotzdem, es kommt nur nichts in den Projekt-Stand (Lucas, 18.12.2026)
const isEmptyBranch = (b) => b.to < b.from
const KNOWS = 'Kennt alles aus ', LAST = 'Zuletzt: ' // Hinweise auf der Karte, keine Ergebnisse: gehen nie in den Projekt-Stand
const NOTHING = 'Noch keine Einträge'
const isHint = (n) => n.startsWith(KNOWS) || n.startsWith(LAST) || n === NOTHING
const mergeTarget = (m) => byId(m.into || m.parent)
const mergedInto = (b) => branches.filter((m) => m.state === 'merged' && mergeTarget(m) === b)
const curve = (x1, y1, x2, y2) => { const dx = x2 - x1, k = dx < 0 ? Math.min(24, -dx) : dx * 0.8; return `M${x1} ${y1} C${x1 + k} ${y1} ${x2 - k} ${y2} ${x2} ${y2}` }

// Eine Uhr für Baum und Kamera: step(e, fertig) läuft je Bild mit ease-out, Rückgabe bricht ab
const easeOut = (k) => 1 - Math.pow(1 - k, 3), easeInOut = (k) => (k < .5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2)
function tween(dur, step, ease = easeOut) {
  const D = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : dur, t0 = performance.now()
  let raf = requestAnimationFrame(function frame(now) {
    const k = D ? Math.min(1, Math.max(0, (now - t0) / D)) : 1
    if (k < 1) raf = requestAnimationFrame(frame)
    step(ease(k), k === 1)
  })
  return () => cancelAnimationFrame(raf)
}
const mix = (a, b, e) => a + (b - a) * e

// ---------- Waagerechte Lage (18.12.2026) ----------
// x hängt nicht an der Rundennummer, sondern an dem, was vorher passiert ist: Ein Branch beginnt rechts von seinem Abzweigpunkt,
// ein Merge-Punkt liegt rechts vom Ende des gemergten Branches. So läuft keine Linie rückwärts und keine beginnt im Leeren.
// Abgezweigt wird immer am letzten Punkt der Linie, links von der Karte, nie an der Karte selbst (Lucas, 18.12.2026).
// So stehen alle Karten offener Branches in einer gemeinsamen Spalte.
function layoutX(list = branches) {
  const memo = new Map()
  const find = (id) => list.find((b) => b.id === id)
  const tgt = (m) => find(m.into || m.parent)
  const mInto = (b) => list.filter((m) => m.state === 'merged' && tgt(m) === b)
  const once = (key, f) => { if (!memo.has(key)) { memo.set(key, 0); memo.set(key, f()) } return memo.get(key) }
  // Startpunkt auf der eigenen Linie: nötig, wenn ein Branch ohne Runde gemergt wurde oder jemand vor seiner ersten Runde abzweigt
  const hasDot = (b) => !b.parent || (!hasCard(b) && isEmptyBranch(b)) || list.some((o) => o.parent === b.id && o.fork < b.from)
  const forkX = (b) => { const p = find(b.parent); return b.fork >= p.from && !isEmptyBranch(p) ? roundX(p, Math.min(b.fork, p.to)) : startX(p) }
  const startX = (b) => once('start|' + b.id, () => (b.parent ? forkX(b) + STEP : t(0)))
  const roundX = (b, r) => once(`${r}|${b.id}`, () => Math.max(
    r > b.from ? roundX(b, r - 1) + STEP : startX(b) + (hasDot(b) ? STEP : 0),
    ...mInto(b).filter((m) => m.mergeRow === r).map((m) => endX(m) + STEP)))
  const endX = (b) => (isEmptyBranch(b) ? startX(b) : roundX(b, b.to))
  const open = list.filter(hasCard)
  const cards = Math.max(...(open.length ? open : list).map(endX)) + CARD_GAP
  return new Map(list.map((b) => [b.id, {
    y: 0, my: null, // Höhe der Zeile und des Merge-Ziels, setzt layoutTree
    sx: b.parent ? forkX(b) : startX(b), x0: startX(b), // Abzweigpunkt und Beginn der eigenen Linie
    xs: Array.from({ length: Math.max(0, b.to - b.from + 1) }, (_, i) => roundX(b, b.from + i)),
    cx: hasCard(b) ? cards : null, mx: b.state === 'merged' ? roundX(tgt(b), b.mergeRow) : null,
    tail: hasCard(b) ? null : endX(b), // Rest der Linie zur verschwundenen Karte, zieht sich beim Merge zurück
    dot: hasDot(b),
  }]))
}
const endOf = (g) => g.xs.at(-1) ?? g.x0
const rightOf = (g) => (g.cx != null ? g.cx + CARD_W : g.mx ?? Math.max(endOf(g), g.x0 + STEP))

// ---------- Etagen & Kreuzungsminimierung (Lucas, 18.12.2026) ----------
// Feste Ebenen im Abstand LANE. Main/Wurzel ist Ebene 0. Grundregel: so wenig Überkreuzungen wie möglich.
// Wird von einer Seite auf die andere gemergt und liegen Stränge dazwischen, wechselt der ganze Strang die Seite / Etage.
function subtreeOf(list, rootId) {
  const out = []
  const walk = (id) => {
    const b = list.find((x) => x.id === id); if (!b) return
    out.push(b)
    list.filter((x) => x.parent === id).forEach((c) => walk(c.id))
  }
  walk(rootId)
  return out
}
function scoreTreeLevels(list, next, lvls, root, initSides) {
  const find = (id) => list.find((b) => b.id === id)
  const spineEnd = (b) => { const g = next.get(b.id); return g.cx != null ? rightOf(g) : g.mx != null ? Math.max(endOf(g), g.mx - STEP) : endOf(g) }
  const verts = []
  let crossings = 0, span = 0, drift = 0
  for (const b of list) {
    const g = next.get(b.id), lb = lvls.get(b.id)
    if (b !== root && Math.sign(lb) !== (initSides.get(b.id) || 1)) drift++
    if (b.parent) {
      const lp = lvls.get(b.parent)
      span += Math.abs(lb - lp)
      verts.push({ x1: g.sx, x2: g.x0, y1: lp, y2: lb, a: b.parent, b: b.id })
    }
    if (b.state === 'merged') {
      const tgt = find(b.into || b.parent), lt = lvls.get(tgt.id)
      const bend = Math.max(endOf(g), g.mx - STEP)
      span += Math.abs(lb - lt)
      verts.push({ x1: bend, x2: g.mx, y1: lb, y2: lt, a: b.id, b: tgt.id })
    }
  }
  // Kante kreuzt waagerechte Linie einer anderen Spur
  for (const v of verts) {
    const lo = Math.min(v.y1, v.y2), hi = Math.max(v.y1, v.y2)
    if (hi - lo <= 1) continue
    for (const o of list) {
      if (o.id === v.a || o.id === v.b) continue
      const loL = lvls.get(o.id)
      if (loL <= lo || loL >= hi) continue
      const og = next.get(o.id), ox1 = og.x0, ox2 = spineEnd(o)
      if (ox1 < v.x2 && ox2 > v.x1) crossings += o === root ? 1.5 : 1
    }
  }
  // Zwei schräge Übergänge kreuzen sich im selben x-Bereich
  for (let i = 0; i < verts.length; i++) {
    for (let j = i + 1; j < verts.length; j++) {
      const u = verts[i], v = verts[j]
      if (u.x1 < v.x2 && v.x1 < u.x2 && (u.y1 - v.y1) * (u.y2 - v.y2) < 0) crossings += 1
    }
  }
  return { crossings, total: crossings * 1000 + span * 2 + drift * 0.05 }
}
function validLevels(list, next, lvls, root) {
  if (lvls.get(root.id) !== 0) return false
  const byLvl = new Map()
  for (const b of list) {
    const l = lvls.get(b.id)
    if (b !== root && l === 0) return false
    const g = next.get(b.id), s = g.sx, e = rightOf(g)
    const arr = byLvl.get(l) || []
    if (arr.some(([s2, e2]) => s < e2 && s2 < e)) return false
    arr.push([s, e]); byLvl.set(l, arr)
  }
  return true
}
function placeWithPush(list, next, baseLvls, root, subIds, targetMap) {
  const cand = new Map(baseLvls)
  for (const [id, l] of targetMap) cand.set(id, l)
  const fixed = new Set(subIds)
  for (let guard = 0; guard < list.length * 4; guard++) {
    let moved = false
    for (const o of list) {
      if (o === root || fixed.has(o.id)) continue
      const ol = cand.get(o.id), og = next.get(o.id), os = og.sx, oe = rightOf(og)
      const clash = list.some((x) => {
        if (x === o || cand.get(x.id) !== ol) return false
        const xg = next.get(x.id)
        return os < rightOf(xg) && xg.sx < oe
      })
      if (!clash) continue
      const step = Math.sign(ol) || 1
      for (const d of subtreeOf(list, o.id)) {
        if (!fixed.has(d.id)) cand.set(d.id, cand.get(d.id) + step)
      }
      moved = true
    }
    if (!moved) break
  }
  return validLevels(list, next, cand, root) ? cand : null
}
function minimizeCrossings(list, next, lvls, root, initSides) {
  let best = lvls, bestScore = scoreTreeLevels(list, next, best, root, initSides)
  if (bestScore.crossings === 0) return best
  for (let pass = 0; pass < 8 && bestScore.crossings > 0; pass++) {
    let improved = false
    const vals = [...best.values()]
    const lo = Math.min(...vals) - 1, hi = Math.max(...vals) + 1
    for (const b of list) {
      if (b === root) continue
      const sub = subtreeOf(list, b.id), subIds = sub.map((x) => x.id)
      const curL = best.get(b.id)
      for (let k = lo; k <= hi; k++) {
        if (k === 0 || k === curL) continue
        const s = Math.sign(k), flip = s !== Math.sign(curL)
        // Ganzen Strang (Branch + Unterbranches) auf Ebene k setzen und ggf. Konflikte nach außen rücken
        const targetMap = new Map()
        for (const d of sub) {
          const rel = best.get(d.id) - curL
          targetMap.set(d.id, flip ? k + s * Math.abs(rel) : k + rel)
        }
        const candidates = [placeWithPush(list, next, best, root, subIds, targetMap)]
        if (sub.length > 1 && !flip) candidates.push(placeWithPush(list, next, best, root, [b.id], new Map([[b.id, k]])))
        for (const cand of candidates) {
          if (!cand) continue
          const sc = scoreTreeLevels(list, next, cand, root, initSides)
          if (sc.total + 1e-6 < bestScore.total) { best = cand; bestScore = sc; improved = true }
        }
      }
    }
    if (!improved) break
  }
  // Leere Zwischenebenen auf jeder Seite zusammenziehen (z. B. 0, 2, 3, 4 → 0, 1, 2, 3)
  const compact = new Map(best)
  for (const s of [-1, 1]) {
    const used = [...new Set([...compact.values()].filter((l) => Math.sign(l) === s))].sort((a, b) => Math.abs(a) - Math.abs(b))
    const map = new Map(used.map((l, idx) => [l, s * (idx + 1)]))
    for (const [id, l] of compact) if (map.has(l)) compact.set(id, map.get(l))
  }
  return validLevels(list, next, compact, root) ? compact : best
}
function layoutTree(list = branches, { persist = true, optimize = true } = {}) {
  const main = list.find((b) => !b.parent), next = layoutX(list)
  const find = (id) => list.find((b) => b.id === id)
  const depth = (b) => (b.parent ? 1 + depth(find(b.parent)) : 0)
  const initSides = new Map()
  list.forEach((b) => {
    if (b === main) return
    const s = b.side || (b.pos < main.pos ? -1 : 1)
    initSides.set(b.id, s)
    if (persist && !b.side) b.side = s
  })
  const taken = new Map(), lvls = new Map([[main.id, 0]])
  list.filter((b) => b !== main).sort((a, b) => depth(a) - depth(b) || a.fork - b.fork).forEach((b) => {
    const p = find(b.parent), pl = lvls.get(p.id)
    let side = p === main ? initSides.get(b.id) : Math.sign(pl) || initSides.get(b.id)
    // Direkt von Main in einen anderen Branch gemergt: automatisch dessen Seite bevorzugen
    if (p === main && b.state === 'merged' && !b.prefLevel) {
      const tgt = find(b.into || b.parent)
      if (tgt && tgt !== main && lvls.has(tgt.id)) side = Math.sign(lvls.get(tgt.id)) || side
    }
    let level = pl + side
    if (b.prefLevel && Math.sign(b.prefLevel) === side && Math.abs(b.prefLevel) > Math.abs(level)) level = b.prefLevel
    const g = next.get(b.id), s = g.sx, e = rightOf(g)
    while ((taken.get(level) || []).some(([s2, e2]) => s < e2 && s2 < e)) level += side
    taken.set(level, [...(taken.get(level) || []), [s, e]])
    lvls.set(b.id, level)
  })
  const finalLvls = optimize && !(persist && drag?.kind === 'lane') ? minimizeCrossings(list, next, lvls, main, initSides) : lvls
  const top = Math.min(0, ...finalLvls.values())
  list.forEach((b) => {
    const lvl = finalLvls.get(b.id), y = 160 + (lvl - top) * LANE
    next.get(b.id).y = y
    if (persist) { b.level = lvl; if (b !== main) b.side = Math.sign(lvl) || 1; b.pos = y }
  })
  list.forEach((b) => { if (b.state === 'merged') next.get(b.id).my = next.get(find(b.into || b.parent).id).y })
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
  const shift = geo.get(rootLine().id).y - old.get(rootLine().id).y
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
let held = null // auf ein Ziel gezogene Karte: bleibt dort liegen, solange der Merge-Dialog offen ist
// Gemergt wird sofort, die Karte gleitet direkt aufs Ziel. Dort läuft dann das Blau, der alte Kartentext blendet aus, der neue schreibt sich (Lucas, 18.12.2026)
let mergeRun = null // nur Anzeige: { into, notes: alte Stichpunkte, phase: 'ring' | 'fade' | 'write' }
let bornId = null // gerade abgezweigter Branch, seine Karte blendet ein
let picking = null // Quelle, solange ein Merge-Ziel gewählt wird
// Mehrere Karten wählen: ⇧- oder ⌘-Klick. Zieht man eine davon auf eine andere Karte, gehen alle mit (Lucas, 18.12.2026)
const selected = new Set()
const openBranches = () => branches.filter((b) => hasCard(b) && !isMain(b)) // für „Alle mergen“
const withSelected = (b) => (selected.has(b.id) ? branches.filter((x) => selected.has(x.id)) : [b])
function toggleSelect(b) {
  if (!selected.delete(b.id)) selected.add(b.id)
  renderTree({ layout: false })
}
function clearSelect() { if (selected.size) { selected.clear(); renderTree({ layout: false }) } }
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
  if (selected.has(b.id)) c += ' is-selected' + (drag?.moved && drag.b !== b && drag.target !== b.id && selected.has(drag.b?.id) ? ' is-along' : '')
  if (bornId === b.id) c += ' is-new'
  if (held?.b === b) c += ' is-held'
  if (mergeRun?.into === b) c += ' is-loading' + { ring: '', fade: ' is-fading', write: ' is-writing' }[mergeRun.phase]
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
// Name und Stichpunkte der Karte. Nach einem Merge schreibt sich der neue Text Zeichen für Zeichen, Zeile nach Zeile
const LINE_MS = 420
function cardText(b) {
  const run = mergeRun?.into === b ? mergeRun : null, write = run?.phase === 'write'
  const notes = (run && !write ? run.notes : b.notes || []).slice(0, 3)
  const line = (t, n) => (write ? [...t].map((ch, i, all) => `<span class="ch" style="animation-delay:${Math.round((n + i / all.length) * LINE_MS)}ms">${esc(ch)}</span>`).join('') : esc(t))
  return `<div class="bcard-task"><span class="bcard-name">${line(b.name, 0)}</span>${isMain(b) ? chipFor(b) : ''}</div>
      ${notes.length ? `<ul>${notes.map((n, i) => `<li${write ? ` style="animation-delay:${(i + 1) * LINE_MS}ms"` : ''}><span>${line(n, i + 1)}</span></li>`).join('')}</ul>` : ''}`
}
// Ecke der Karte: Häkchen, wenn gewählt. Beim Ziehen die Zahl der Karten, die mitgehen
function cardBadge(b) {
  if (!selected.has(b.id)) return ''
  const n = drag?.moved && drag.b === b ? withSelected(b).filter((x) => x.id !== drag.target).length : 0
  return `<span class="card-check">${n > 1 ? n : icon('check')}</span>`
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
  const order = [...branches.filter((b) => !isMain(b)), mainChat()] // Main zuletzt = oben
  const lanes = order.map((b) => {
    const a = shown.get(b.id), Y = a.y, end = endOf(a)
    let g = `<rect class="hit" x="${a.x0 - 14}" y="${Y - 14}" width="${end - a.x0 + 28}" height="28"/>`
    if (b.parent) g += `<path class="edge" d="${curve(a.sx, shown.get(b.parent).y, a.x0, Y)}"/>`
    // Gemergt: die Linie läuft auf ihrer Etage bis kurz vor das Ziel und biegt erst dort ab
    const bend = a.mx == null ? end : Math.max(end, a.mx - STEP), stop = Math.max(bend, a.tail ?? bend)
    if (stop > a.x0) g += `<line class="spine" x1="${a.x0}" y1="${Y}" x2="${stop}" y2="${Y}"/>`
    if (a.mx != null) g += `<path class="edge" d="${curve(bend, Y, a.mx, a.my)}"/>`
    if (a.cx != null) { const f = floatOf(b); g += f ? `<path class="spine" d="${curve(end, Y, a.cx + f.x, Y + f.y)}"/>` : `<line class="spine" x1="${end}" y1="${Y}" x2="${a.cx}" y2="${Y}"/>` }
    // Punkte nach allen Linien, sonst läuft die Linie zur Karte durch den letzten Punkt
    if (a.dot) g += `<circle class="node start" cx="${a.x0}" cy="${Y}" r="4"/>`
    const merges = mergedInto(b)
    a.xs.forEach((X, i) => {
      const r = b.from + i
      if (b.checkpoint === r) g += `<rect class="checkpoint" x="${X - 5}" y="${Y - 5}" width="10" height="10" rx="1.5" transform="rotate(45 ${X} ${Y})"/>`
      else g += `<circle class="node${merges.some((m) => m.mergeRow === r) ? ' merge-commit' : ''}" cx="${X}" cy="${Y}" r="4"/>`
      g += `<circle class="node-hit" data-round="${r}" cx="${X}" cy="${Y}" r="12"/>`
    })
    return `<g class="lane ${laneColorClass(b)}" data-id="${b.id}">${g}</g>`
  }).join('')
  svg.innerHTML = `<g class="guides">${guides}</g>${lanes}`

  reconcileHeads(branches.map((b) => hasCard(b) ? `
    <div class="lane-head bcard ${laneColorClass(b)} ${focusedBranch() === b ? 'is-active' : ''}${cardState(b)}" data-id="${b.id}" style="left:${shown.get(b.id).cx}px; top:${shown.get(b.id).y - 18}px;${floatOf(b) ? ` translate:${floatOf(b).x}px ${floatOf(b).y}px;` : ''}">
      ${cardText(b)}
      ${cardBadge(b)}<div class="card-ports">
        <button class="card-port" data-port-fork="${b.id}" aria-label="Von ${esc(b.name)} abzweigen" data-title="Abzweigen"><span class="port-dot">${icon('plus')}</span></button>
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
  const row = (e) => {
    const age = Date.now() - (e.fresh || 0) // neue Einträge leuchten einmal kurz auf, auch wenn zwischendurch neu gezeichnet wird
    return `<div class="state-row${age < 2400 ? ' is-fresh' : ''}"${age < 2400 ? ` style="animation-delay:${-age}ms"` : ''}><span>${e.text}</span><span class="diff-src">${esc(e.src)}</span></div>`
  }
  const html = groups.map(([g, h]) => [h, stateEntries.filter((e) => e.kind === g)]).filter(([, list]) => list.length).map(([h, list]) => `<section><h3>${h}</h3>${list.map(row).join('')}</section>`).join('')
  $('#side-state').innerHTML = stateShown ? html || '<p class="side-empty">Noch nichts festgehalten. Einträge kommen aus Main und aus Merges.</p>' : ''
  $('#side-state-wrap').classList.toggle('is-open', stateShown)
  $('#open-state').classList.toggle('is-active', stateShown); $('#open-state').setAttribute('aria-expanded', stateShown)
}

// ---------- Panes ----------
const readOnly = (b) => b.state === 'merged' || b.state === 'discarded'
function paneChat(b, i) {
  const p = byId(b.parent)
  const msgs = messages[b.id] || []
  let r = b.from - 1
  const list = msgs.length ? msgs.map((m) => {
    if (m.r !== 'claude') r++
    if (m.r === 'merge') return `<button class="merge-note" data-round="${r}" data-goto="${m.from}" data-title="Chat öffnen">${icon('merge')}<span>${esc(mergedName(m))} gemergt · ${entries(m.n)}</span></button>`
    if (m.r === 'user') return `<div class="msg user" data-round="${r}">${m.t}</div>`
    return `<div class="msg claude${m.typing ? ' typing' : ''}">${m.t}${m.chips ? `<div class="results">${m.chips.map(([c, l]) => `<span class="chip ${c}">${esc(l)}</span>`).join('')}</div>` : ''}</div>`
  }).join('')
    : readOnly(b) ? '<div class="empty-pane"><h3>Hier wurde nichts geschrieben.</h3><p>Dieser Branch war beim Merge noch leer.</p></div>'
    : (p ? `<div class="empty-pane"><h3>Was willst du in ${esc(b.name)} ausprobieren?</h3><p>Dieser Branch kennt alles aus ${esc(p.name)}${upTo(b.fork)}. Was du hier entscheidest, kommt erst mit dem Merge zurück.</p></div>`
      : `<div class="empty-pane"><h3>Worum geht es in ${esc(projects[activeProject]?.name || 'diesem Projekt')}?</h3><p>Das ist Main. Was hier feststeht, landet direkt im Projekt-Stand. Für Varianten zweigst du ab.</p></div>`)
  const composer = readOnly(b)
    ? `<div class="readonly-note"><span>${b.state === 'merged' ? `Gemergt in ${esc(mergeTarget(b).name)} · nur lesbar` : 'Verworfen · nur lesbar'}</span>${b.state === 'merged' ? `<button class="btn btn-secondary" data-goto="${mergeTarget(b).id}">${esc(mergeTarget(b).name)} öffnen</button>` : ''}</div>`
    : `<form class="composer composer-line" data-send="${i}" data-id="${b.id}">
        <button class="composer-btn" type="button" data-dummy="Anhänge" aria-label="Anhang hinzufügen" data-title="Anhang hinzufügen">${icon('plus')}</button>
        <textarea rows="1" placeholder="${msgs.length ? `Antworte in ${esc(b.name)} …` : 'Schreib die erste Nachricht …'}" aria-label="Nachricht">${esc(drafts[b.id] || '')}</textarea>
        <button class="composer-btn" type="button" data-dummy="Sprachmodus" aria-label="Sprachmodus" data-title="Sprachmodus">${icon('wave')}</button>
        <button class="composer-btn" type="button" data-dummy="Diktieren" aria-label="Diktieren" data-title="Diktieren">${icon('mic')}</button>
        <button class="send" type="submit" aria-label="Senden" data-title="Senden (Enter)" ${drafts[b.id]?.trim() ? '' : 'disabled'}>${icon('arrow-up')}</button></form>
      <div class="composer-foot">
        <button class="foot-btn" type="button" data-foot-fork="${i}" data-title="Neuen Branch von ${esc(b.name)} abzweigen">${icon('branch')}Abzweigen</button>
        <button class="foot-btn" type="button" data-foot-merge="${i}" data-title="${esc(b.name)} in einen anderen Chat mergen">${icon('merge')}Mergen</button>
        <button class="foot-btn foot-model" type="button" data-model="${i}" aria-haspopup="menu" aria-expanded="false" data-title="Modell und Aufwand">${MODELS[modelOf(b)]} <span class="foot-effort">${EFFORTS[effortOf(b)][0]}</span><span class="foot-meter" aria-hidden="true"><span style="width:${EFFORTS[effortOf(b)][1]}%"></span></span></button>
      </div>`
  const last = i === panes.length - 1
  return `
    <header class="titlebar pane-head">
      <div class="titlebar-title"><span class="title" data-title="Doppelklick zum Umbenennen">${esc(b.name)}</span><button class="icon-btn chat-switch" data-switch="${i}" aria-haspopup="menu" aria-expanded="false" aria-label="Chat wechseln" data-title="Chat wechseln">${icon('chevron-down')}</button></div>
      <div class="titlebar-actions">${chipFor(b)}
        ${last ? `<button class="icon-btn" data-split-pick="${i}" aria-haspopup="menu" aria-expanded="false" aria-label="Zweiten Chat daneben öffnen" data-title="Chat daneben öffnen">${icon('split')}</button>${fullBtn()}${hideRight(i)}` : `<button class="icon-btn" data-close="${i}" title="Chat schließen">${icon('x')}</button>`}
      </div>
    </header>
    <div class="messages">${list}</div>
    <div class="to-end"><button class="icon-btn" data-end aria-label="Zum Ende" data-title="Zum Ende">${icon('arrow-down')}</button></div>
    ${composer}`
}
// Modell und Aufwand: Standard aus den Einstellungen, je Chat überschreibbar. Beides nur Anzeige, der Entwurf hat keine KI.
const MODELS = { opus: 'Opus 5.5', sonnet: 'Sonnet 5.5', haiku: 'Haiku 5.5' }
const EFFORTS = { low: ['Niedrig', 33], medium: ['Mittel', 66], high: ['Hoch', 100] }
const prefs = { model: 'opus', effort: 'high' }
try { Object.assign(prefs, JSON.parse(localStorage.getItem('branch-ai-prefs'))) } catch {}
const modelOf = (b) => (MODELS[b.model] ? b.model : prefs.model), effortOf = (b) => (EFFORTS[b.effort] ? b.effort : prefs.effort)
function setPref(key, val) { prefs[key] = val; try { localStorage.setItem('branch-ai-prefs', JSON.stringify(prefs)) } catch {} renderPanes() }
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
  host.innerHTML = panes.map((p, i) => `${i > 0 ? `<div class="pane-grip" data-pane-grip="${i}" role="separator" aria-orientation="vertical" title="Breite ziehen"></div>` : ''}<section class="pane${i === focus ? ' is-focus' : ''}" data-pane="${i}" data-bid="${p.id}" style="flex:${p.w || 1} 1 0px">${paneChat(byId(p.id), i)}</section>`).join('')
  host.querySelectorAll('.pane').forEach((el) => { const m = el.querySelector('.messages'); if (m) { m.scrollTop = scroll[el.dataset.bid] ?? m.scrollHeight; markEnd(m) } })
  host.querySelectorAll('.composer textarea').forEach((ta) => ta.value && autosize(ta))
  if (focusId) { const ta = host.querySelector(`.composer[data-id="${focusId}"] textarea`); if (ta) { ta.focus(); ta.setSelectionRange(caret, caret) } }
  updateToolbar()
}
const updateToolbar = () => {
  $('#panes').querySelectorAll('.pane').forEach((el, i) => el.classList.toggle('is-focus', i === focus))
  $('#merge-all').setAttribute('aria-disabled', !branches || !openBranches().length)
}
// Lange Chats: Knopf zum Ende erscheint, sobald man hochgescrollt hat
function markEnd(m) {
  const rest = m.scrollHeight - m.scrollTop - m.clientHeight
  // Ändert die Pane ihre Größe, bricht der Text neu um: wer am Ende war, bleibt am Ende
  const size = m.clientWidth + 'x' + m.clientHeight, resized = m.lastSize !== size
  m.lastSize = size
  if (m.atEnd && resized) { m.scrollTop = m.scrollHeight; return }
  m.atEnd = rest < 24
  m.nextElementSibling?.classList.toggle('is-on', rest > 120)
}
$('#panes').addEventListener('scroll', (e) => e.target.matches?.('.messages') && markEnd(e.target), true)
// Runde im offenen Chat nach oben holen, z. B. nach Klick auf ihren Punkt im Baum
function showRound(id, r, smooth) {
  const m = $(`.pane[data-bid="${id}"] .messages`), el = m?.querySelector(`[data-round="${r}"]`); if (!el) return
  m.scrollTo({ top: el.offsetTop - m.offsetTop - 16, behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' })
}
const SIDE_DEF = 280, SIDE_MIN = 180, SIDE_MAX = 560, SIDE_SNAP = 100
let leftSideW = SIDE_DEF
const leftW = () => ($('#window').classList.contains('left-closed') ? 0 : leftSideW)
const setLeftSideW = (w) => { leftSideW = w; $('#window').style.setProperty('--side-w', w + 'px') }
// Drei Chats nebeneinander passen ab 1024 px Fensterbreite (Lucas, 18.12.2026): Wird es eng,
// geben erst der Baum und dann die Panes nach, zuletzt klappt die linke Leiste ein. Mehr als drei nur, wenn alle bequem Platz haben.
const PANE_OK = 360, PANE_SNUG = 300, PANE_TIGHT = 256, PANE_MIN_DRAG = 240, TREE_OK = 360, TREE_SNUG = 300, TREE_TIGHT = 240, GRIP = 6
let treeMin = TREE_OK
const minPanesW = () => (panes.length > 1 ? PANE_MIN_DRAG : PANE_OK) * panes.length
function maxLeftSideW() {
  const c = $('#window').classList, rightOff = c.contains('right-closed') || c.contains('is-empty'), full = c.contains('chat-full')
  const rightMin = rightOff ? 0 : (full ? minPanesW() : minPanesW() + GRIP)
  return Math.min(SIDE_MAX, innerWidth - rightMin - (full ? 0 : TREE_TIGHT))
}
const maxPanes = () => Math.max(1, Math.floor((innerWidth - leftW() - GRIP - TREE_OK) / PANE_OK), Math.min(3, Math.floor((innerWidth - GRIP - TREE_TIGHT) / PANE_TIGHT)))
function fitPaneWidth() {
  const n = panes.length, room = (tree) => (innerWidth - leftW() - GRIP - tree) / n
  if (leftW() && room(TREE_TIGHT) < (n > 1 ? PANE_TIGHT : PANE_SNUG)) {
    const availSide = innerWidth - GRIP - TREE_TIGHT - n * (n > 1 ? PANE_TIGHT : PANE_SNUG)
    if (availSide >= SIDE_MIN) setLeftSideW(Math.min(leftSideW, availSide))
    else $('#window').classList.add('left-closed')
  }
  treeMin = room(TREE_OK) >= PANE_OK ? TREE_OK : room(TREE_SNUG) >= PANE_SNUG ? TREE_SNUG : TREE_TIGHT
  const w = $('#window').style
  w.setProperty('--pane-min', treeMin + 'px')
  w.setProperty('--chat-w', Math.min(n * room(treeMin), n * 420 + (n === 1 ? 20 : 0)) + 'px')
}
function render() { renderTree(); renderSidebar(); renderPanes(); save() }

const noRoom = () => toast('Kein Platz für einen weiteren Chat: erst einen schließen oder das Fenster breiter ziehen')
const avgPaneW = () => panes.reduce((s, p) => s + (p.w || 1), 0) / Math.max(1, panes.length)
function openBranch(id, newPane = false) {
  $('#window').classList.remove('right-closed')
  const target = { type: 'chat', id }
  const existing = panes.findIndex((p) => p.type === 'chat' && p.id === id)
  if (existing >= 0) focus = existing // schon offen: hinspringen statt verdoppeln
  else if (!newPane) panes[focus] = panes[focus].w ? { ...target, w: panes[focus].w } : target
  else if (panes.length < maxPanes()) { if (panes.some((p) => p.w)) target.w = avgPaneW(); panes.splice(++focus, 0, target); fitPaneWidth() } // direkt neben den aktiven Chat
  else return noRoom()
  render()
}

// ---------- Toast, Menü, Tooltip ----------
let toastTimer
// action = [Beschriftung, Funktion], z. B. Rückgängig
function toast(text, action, ms = action ? 5000 : 2600) {
  const t = $('#toast')
  t.innerHTML = `<span>${esc(text)}</span>${action ? `<button class="toast-action">${esc(action[0])}</button>` : ''}`
  t.hidden = false
  // Mittig über dem Baum; ist der zu schmal oder verdeckt, mittig im Fenster über den Eingabefeldern
  const r = $('.stage').getBoundingClientRect(), onTree = !$('#window').classList.contains('chat-full') && r.width >= t.offsetWidth + 24
  t.style.left = (onTree ? r.left + r.width / 2 : innerWidth / 2) + 'px'; t.style.bottom = (onTree ? 20 : 120) + 'px'
  t.onclick = action ? (e) => { if (e.target.closest('.toast-action')) { t.hidden = true; action[1]() } } : null
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), ms)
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
  m.style.top = (below ? r.bottom + 4 : Math.max(8, r.top - 4 - m.offsetHeight)) + 'px'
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
const closeFork = () => closeScrim('#fork')
const closeOverlays = () => { closeMenu(); closeUsage(); closeFork() }

// Offenes Fenster sperrt alles dahinter: Tab und Klicks bleiben im Fenster, beim Schließen kehrt der Fokus zurück
const SCRIMS = ['#finder', '#settings', '#fork', '#merge', '#preview', '#dialog'], scrimBack = {}
const scrimOpen = () => SCRIMS.some((id) => !$(id).hidden)
const syncInert = () => { $('.topbar').inert = $('#window').inert = $('#home-view').inert = scrimOpen(); $('#settings').inert = !$('#dialog').hidden }
function openScrim(id) { scrimBack[id] = document.activeElement; $(id).hidden = false; syncInert() }
function closeScrim(id) {
  if ($(id).hidden) return
  $(id).hidden = true; syncInert()
  if (scrimBack[id]?.isConnected) scrimBack[id].focus({ preventScroll: true })
}

// Bestätigen im Stil der App statt confirm() des Browsers
function confirmDialog({ title, text, ok }) {
  return new Promise((resolve) => {
    const d = $('#dialog')
    $('#dlg-title').textContent = title; $('#dlg-text').textContent = text; $('#dlg-ok').textContent = ok
    openScrim('#dialog'); $('#dlg-ok').focus()
    const done = (v) => { closeScrim('#dialog'); d.onclick = d.onkeydown = null; resolve(v) }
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
  $('#tip').hidden = true
  world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.z})`
  drawGrid(view.x, view.y, view.z)
}
// Kamerafahrt, gleiche Uhr wie der Baum. Wer selbst scrollt, zoomt oder schiebt, übernimmt sofort
let cam = null, stopCam = null
// Weite Fahrten zoomen in gleichen Verhältnissen statt in gleichen Schritten, sonst rast der Anfang beim Heranzoomen
function moveView(to, dur, ease) {
  stopCam?.(); cam = null
  if (!dur) { Object.assign(view, to); applyView(); return }
  cam = { from: { ...view }, to: { ...view, ...to } }
  stopCam = tween(dur, (e, done) => {
    const a = cam.from.z, b = cam.to.z, m = Math.abs(b / a - 1) < 0.01 ? e : (a * Math.pow(b / a, e) - a) / (b - a)
    for (const k of ['x', 'y', 'z']) view[k] = mix(cam.from[k], cam.to[k], m)
    if (done) cam = null
    applyView()
  }, ease)
}
const holdView = () => { autoFit = false; stopCam?.(); cam = null }
const MIN_Z = 0.5, MAX_Z = 2.5
function zoomAt(cx, cy, factor) {
  holdView()
  const r = canvas.getBoundingClientRect()
  const px = cx - r.left, py = cy - r.top
  const z = Math.min(MAX_Z, Math.max(Math.min(MIN_Z, view.z), view.z * factor))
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
  // Höhe vom obersten bis zum untersten sichtbaren Teil, damit der Baum wirklich mittig sitzt
  const cardH = (b) => (hasCard(b) ? $(`#lane-heads .bcard[data-id="${b.id}"]`)?.offsetHeight || 80 : 0)
  const top = Math.min(...branches.map((b) => b.pos)) - 32, h = Math.max(...branches.map((b) => b.pos + Math.max(16, cardH(b) - 18))) + 8 - top
  const availH = r.height - 56 - 16
  if (r.width < 120 || availH < 80) return // Fläche verdeckt, z. B. Chat im Vollbild: der ResizeObserver holt es nach, sobald sie wieder da ist
  const z = Math.max(0.1, Math.min(1.15, (r.width - 48) / w, availH / h))
  moveView({ z, x: (r.width - w * z) / 2, y: 56 + Math.max(0, (availH - h * z) / 2) - top * z }, animate ? dur : 0)
}
// Hat man die Ansicht selbst gewählt, rückt sie nur so weit, bis die Karte samt Kreis rechts daneben zu sehen ist
// Leertaste: von überall zurück zu den offenen Chats, wie der Standort-Knopf in einer Karten-App (Lucas, 18.12.2026).
// Die Karten stehen mittig übereinander und sind alle ganz zu sehen, höchstens 1,4-fach vergrößert
const HOME_Z = 1.4, HOME_MS = 700
function goHome() {
  const r = canvas.getBoundingClientRect(), open = branches.filter(hasCard)
  if (r.width < 120 || r.height < 160 || !open.length) return false // Fläche verdeckt, z. B. Chat im Vollbild
  const cards = open.map((b) => ({ y: geo.get(b.id).y - 18, h: $(`#lane-heads .bcard[data-id="${b.id}"]`)?.offsetHeight || 80 }))
  const top = Math.min(...cards.map((c) => c.y)), h = Math.max(...cards.map((c) => c.y + c.h)) - top
  const z = Math.max(0.1, Math.min(HOME_Z, (r.width - 48) / CARD_W, (r.height - 2 * 56) / h))
  const cx = geo.get(open[0].id).cx + CARD_W / 2 // alle Karten stehen in einer Spalte
  holdView()
  moveView({ z, x: r.width / 2 - cx * z, y: r.height / 2 - (top + h / 2) * z }, HOME_MS, easeInOut)
  return true
}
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
  if (e.target.closest('.popover')) return
  e.preventDefault()
  if (e.ctrlKey || e.metaKey) zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002)))
  else { holdView(); view.x -= e.deltaX; view.y -= e.deltaY; applyView() }
}, { passive: false })
// Doppelklick auf die freie Fläche zeigt wieder den ganzen Baum (wie ⌘0)
canvas.addEventListener('dblclick', (e) => { if (!e.target.closest('.lane-head, .lane, .popover, .empty-project, button')) fit({ animate: true }) })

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
  if (z.replace) panes[at] = panes[at].w ? { type: 'chat', id, w: panes[at].w } : { type: 'chat', id }
  else {
    const pane = z.cur >= 0 ? panes.splice(z.cur, 1)[0] : { type: 'chat', id, ...(panes.some((p) => p.w) ? { w: avgPaneW() } : {}) }
    if (z.cur >= 0 && z.cur < at) at--
    panes.splice(at, 0, pane)
    fitPaneWidth()
  }
  focus = at
  render()
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) $('#panes').querySelectorAll('.pane')[at]?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' })
}

let drag = null
function endDrag() {
  drag = null; canvas.classList.remove('is-panning'); world.classList.remove('is-dragging')
  showSplit(null); dragChip.hidden = true
}
canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return
  const head = e.target.closest('.lane-head')
  if (head) { drag = { kind: 'lane', b: byId(head.dataset.id), sx: e.clientX, sy: e.clientY, p0: byId(head.dataset.id).pos, l0: byId(head.dataset.id).level, moved: false, add: e.shiftKey || e.metaKey }; try { canvas.setPointerCapture(e.pointerId) } catch {} return }
  if (e.target.closest('button, input, .popover, .lane')) return
  stopCam?.(); cam = null
  drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, x0: view.x, y0: view.y }
  canvas.classList.add('is-panning'); try { canvas.setPointerCapture(e.pointerId) } catch {}
})
canvas.addEventListener('pointermove', (e) => {
  if (!drag) return
  if (drag.kind === 'pan') { if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 4) return; drag.moved = true; holdView(); view.x = drag.x0 + e.clientX - drag.sx; view.y = drag.y0 + e.clientY - drag.sy; applyView(); return }
  const dy = (e.clientY - drag.sy) / view.z
  if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6) drag.moved = true
  if (!drag.moved) return
  const b = drag.b, over = overPanes(e.clientX, e.clientY)
  canvas.classList.add('is-panning')
  drag.split = over ? splitAt(e.clientX, b.id) : null
  showSplit(drag.split)
  dragChip.hidden = !over
  dragChip.textContent = b.name
  dragChip.style.translate = `${e.clientX}px ${e.clientY}px`
  world.classList.add('is-dragging')
  if (drag.desired == null && !selected.has(b.id)) { if (!drag.add) selected.clear(); else if (hasCard(b)) selected.add(b.id) }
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
  if (drag.target || !b.parent) return // die erste Linie bleibt auf Ebene 0
  // Einrasten beim Ziehen: ab der halben Etagenhöhe gleitet der Branch auf die nächste Etage
  // Wechsel erst ab 60 % der Etagenhöhe (weniger sprunghaft); über Main hinweg erst, wenn die Etage jenseits erreicht ist
  const steps = Math.sign(dy) * Math.floor(Math.abs(dy) / LANE + 0.4)
  let lvl = drag.l0 + steps
  if (lvl === 0) lvl = Math.sign(drag.l0) || b.side
  if (lvl === drag.lvl) return
  drag.lvl = lvl
  if (b.parent === rootLine().id) b.side = Math.sign(lvl)
  b.prefLevel = lvl
  relayout(280)
})
canvas.addEventListener('pointerup', (e) => {
  if (drag?.kind === 'lane' && !drag.moved) {
    if (drag.add && hasCard(drag.b)) toggleSelect(drag.b)
    else { clearSelect(); openBranch(drag.b.id, e.metaKey) }
  } else if (drag?.kind === 'pan' && !drag.moved) clearSelect() // Klick ins Leere
  else if (drag?.kind === 'lane' && drag.moved) {
    // Etage steht schon fest (beim Ziehen eingerastet). Über einer anderen Karte losgelassen: Merge dorthin
    const b = drag.b, target = drag.target && byId(drag.target), f = floatOf(b), split = drag.split
    endDrag()
    settle = f && { id: b.id, ...f }
    if (target && f) held = { b, f }; else settleFloat(b, f)
    if (split) dropSplit(split, b.id)
    else if (target) {
      pulse(target)
      const all = withSelected(b)
      if (all.length === 1) openBranch(b.id)
      openMerge(all, target)
      if ($('#merge').hidden) releaseHeld()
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

$('#graph').addEventListener('click', (e) => {
  const lane = e.target.closest('.lane'); if (!lane || swallowClick) return
  const id = lane.dataset.id, r = e.target.closest('.node-hit')?.dataset.round, wasOpen = panes.some((p) => p.id === id)
  clearSelect(); openBranch(id, e.metaKey)
  if (r) showRound(id, r, wasOpen) // Klick auf einen Punkt springt im Chat zu dieser Runde
})
// Hover auf einen Punkt: worum ging es in dieser Runde? Feste Größe, egal wie weit man herausgezoomt hat
$('#graph').addEventListener('mouseover', (e) => {
  const el = e.target.closest('.node-hit'), tip = $('#tip')
  if (!el || drag || picking) { tip.hidden = true; return }
  const b = byId(el.closest('.lane').dataset.id), r = +el.dataset.round, m = roundsOf(b)[r - b.from]
  const sub = b.checkpoint === r && b.checkpointNote ? b.checkpointNote : !m ? '' : m.r === 'merge' ? `${mergedName(m)} gemergt · ${entries(m.n)}` : clip(plain(m.t), 90)
  tip.innerHTML = `<strong>${b.checkpoint === r ? 'Checkpoint' : esc(b.name)} · Runde ${r}</strong>${sub ? `<span>${esc(sub)}</span>` : ''}`
  tip.hidden = false
  const n = el.getBoundingClientRect(), x = n.left + n.width / 2, y = n.top + n.height / 2, gap = Math.max(10, 8 * view.z)
  tip.style.left = Math.max(8, Math.min(x - tip.offsetWidth / 2, innerWidth - tip.offsetWidth - 8)) + 'px'
  tip.style.top = (y + gap + tip.offsetHeight > innerHeight - 8 ? y - gap - tip.offsetHeight : y + gap) + 'px'
})
$('#graph').addEventListener('mouseleave', () => ($('#tip').hidden = true))

// ---------- Merge ----------
// Kleiner Dialog über der App: drei Buttons, jeder mergt sofort in seiner Ausführlichkeit (Lucas, 18.12.2026)
let draft = null // aktueller Merge: Quellen und Ziel
const nameList = (list) => (list.length > 2 ? `${list.length} Branches` : list.map((b) => b.name).join(' und '))
const mergedName = (m) => (m.ids ? nameList(m.ids.map(byId).filter(Boolean)) : byId(m.from)?.name || m.name)
// src: ein Branch oder mehrere (Auswahl, „Alle mergen“)
function openMerge(src, target) {
  const list = [src || focusedBranch()].flat().filter((b) => b && b !== target); if (!list.length) return
  const sources = list.filter(hasCard); if (!sources.length) return
  const into = target || byId(sources[0].parent); if (!into) return
  draft = { sources, into }
  closeOverlays(); hideTip()
  $('#merge-title').textContent = `${nameList(sources)} in ${draft.into.name} mergen`
  const role = sources.some(isMain)
  $('#merge-note').hidden = !role; $('#merge-note').textContent = role ? `${into.name} ist danach der neue Main-Chat.` : ''
  openScrim('#merge'); $('#merge .merge-dialog').focus() // kein Button vorgewählt
}
$('#merge-all').onclick = () => {
  const all = openBranches()
  if (all.length) openMerge(all, mainChat()); else toast('Keine offenen Branches zum Mergen')
}
const closeMerge = () => { closeScrim('#merge'); releaseHeld() }
function releaseHeld() { if (held) { const { b, f } = held; held = null; settleFloat(b, f) } } // abgebrochen: Karte gleitet zurück
// Was in den Projekt-Stand geht. replaces = Thema, dessen alter Eintrag überschrieben wird.
// Bei einem Konflikt gilt der Wert aus dem Branch, der alte bleibt in jeder Stufe daneben lesbar: nichts verschwindet still.
// Stufen: short = nur Entscheidungen und Änderungen, normal = alle Ergebnisse, full = dazu frühere Werte und Verlauf
function mergeEntries(b, level) {
  if (isEmptyBranch(b) || isMain(b)) return [] // was in Main steht, ist schon im Projekt-Stand
  // Ohne vorbereiteten Vorschlag, z. B. wenn im Branch nur gefragt wurde: Notizen des Branches als neue Einträge
  const notes = (b.notes || []).filter((n) => !isHint(n) && !stateEntries.some((e) => plain(e.text) === n)) // was schon im Stand ist, nicht doppelt
  const { items, conflict } = proposals[b.id] || { items: (notes.length ? notes : [b.task || b.name]).map((n) => ({ type: 'new', kind: 'Ergebnis', text: esc(n), src: b.name + ' · Runde ' + tipRow(b) })) }
  const important = items.filter((i) => i.type === 'changed' || i.kind === 'Entscheidung')
  const list = level !== 'short' ? items : important.length || conflict ? important : items.slice(0, 1)
  const out = list.map((i) => {
    const old = i.text.match(/<del>(.*?)<\/del> → /)
    const text = old ? i.text.replace(old[0], '') + (level === 'full' ? ` (vorher ${old[1]})` : '') : i.text
    return { kind: i.kind, text, src: i.src, replaces: i.type === 'changed' ? topicOf(text) : null }
  })
  if (conflict) out.push({ kind: 'Daten', text: `${conflict.topic}: ${conflict.branch} (${byId(b.parent).name}: ${conflict.main})`, src: `${b.name} · ${conflict.branchSrc}`, replaces: conflict.topic })
  if (level === 'full') out.push({ kind: 'Ergebnis', text: `Verlauf ${esc(b.name)}: ${esc(b.task || b.name)}, Runde ${b.from} bis ${tipRow(b)}`, src: `${b.name} · Runde ${tipRow(b)}` })
  return out
}
const topicOf = (text) => (text.includes(': ') ? text.split(': ')[0] : null)
$('#merge').addEventListener('click', (e) => {
  if (e.target === e.currentTarget || e.target.closest('#merge-close')) return closeMerge()
  const level = e.target.closest('[data-detail]')?.dataset.detail
  if (level) startMerge(level)
})
const MERGE_MS = 450, RING_MS = 3600, FADE_MS = 400 // Ring: drei Umläufe zu 1,2 s, siehe .is-loading in merge.css
function pulse(b) {
  dropPulse = b.id; renderTree({ layout: false })
  setTimeout(() => { if (dropPulse === b.id) { dropPulse = null; renderTree({ layout: false }) } }, 520)
}
function dockCard(card, target, shift) {
  if (!card || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const g = geo.get(target.id), x = parseFloat(card.style.left), y = parseFloat(card.style.top) + shift
  const ghost = card.cloneNode(true)
  ghost.className = 'lane-head bcard is-docking'; ghost.removeAttribute('data-id'); ghost.querySelectorAll('.card-ports, .card-check').forEach((el) => el.remove())
  ghost.style.top = y + 'px'
  world.appendChild(ghost)
  ghost.animate([
    { translate: card.style.translate || '0 0', scale: 1, opacity: 1 }, // eine gezogene Karte startet dort, wo sie liegt
    { opacity: 1, offset: 0.35 },
    { translate: `${g.cx - x}px ${g.y - 18 - y}px`, scale: 0.8, opacity: 0 },
  ], { duration: MERGE_MS, easing: 'cubic-bezier(.215, .61, .355, 1)', fill: 'forwards' })
  setTimeout(() => ghost.remove(), MERGE_MS)
}
function startMerge(level) {
  const { sources, into: parent } = draft
  const cards = sources.map((b) => $(`#lane-heads .bcard[data-id="${b.id}"]`)?.cloneNode(true)) // Lage vor dem Merge
  held = settle = null; selected.clear(); closeMerge()
  const oldNotes = mergeRun?.into === parent && mergeRun.phase !== 'write' ? mergeRun.notes : parent.notes || []
  // Geht Main in einen Chat über, kommen dessen eigene Ergebnisse jetzt in den Projekt-Stand: er ist ab hier Main
  const oldMain = sources.find(isMain)
  const fresh = [...sources, ...(oldMain ? [parent] : [])].flatMap((b) => mergeEntries(b, level)).map(({ replaces, ...e }) => {
    const old = replaces ? stateEntries.findIndex((x) => topicOf(x.text) === replaces) : -1
    if (old >= 0) stateEntries.splice(old, 1) // neuer überschreibt älter
    return { ...e, fresh: Date.now() }
  })
  stateEntries.push(...fresh)
  if (oldMain?.name === 'Main') renameBranch(oldMain, 'Früheres Main')
  // Die Karte fasst neu zusammen: was gemergt wurde, dann das Wichtigste daraus, dann Früheres
  parent.notes = [...new Set([`${nameList(sources)} ${sources.length > 1 ? 'sind' : 'ist'} gemergt`, ...fresh.map((e) => plain(e.text)), ...(parent.notes || []).filter((n) => !isHint(n))])].slice(0, 3)
  // Der Merge ist im Ziel-Chat eine eigene Runde, auch mit mehreren Branches: sie teilen sich einen Merge-Punkt
  parent.to += 1; messages[parent.id].push({ ...M(sources[0].id, nameList(sources), fresh.length), ...(sources.length > 1 && { ids: sources.map((b) => b.id) }) })
  const targetSide = Math.sign(parent.level)
  for (const b of sources) {
    b.state = 'merged'; b.mergeRow = parent.to
    if (parent.id !== b.parent) b.into = parent.id
    delete b.prefLevel
    // Strang wechselt auf die Seite des Ziels, damit so wenig Überkreuzungen wie möglich entstehen (Lucas, 18.12.2026)
    if (targetSide) subtreeOf(branches, b.id).forEach((d) => { if (d !== rootLine()) { d.side = targetSide; delete d.prefLevel } })
    delete proposals[b.id]
  }
  if (oldMain) { parent.state = 'main'; delete proposals[parent.id] }
  // Ziel-Chat automatisch rechts öffnen und gemergte (nur lesbare) Chats schließen (Lucas, 18.12.2026)
  const mergedIds = new Set(sources.map((b) => b.id))
  if (panes.some((p) => p.id === parent.id)) {
    panes = panes.filter((p) => !mergedIds.has(p.id))
    focus = panes.findIndex((p) => p.id === parent.id)
  } else {
    const first = mergedIds.has(panes[focus]?.id) ? focus : panes.findIndex((p) => mergedIds.has(p.id))
    const at = first >= 0 ? first : focus
    panes[at] = { ...panes[at], type: 'chat', id: parent.id }
    panes = panes.filter((p, idx) => idx === at || !mergedIds.has(p.id))
    focus = panes.findIndex((p) => p.id === parent.id)
  }
  if (panes.length === 1) delete panes[0].w
  $('#window').classList.remove('right-closed')
  fitPaneWidth()
  bumpUsage(3, 1)
  const done = `${oldMain ? `${parent.name} ist jetzt der Main-Chat` : `${nameList(sources)} in ${parent.name} gemergt`} · ${entries(fresh.length)} im Projekt-Stand`
  mergeRun = { into: parent, notes: oldNotes, phase: 'ring' }
  const shift = renderTree({ dur: MERGE_MS })
  cards.forEach((card) => dockCard(card, parent, shift))
  reveal(parent, MERGE_MS)
  render()
  showMergeRun(mergeRun, done, `Kontext aus ${nameList(sources)} wird in ${parent.name} eingefügt …`)
}
// Ring, Ausblenden, Neuschreiben. Alles schon gemergt: Wechselt man das Projekt oder lädt neu, fehlt nur der Rest der Animation
function showMergeRun(run, done, busy) {
  const b = run.into, total = RING_MS + FADE_MS + (1 + b.notes.length) * LINE_MS + 600 // Puffer, damit auch bei wenig Bildern pro Sekunde die letzte Zeile fertig wird
  const at = (ms, fn) => setTimeout(() => { if (mergeRun === run) fn() }, ms)
  toast(busy, null, total + 500)
  at(RING_MS, () => { run.phase = 'fade'; renderTree({ layout: false }) })
  at(RING_MS + FADE_MS, () => {
    const card = $(`#lane-heads .bcard[data-id="${b.id}"]`), h = card?.offsetHeight
    run.phase = 'write'; renderTree({ layout: false })
    if (card && h !== card.offsetHeight) card.animate([{ height: h + 'px' }, { height: card.offsetHeight + 'px' }], { duration: 240, easing: 'ease-out' })
  })
  at(total, () => { mergeRun = null; pulse(b); toast(done) })
}

// ---------- Abzweigen ----------
function openFork(anchor) {
  const f = focusedBranch(); if (!f) return
  const pop = $('#fork-pop')
  $('#fork-sub').textContent = `Kennt alles aus ${f.name}${upTo(f.to)}.`
  $('#fork-name').value = freeName('Neuer Branch')
  openScrim('#fork')
  // direkt unter dem Button, innerhalb der Fläche
  const b = anchor.getBoundingClientRect(), c = canvas.getBoundingClientRect()
  pop.style.top = c.top + Math.min(b.bottom - c.top + 6, c.height - pop.offsetHeight - 8) + 'px'
  pop.style.left = c.left + Math.max(8, Math.min(b.left - c.left, c.width - pop.offsetWidth - 8)) + 'px'
  pop.style.right = 'auto'
  $('#fork-name').select()
}
// Seite eines neuen Branches: Unterbranches folgen ihrem Eltern-Branch, direkt von Main geht es auf die leerere Seite
function sideFor(p) {
  if (p.parent) return p.side || 1
  const up = branches.filter((o) => o.side === -1).length, down = branches.filter((o) => o.side === 1).length
  return up < down ? -1 : 1
}
// Gleichnamige Branches sind im Baum und in „X in Y gemergt“ nicht zu unterscheiden: „Neuer Branch 2“
function freeName(name, self) {
  let n = name
  for (let k = 2; branches.some((b) => b !== self && b.name === n); k++) n = `${name} ${k}`
  return n
}
function doFork() {
  const f = focusedBranch(); const name = freeName($('#fork-name').value.trim() || 'Neuer Branch')
  const id = 'b' + branches.length + name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  branches.push({ id, name, parent: f.id, fork: f.to, from: f.to + 1, to: f.to, state: 'open', task: name, notes: [KNOWS + f.name + upTo(f.to)], pos: f.pos, side: sideFor(f) })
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

// ---------- Panes: Klicks, Breite ziehen und Senden ----------
$('#panes').addEventListener('pointerdown', (e) => {
  const g = e.target.closest('[data-pane-grip]')
  if (g) {
    e.preventDefault()
    const idx = +g.dataset.paneGrip, els = [...$('#panes').querySelectorAll('.pane')]
    const ws = els.map((el) => el.getBoundingClientRect().width)
    const a0 = ws[idx - 1], b0 = ws[idx], pair = a0 + b0, minW = Math.min(PANE_MIN_DRAG, pair / 2), sx = e.clientX
    document.body.classList.add('is-resizing'); g.classList.add('is-active')
    const move = (m) => {
      const na = Math.max(minW, Math.min(pair - minW, a0 + m.clientX - sx))
      ws[idx - 1] = na; ws[idx] = pair - na
      els.forEach((el, k) => { panes[k].w = ws[k]; el.style.flex = `${ws[k]} 1 0px` })
    }
    const up = () => {
      document.body.classList.remove('is-resizing'); g.classList.remove('is-active')
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up)
      save()
    }
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up)
    return
  }
  const pane = e.target.closest('[data-pane]'); if (!pane) return
  const i = +pane.dataset.pane
  if (i !== focus && !e.target.closest('button')) { focus = i; renderTree(); renderSidebar(); updateToolbar() }
})
$('#panes').addEventListener('click', (e) => {
  const comp = e.target.closest('.composer')
  if (comp && !e.target.closest('button, textarea')) comp.querySelector('textarea').focus()
  const t = e.target.closest('button'); if (!t) return
  if (t.dataset.goto) { focus = +t.closest('[data-pane]').dataset.pane; return openBranch(t.dataset.goto) }
  if (t.dataset.end != null) { const m = t.closest('.pane').querySelector('.messages'); m.scrollTo({ top: m.scrollHeight, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); return }
  if (t.dataset.dummy) { toast(`${t.dataset.dummy}: im Entwurf nur Attrappe`); return }
  if (t.dataset.footFork != null) { const i = +t.dataset.footFork; focus = i
    const open = () => openFork($(`[data-pane="${i}"] [data-foot-fork]`) || t), wasFull = showTree()
    renderTree(); updateToolbar()
    wasFull ? Promise.allSettled($('#window').getAnimations().map((a) => a.finished)).then(open) : open() // erst aufklappen lassen, dann neben dem Button öffnen
    return }
  if (t.dataset.footMerge != null) { const b = byId(panes[+t.dataset.footMerge].id); showTree(); startPick(b); return }
  if (t.dataset.close != null) { panes.splice(+t.dataset.close, 1); if (panes.length === 1) delete panes[0].w; focus = Math.min(focus, panes.length - 1); fitPaneWidth(); render() }
  else if (t.dataset.switch != null) {
    // Chat wechseln: alle Chats des Projekts, Main zuerst, der offene mit Häkchen
    if (!$('#menu').hidden && menuAnchor === t) return closeMenu()
    const i = +t.dataset.switch, cur = panes[i].id
    const label = (o) => `<span class="switch-check">${o.id === cur ? icon('check') : ''}</span><span class="switch-name">${esc(o.name)}</span>${isMain(o) && o.name !== 'Main' ? '<span class="switch-state">Main</span>' : o.state === 'merged' ? '<span class="switch-state">gemergt</span>' : o.state === 'discarded' ? '<span class="switch-state">verworfen</span>' : ''}`
    const list = [mainChat(), ...branches.filter((o) => !isMain(o) && hasCard(o)), ...branches.filter((o) => !hasCard(o))]
    openMenu(t, list.map((o) => [label(o), () => { focus = i; openBranch(o.id) }]), 'left')
    $('#menu').querySelectorAll('.menu-item')[list.findIndex((o) => o.id === cur)]?.focus() // Fokus auf dem offenen Chat
  }
  else if (t.dataset.splitPick != null) {
    // Split: Menü mit allen Chats, die noch nicht offen sind; Auswahl öffnet sich in einer Pane daneben
    if (!$('#menu').hidden && menuAnchor === t) return closeMenu()
    const open = new Set(panes.map((p) => p.id))
    const list = [mainChat(), ...branches.filter((o) => !isMain(o) && hasCard(o)), ...branches.filter((o) => !hasCard(o))].filter((o) => !open.has(o.id))
    if (!list.length) return toast('Alle Chats sind schon offen')
    openMenu(t, list.map((o) => [`<span class="switch-name">${esc(o.name)}</span>${isMain(o) && o.name !== 'Main' ? '<span class="switch-state">Main</span>' : o.state === 'merged' ? '<span class="switch-state">gemergt</span>' : o.state === 'discarded' ? '<span class="switch-state">verworfen</span>' : ''}`, () => { focus = +t.dataset.splitPick; openBranch(o.id, true) }]))
  }
  else if (t.dataset.model != null) {
    if (!$('#menu').hidden && menuAnchor === t) return closeMenu()
    const b = byId(panes[+t.dataset.model].id)
    const pick = (key, cur, val, label) => [`<span class="switch-check">${val === cur ? icon('check') : ''}</span><span class="switch-name">${label}</span>`, () => { b[key] = val; renderPanes(); save() }]
    openMenu(t, [...Object.entries(MODELS).map(([v, l]) => pick('model', modelOf(b), v, l)), '-', ...Object.entries(EFFORTS).map(([v, [l]]) => pick('effort', effortOf(b), v, `Aufwand ${l.toLowerCase()}`))])
  }
  else if (t.dataset.full != null) toggleFull()
})
// Neuer Name gilt überall, wo der alte stand: Karte, Hinweise anderer Karten, Quellen im Projekt-Stand
function renameBranch(b, name) {
  const old = b.name; b.name = freeName(name, b)
  if (b.task === old) b.task = b.name
  const note = (n) => (n === `${old} ist gemergt` ? `${b.name} ist gemergt` : n.endsWith(' sind gemergt') ? n.slice(0, -13).split(' und ').map((x) => (x === old ? b.name : x)).join(' und ') + ' sind gemergt' : n === KNOWS + old || n.startsWith(KNOWS + old + ' bis ') ? KNOWS + b.name + n.slice((KNOWS + old).length) : n)
  branches.forEach((o) => { if (o.notes) o.notes = o.notes.map(note) })
  for (const e of [...stateEntries, ...Object.values(proposals).flatMap((p) => p.items)]) if (e.src.startsWith(old + ' · ')) e.src = b.name + e.src.slice(old.length)
}
// Umbenennen direkt im Pane-Kopf: Enter übernimmt, Esc bricht ab
function startRename(i) {
  const b = byId(panes[i]?.id); const span = $(`[data-pane="${i}"] .pane-head .title`); if (!b || !span) return
  const input = Object.assign(document.createElement('input'), { className: 'title-input', value: b.name, maxLength: 60 })
  input.setAttribute('aria-label', 'Name des Branches')
  span.replaceWith(input); input.select()
  let done = false
  const finish = (ok) => {
    if (done) return; done = true
    const n = input.value.trim()
    if (ok && n && n !== b.name) { renameBranch(b, n); render() } else renderPanes()
  }
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') finish(true); if (e.key === 'Escape') { e.stopPropagation(); finish(false) } })
  input.addEventListener('blur', () => finish(true))
}
$('#panes').addEventListener('dblclick', (e) => {
  if (e.target.closest('[data-pane-grip]')) {
    panes.forEach((p) => delete p.w)
    $('#panes').querySelectorAll('.pane').forEach((el) => (el.style.flex = '1 1 0px'))
    return save()
  }
  const title = e.target.closest('.pane-head .title'); if (!title) return
  const i = +title.closest('[data-pane]').dataset.pane
  if (panes[i].type === 'chat') startRename(i)
})
// Pane-Breite ändert sich (Leisten, Griff, Projektwechsel): Composer-Höhe neu messen
new ResizeObserver(() => {
  $('#panes').querySelectorAll('.composer textarea').forEach((ta) => ta.value && autosize(ta))
  $('#panes').querySelectorAll('.messages').forEach(markEnd)
}).observe($('#panes'))
$('#panes').addEventListener('input', (e) => {
  const ta = e.target; if (!ta.matches('.composer textarea')) return
  drafts[ta.form.dataset.id] = ta.value
  ta.form.querySelector('.send').disabled = !ta.value.trim()
  autosize(ta); save()
})
$('#panes').addEventListener('submit', (e) => {
  e.preventDefault()
  const form = e.target, text = form.querySelector('textarea').value.trim(); if (!text) return
  // Alles festhalten, was die Antwort braucht: bis sie kommt, kann ein anderes Projekt offen sein
  const b = byId(form.dataset.id), d = { messages, proposals, stateEntries }, list = messages[b.id]
  const wait = { r: 'claude', t: '<p>…</p>', typing: true }
  delete drafts[b.id]
  const box = form.closest('.pane').querySelector('.messages'); box.scrollTop = box.scrollHeight // eigene Nachricht immer sichtbar
  list.push(U(text), wait)
  b.to += 1
  const r = b.to, rest = (b.notes || []).filter((n) => !n.startsWith(LAST) && n !== NOTHING)
  if (/^Neuer Branch( \d+)?$/.test(b.task)) b.task = clip(text, 40) // Thema für den Merge, auf der Karte steht der Name
  b.notes = [LAST + clip(text, 36), ...rest].slice(0, 2)
  bumpUsage(2, 1)
  render()
  setTimeout(() => {
    const a = mockReply(text, b, d.stateEntries, list.filter((m) => m.r === 'claude').length - 1)
    list[list.indexOf(wait)] = C(a.text, a.kind ? [[a.type, `${a.kind} · ${clip(text, 24)}`]] : undefined)
    if (a.kind) {
      const entry = { kind: a.kind, text: esc(clip(text, 60)), src: `${b.name} · Runde ${r}` }
      if (b.state !== 'main') (d.proposals[b.id] ||= { items: [] }).items.push({ type: a.type, ...entry })
      else {
        const old = a.type === 'changed' ? d.stateEntries.findIndex((x) => topicOf(x.text) === topicOf(entry.text)) : -1
        if (old >= 0) d.stateEntries.splice(old, 1) // neuer überschreibt älter
        d.stateEntries.push({ ...entry, fresh: Date.now() })
      }
    }
    if (d.messages === messages) render(); else save()
  }, 900)
})
$('#panes').addEventListener('keydown', (e) => {
  if (e.target.matches('textarea') && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); e.target.form.requestSubmit() }
})

// Attrappen-Antwort aus den Textbausteinen in data.js. Eine Frage legt nichts fest, also auch kein Eintrag.
function mockReply(text, b, state, n) {
  const kind = /\?\s*$/.test(text) ? null : /nimm|entscheid|passt|ja,|machen wir|festleg/i.test(text) ? 'Entscheidung' : /\d/.test(text) ? 'Daten' : 'Ergebnis'
  const set = REPLIES[!kind ? 'frage' : kind === 'Entscheidung' ? 'entscheidung' : 'ergebnis'], topic = topicOf(esc(text))
  const known = kind && topic && state.find((e) => topicOf(e.text) === topic) // „Kontakt: …“ ersetzt den Eintrag mit demselben Thema
  return {
    kind: known ? known.kind : kind, text: set[n % set.length](clip(text, 48), b.name, b.state === 'main' ? 'in den Projekt-Stand' : 'beim Merge in den Projekt-Stand'),
    type: known ? 'changed' : 'new',
  }
}

// ---------- Speichern im Browser ----------
const KEY = 'branch-ai-draft-v2', OLD_KEY = 'branch-ai-draft-v1'
let saveTimer = null // gesetzt, solange eine Änderung noch nicht gespeichert ist
// Offene Chats gehören zum Projekt: beim Zurückkehren stehen dieselben nebeneinander
function keepView() { const d = DATA[projects[activeProject]?.name]; if (d?.messages === messages) d.view = { panes: panes.map((p) => ({ type: 'chat', id: p.id, ...(p.w ? { w: p.w } : {}) })), focus } }
function save() { keepView(); clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 200) }
function snapshot() {
  const s = JSON.parse(JSON.stringify({ DATA, projects, activeProject, fs }))
  for (const d of Object.values(s.DATA)) for (const id in d.messages) d.messages[id] = d.messages[id].filter((m) => !m.typing)
  return s
}
function saveNow() {
  clearTimeout(saveTimer); saveTimer = null
  try { localStorage.setItem(KEY, JSON.stringify(snapshot())) } catch {} // Speicher voll oder gesperrt: weiterarbeiten
}
function applyState(s) {
  mergeRun = null
  Object.keys(DATA).forEach((k) => delete DATA[k]); Object.assign(DATA, s.DATA); Object.assign(fs, s.fs)
  projects.splice(0, projects.length, ...s.projects); activeProject = Math.max(0, Math.min(s.activeProject || 0, projects.length - 1))
}
function restore() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY)); if (s) return applyState(s)
    // Stand von vor den langen Beispieltexten (18.12.2026): eigene Projekte mitnehmen, die Beispiele neu. Der alte Stand bleibt liegen.
    const old = JSON.parse(localStorage.getItem(OLD_KEY)); if (!old) return
    for (const p of old.projects) if (!EXAMPLES.includes(p.name)) { projects.push(p); if (old.DATA[p.name]) DATA[p.name] = old.DATA[p.name] }
  } catch { localStorage.removeItem(KEY) }
}
// Beispiele wieder wie am Anfang: Chats, Branches, Merges, Projekt-Stand. Eigene Projekte bleiben. Lässt sich im Hinweis zurücknehmen.
function resetExamples(names) {
  mergeRun = null
  const before = snapshot(), fresh = JSON.parse(DEFAULTS), here = projects[activeProject].name
  names.forEach((n) => { const own = DATA[n]?.side; DATA[n] = fresh[n]; if (own?.length) DATA[n].side = own; // eigene Notizen und Dateien bleiben
    if (!projects.some((p) => p.name === n)) projects.splice(EXAMPLES.indexOf(n), 0, { name: n, full: true }) })
  activeProject = projects.findIndex((p) => p.name === here)
  showProject()
  toast(names.length === 1 ? `„${names[0]}“ ist wieder im Ausgangszustand` : 'Alle Beispiele sind wieder im Ausgangszustand', ['Rückgängig', () => { applyState(before); showProject() }], 10000)
}
function showProject() { const p = projects[activeProject]; if (p.full && DATA[p.name]) loadProject(p.name); else renderTabs(); save() }
// Nach dem automatischen Neuladen dieselben Chats wieder öffnen
const VIEW_KEY = 'branch-ai-view'
function restoreView() {
  try {
    const v = JSON.parse(sessionStorage.getItem(VIEW_KEY)); sessionStorage.removeItem(VIEW_KEY)
    if (!v || v.activeProject !== activeProject || !v.panes.length || !v.panes.every((p) => byId(p.id))) return
    panes = v.panes; focus = v.focus
    if (v.sideW) setLeftSideW(v.sideW)
    if (v.leftOpen) $('#window').classList.remove('left-closed')
    if (v.full) toggleFull(true)
    if (v.home) setHome(true)
  } catch {}
}

// ---------- Neues Projekt: erster Chat ----------
function startProject(name) {
  DATA[name] = {
    open: 'main',
    branches: [{ id: 'main', name: 'Main', parent: null, from: 1, to: 0, state: 'main', pos: 280, task: name, notes: [NOTHING] }],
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
  if (!e.target.closest('#menu, [data-split-pick], [data-switch], [data-model], #home-sort')) closeMenu()
  if (!e.target.closest('#usage-pop, #open-usage')) closeUsage()
})
// Beim Drücken schließen, nicht beim Klick: Das Popover kann unter dem Zeiger aufgehen, dann zählte schon das Loslassen als Klick daneben
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#fork-pop, [data-foot-fork]')) closeFork() })
const toggleLeft = () => {
  const win = $('#window'), opened = !win.classList.toggle('left-closed')
  if (opened) {
    const maxW = maxLeftSideW()
    if (maxW >= SIDE_MIN && leftSideW > maxW) setLeftSideW(maxW)
  }
  fitPaneWidth()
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

// Einstellungen: Seite über der App, links Bereiche, rechts Optionen.
let settingsTab = 'general'
const SETTINGS = {
  general: ['Allgemein', 'settings'],
  model: ['Modell', 'monitor'],
  data: ['Beispieldaten', 'reset'],
}
const seg = (key, cur, opts) => `<div class="segmented" role="radiogroup" data-set="${key}">${opts.map(([v, l, off]) => `<button type="button" role="radio" data-val="${v}" aria-checked="${v === cur}"${off ? ' disabled' : ''}>${l}</button>`).join('')}</div>`
const row = (title, sub, control) => `<div class="set-row"><div class="set-text"><div class="set-title">${title}</div>${sub ? `<div class="set-sub">${sub}</div>` : ''}</div>${control}</div>`
const resetBtn = (what, off) => `<button class="btn btn-secondary${off ? '' : ' danger-text'}" type="button" data-set-reset="${what}"${off ? ' disabled' : ''}>Zurücksetzen …</button>`
function renderSettings() {
  const here = projects[activeProject].name, example = EXAMPLES.includes(here)
  $('#settings-nav').innerHTML = Object.entries(SETTINGS).map(([k, [n, i]]) => `<button class="place${k === settingsTab ? ' is-active' : ''}" data-set-tab="${k}">${icon(i)}<span>${n}</span></button>`).join('')
  $('#settings-heading').textContent = SETTINGS[settingsTab][0]
  $('#settings-body').innerHTML = {
    general: row('Erscheinungsbild', 'System folgt der Einstellung von macOS.', seg('mode', modePref, [['system', 'System'], ['light', 'Hell'], ['dark', 'Dunkel']]))
      + row('Sprache', 'Den Entwurf gibt es bisher nur auf Deutsch.', seg('lang', 'de', [['de', 'Deutsch'], ['en', 'English', true]])),
    model: row('Standardmodell', 'Gilt für alle Chats, in denen du nichts anderes gewählt hast.', seg('model', prefs.model, Object.entries(MODELS)))
      + row('Aufwand', 'Mehr Aufwand denkt länger nach.', seg('effort', prefs.effort, Object.entries(EFFORTS).map(([v, [l]]) => [v, l]))),
    data: row(example ? `„${esc(here)}“ zurücksetzen` : 'Dieses Projekt zurücksetzen', example ? 'Holt die ursprünglichen Chats, Branches und den Projekt-Stand zurück. Deine Notizen und Dateien links bleiben.' : `Geht nur bei den drei Beispielen. „${esc(here)}“ ist dein eigenes Projekt.`, resetBtn('one', !example))
      + row('Alle Beispiele zurücksetzen', 'Alle drei Beispielprojekte wie am Anfang, auch geschlossene. Eigene Projekte bleiben.', resetBtn('all')),
  }[settingsTab]
}
function openSettings() { closeOverlays(); hideTip(); openScrim('#settings'); renderSettings(); $('#settings-nav .is-active')?.focus() }
const closeSettings = () => closeScrim('#settings')
$('#open-settings').onclick = openSettings
$('#settings-close').onclick = closeSettings
$('#settings').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) return closeSettings() // Klick neben die Seite schließt
  const tab = e.target.closest('[data-set-tab]'); if (tab) { settingsTab = tab.dataset.setTab; renderSettings(); $('#settings-nav .is-active')?.focus(); return }
  const opt = e.target.closest('[data-val]')
  if (opt) {
    const key = opt.closest('[data-set]').dataset.set
    if (key === 'mode') setMode(opt.dataset.val)
    else if (key in prefs) setPref(key, opt.dataset.val)
    renderSettings()
    return $(`[data-set="${key}"] [aria-checked="true"]`)?.focus()
  }
  const reset = e.target.closest('[data-set-reset]'); if (!reset) return
  const names = reset.dataset.setReset === 'one' ? [projects[activeProject].name] : EXAMPLES
  confirmDialog({
    title: names.length === 1 ? `„${names[0]}“ zurücksetzen?` : 'Alle Beispiele zurücksetzen?',
    text: `Alles, was du dort geschrieben, abgezweigt und gemergt hast, wird durch die ursprünglichen Beispiel-Chats ersetzt. Deine Notizen und Dateien in der linken Leiste bleiben.${names.length === 1 ? '' : ' Eigene Projekte bleiben.'}`,
    ok: 'Zurücksetzen',
  }).then((ok) => { if (ok) { closeSettings(); resetExamples(names) } })
})
document.addEventListener('keydown', (e) => {
  if (!$('#dialog').hidden) return
  if (!$('#finder').hidden) return finderKey(e)
  if (!$('#preview').hidden) { if (e.key === 'Escape') { e.preventDefault(); closeScrim('#preview') } return }
  if (!$('#merge').hidden) { if (e.key === 'Escape') { e.preventDefault(); closeMerge() } return }
  if (!$('#fork').hidden) { if (e.key === 'Escape') { e.preventDefault(); closeFork() } return }
  if (!$('#settings').hidden) { if (e.key === 'Escape') { e.preventDefault(); closeSettings() } return }
  if (e.metaKey && e.key === ',') { e.preventDefault(); return openSettings() }
  const run = e.metaKey && (e.code === 'KeyB' ? (e.altKey ? toggleRight : toggleLeft) : e.code === 'KeyO' ? openFinder
    : e.key === '0' ? () => fit({ animate: true }) : e.key === '=' || e.key === '+' ? () => zoomCenter(1.2) : e.key === '-' ? () => zoomCenter(1 / 1.2) : null)
  if (run) { e.preventDefault(); return run() }
  // Nur wenn man nicht tippt. Ein offenes Menü und laufendes Ziehen behalten die Leertaste
  if (e.code === 'Space' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey && !editable(e.target) && !homeOpen && $('#menu').hidden && !drag) {
    if (e.repeat || goHome()) e.preventDefault()
    return
  }
  if (e.key !== 'Escape') return
  if (e.target.matches('input, textarea')) e.target.blur(); else { closeOverlays(); clearSelect() }
})

// Linke Leiste ziehen: Breite verstellen, ganz nach links klappt ein, vom linken Rand herausziehen öffnet sie wieder
function startLeftResize(e, fromClosed) {
  e.preventDefault()
  const win = $('#window'), g = $('#grip-left'), prevW = leftSideW, maxW = maxLeftSideW()
  if (fromClosed && maxW < SIDE_MIN) return toast('Kein Platz für die linke Leiste: erst einen Chat schließen')
  const sx = e.clientX, w0 = fromClosed ? 0 : leftSideW
  const rightOff = win.classList.contains('right-closed') || win.classList.contains('is-empty'), full = win.classList.contains('chat-full')
  let lastRaw = w0
  document.body.classList.add('is-resizing'); g.classList.add('is-active')
  const clampRight = (w) => {
    if (rightOff || full) return
    win.style.setProperty('--pane-min', TREE_TIGHT + 'px'); treeMin = TREE_TIGHT
    const cur = $('#panes').getBoundingClientRect().width, maxC = Math.max(0, innerWidth - w - GRIP - TREE_TIGHT)
    if (cur > maxC) win.style.setProperty('--chat-w', maxC + 'px')
  }
  const move = (m) => {
    const raw = w0 + m.clientX - sx
    lastRaw = raw
    if (fromClosed ? raw < 12 : raw < SIDE_SNAP) { win.classList.add('left-closed'); return }
    const w = Math.max(fromClosed ? 24 : SIDE_MIN, Math.min(maxW, raw))
    win.classList.remove('left-closed')
    setLeftSideW(w)
    clampRight(w)
  }
  const up = () => {
    document.body.classList.remove('is-resizing'); g.classList.remove('is-active')
    removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up)
    if (win.classList.contains('left-closed') || lastRaw < (fromClosed ? 40 : SIDE_SNAP)) { win.classList.add('left-closed'); setLeftSideW(prevW) }
    else if (leftSideW < SIDE_MIN) { const w = Math.min(fromClosed ? Math.max(SIDE_MIN, prevW) : SIDE_MIN, maxW); setLeftSideW(w); clampRight(w) }
  }
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up)
}
$('#grip-left').addEventListener('pointerdown', (e) => startLeftResize(e, false))
$('#edge-left').addEventListener('pointerdown', (e) => startLeftResize(e, true))
$('#grip-left').addEventListener('dblclick', () => {
  const maxW = maxLeftSideW()
  if (maxW < SIDE_MIN) return
  setLeftSideW(Math.min(SIDE_DEF, maxW))
  fitPaneWidth()
})

// Pane-Breite ziehen; Doppelklick setzt die Breite zurück
$('#grip').addEventListener('pointerdown', (e) => {
  e.preventDefault()
  const sx = e.clientX, w0 = $('#panes').getBoundingClientRect().width
  const g = $('#grip'), win = $('#window').style
  win.setProperty('--pane-min', TREE_TIGHT + 'px'); treeMin = TREE_TIGHT
  document.body.classList.add('is-resizing'); g.classList.add('is-active')
  const move = (m) => {
    const maxC = Math.max(0, innerWidth - leftW() - GRIP - TREE_TIGHT)
    const minC = Math.min(maxC, minPanesW())
    win.setProperty('--chat-w', Math.min(maxC, Math.max(minC, w0 + sx - m.clientX)) + 'px')
  }
  const up = () => { document.body.classList.remove('is-resizing'); g.classList.remove('is-active'); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up) }
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up)
})
$('#grip').addEventListener('dblclick', () => { panes.forEach((p) => delete p.w); fitPaneWidth(); renderPanes(); save() })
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
let activeProject = 0, homeOpen = false
function renderTabs() {
  $('#tabs').innerHTML = projects.map((p, k) => `
    <div class="tab${!homeOpen && k === activeProject ? ' is-active' : ''}" role="tab" aria-selected="${!homeOpen && k === activeProject}" data-tab="${k}" title="${esc(p.name)}"><span class="tab-name">${esc(p.name)}</span>
      <button class="tab-close" data-tab-close="${k}" title="Projekt schließen">${icon('x')}</button></div>`).join('')
  $('#home').classList.toggle('is-on', homeOpen)
  $('#home').setAttribute('aria-pressed', homeOpen)
  const p = projects[activeProject]
  $('#window').classList.toggle('is-empty', !p.full)
  document.body.classList.toggle('is-empty-project', !p.full)
  $('#empty-project').hidden = !!p.full
  $('#empty-name').textContent = p.name
  document.title = homeOpen ? 'Übersicht · Branch AI' : `${p.name} · Branch AI`
}
function activateProject(k) {
  if (k !== activeProject) mergeRun = null
  save()
  const changed = k !== activeProject, wasHome = homeOpen
  activeProject = k; homeOpen = false
  $('#window').hidden = false; $('#home-view').hidden = true
  closeOverlays(); closeMerge(); selected.clear(); updateToolbar()
  if (!projects[k].full) showTree() // „Ersten Chat starten“ steht auf der Baumfläche, im Vollbild wäre es unsichtbar
  if (changed && projects[k].full) loadProject(projects[k].name)
  else { renderTabs(); if (wasHome && projects[k].full) { fitPaneWidth(); if (autoFit) fit() } }
  $('.tab.is-active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
function openProjectByName(name) {
  const k = projects.findIndex((p) => p.name === name)
  if (k >= 0) return activateProject(k)
  projects.push({ name, full: !!DATA[name] })
  activateProject(projects.length - 1)
}
$('#tabs').addEventListener('click', (e) => {
  const close = e.target.closest('[data-tab-close]')
  if (close) {
    if (projects.length === 1) return toast('Ein Projekt bleibt immer offen')
    const k = +close.dataset.tabClose
    projects.splice(k, 1)
    if (k === activeProject) {
      activeProject = Math.max(0, k - 1)
      if (homeOpen) { renderTabs(); renderHome(); return save() }
      const nextIdx = activeProject; activeProject = -1; return activateProject(nextIdx)
    }
    if (activeProject > k) activeProject--
    renderTabs(); if (homeOpen) renderHome(); return save()
  }
  const tab = e.target.closest('[data-tab]'); if (tab) activateProject(+tab.dataset.tab)
})

// ---------- Usage-Indikator oben rechts (Lucas, 18.12.2026) ----------
const USAGE_KEY = 'branch-ai-usage', USAGE_C = 2 * Math.PI * 6.5
const usage = { session: 82, weekly: 54 }
try { Object.assign(usage, JSON.parse(localStorage.getItem(USAGE_KEY))) } catch {}
const usageLevel = (pct) => (pct >= 80 ? 'is-high' : pct >= 70 ? 'is-warn' : '')
function renderUsage() {
  const btn = $('#open-usage'), arc = $('#usage-arc')
  if (!btn || !arc) return
  const p = Math.max(0, Math.min(100, usage.session))
  arc.style.strokeDasharray = USAGE_C.toFixed(2)
  arc.style.strokeDashoffset = (USAGE_C * (1 - p / 100)).toFixed(2)
  btn.classList.remove('is-warn', 'is-high')
  const lvl = usageLevel(p); if (lvl) btn.classList.add(lvl)
  btn.dataset.title = `Nutzung · ${p} %`
  const pop = $('#usage-pop')
  if (!pop || pop.hidden) return
  const wLvl = usageLevel(usage.weekly)
  const msgCount = branches ? Object.values(messages || {}).reduce((s, list) => s + list.filter((m) => m.r === 'user').length, 0) : 0
  const openCount = branches ? branches.filter(hasCard).length : 0
  pop.innerHTML = `
    <div class="usage-head"><strong>Nutzung</strong><span class="usage-plan">${MODELS[prefs.model]}</span></div>
    <div class="usage-meter">
      <div class="usage-row"><span>Aktuelle Sitzung</span><span class="usage-pct ${lvl}">${p} %</span></div>
      <div class="usage-bar ${lvl}"><i style="width:${p}%"></i></div>
      <span class="usage-sub">Zurückgesetzt in 1 Std. 42 Min.</span>
    </div>
    <div class="usage-meter">
      <div class="usage-row"><span>Wöchentliches Limit</span><span class="usage-pct ${wLvl}">${usage.weekly} %</span></div>
      <div class="usage-bar ${wLvl}"><i style="width:${usage.weekly}%"></i></div>
      <span class="usage-sub">Zurückgesetzt am Mo, 09:00</span>
    </div>
    <div class="usage-sep"></div>
    <div class="usage-foot"><span>${msgCount} Nachrichten · ${openCount} offen</span><button class="btn btn-ghost" type="button" id="usage-settings">Modell …</button></div>`
}
function bumpUsage(s = 2, w = 1) {
  usage.session = Math.min(100, usage.session + s)
  usage.weekly = Math.min(100, usage.weekly + w)
  try { localStorage.setItem(USAGE_KEY, JSON.stringify(usage)) } catch {}
  renderUsage()
}
function closeUsage() {
  const pop = $('#usage-pop'), btn = $('#open-usage')
  if (!pop || pop.hidden) return
  pop.hidden = true; btn.classList.remove('is-on'); btn.setAttribute('aria-expanded', 'false')
}
function toggleUsage() {
  const pop = $('#usage-pop'), btn = $('#open-usage')
  if (!pop.hidden) return closeUsage()
  closeMenu(); hideTip()
  pop.hidden = false; btn.classList.add('is-on'); btn.setAttribute('aria-expanded', 'true')
  renderUsage()
  const r = btn.getBoundingClientRect()
  pop.style.top = r.bottom + 6 + 'px'
  pop.style.right = Math.max(8, innerWidth - r.right) + 'px'
}
$('#open-usage').addEventListener('click', toggleUsage)
$('#usage-pop').addEventListener('click', (e) => {
  if (e.target.closest('#usage-settings')) { closeUsage(); settingsTab = 'model'; openSettings() }
})

// ---------- Startseite: Projektübersicht wie in Figma (Lucas, 18.12.2026) ----------
const STARS_KEY = 'branch-ai-stars'
const starred = new Set(['Café-Landingpage'])
try { const st = JSON.parse(localStorage.getItem(STARS_KEY)); if (Array.isArray(st)) { starred.clear(); st.forEach((n) => starred.add(n)) } } catch {}
const saveStars = () => { try { localStorage.setItem(STARS_KEY, JSON.stringify([...starred])) } catch {} }
let homeSection = 'recents', homeSort = 'recent', homeLayout = 'grid', homeQuery = ''
// Sortierung und eigene Reihenfolge bleiben über den Neustart erhalten
const HOME_SORTS = { recent: 'Zuletzt geändert', alpha: 'Alphabetisch', custom: 'Eigene Reihenfolge' }
const HOME_SORT_KEY = 'branch-ai-home-sort'
let homeOrder = []
try { const s = JSON.parse(localStorage.getItem(HOME_SORT_KEY)); if (HOME_SORTS[s?.sort]) homeSort = s.sort; if (Array.isArray(s?.order)) homeOrder = s.order } catch {}
const saveHomeSort = () => { try { localStorage.setItem(HOME_SORT_KEY, JSON.stringify({ sort: homeSort, order: homeOrder })) } catch {} }
function sortHome(list) {
  if (homeSort === 'alpha') return [...list].sort((a, b) => a.name.localeCompare(b.name, 'de'))
  const recent = [...list].sort((a, b) => a.order - b.order)
  // Neue Projekte fehlen in der eigenen Reihenfolge (-1) und stehen deshalb vorn
  return homeSort === 'custom' ? recent.sort((a, b) => homeOrder.indexOf(a.name) - homeOrder.indexOf(b.name)) : recent
}
const HOME_NAV = [
  ['recents', 'Zuletzt', 'clock'],
  ['all', 'Alle Projekte', 'grid'],
  ['starred', 'Angepinnt', 'pin'],
  ['trash', 'Papierkorb', 'trash'],
]
const HOME_FOLDERS = [
  ['folder:Dokumente/Projekte', 'Projekte', 'folder'],
]
function allHomeProjects() {
  const fsMeta = new Map()
  for (const [dir, list] of Object.entries(fs)) list.forEach(([name, updated]) => fsMeta.set(name, { updated, folder: dir }))
  const map = new Map()
  const add = (name, order) => {
    if (map.has(name)) return
    const meta = fsMeta.get(name) || { updated: 'Gerade eben', folder: 'Dokumente/Projekte' }
    map.set(name, { name, ...meta, order, hasData: !!DATA[name] })
  }
  projects.forEach((p, idx) => add(p.name, idx))
  Object.keys(DATA).forEach((name, idx) => add(name, idx + 10))
  return [...map.values()]
}
function projectPreviewSvg(name) {
  const d = DATA[name]
  if (!d?.branches?.length) return `<div class="home-thumb-empty">${icon('folder')}<span>Noch kein Chat</span></div>`
  const list = d.branches, gMap = layoutTree(list, { persist: false })
  const root = list.find((b) => !b.parent), main = list.find(isMain) || root
  const minX = 0, maxX = Math.max(...[...gMap.values()].map(rightOf)) + 36
  const ys = [...gMap.values()].map((g) => g.y)
  const minY = Math.min(...ys) - 56, maxY = Math.max(...ys) + 86
  const vbW = Math.max(400, maxX - minX), vbH = Math.max(240, maxY - minY)
  const pid = 'mdot-' + ++projectPreviewSvg.seq
  let shapes = ''
  const ordered = [...list.filter((b) => b !== main), main]
  for (const b of ordered) {
    const g = gMap.get(b.id), Y = g.y, end = endOf(g), isM = b === main
    const cls = isM ? 'mini-main' : 'mini-branch' + (b.state === 'discarded' ? ' is-discarded' : '')
    if (b.parent) shapes += `<path class="${cls}" d="${curve(g.sx, gMap.get(b.parent).y, g.x0, Y)}"/>`
    const bend = g.mx == null ? end : Math.max(end, g.mx - STEP)
    if (bend > g.x0) shapes += `<line class="${cls}" x1="${g.x0}" y1="${Y}" x2="${bend}" y2="${Y}"/>`
    if (g.mx != null) shapes += `<path class="${cls}" d="${curve(bend, Y, g.mx, g.my)}"/>`
    if (g.cx != null) shapes += `<line class="${cls}" x1="${end}" y1="${Y}" x2="${g.cx}" y2="${Y}"/>`
    if (g.dot) shapes += `<circle class="mini-node ${isM ? 'is-start' : ''}" cx="${g.x0}" cy="${Y}" r="5"/>`
    g.xs.forEach((X) => { shapes += `<circle class="mini-node ${isM ? 'is-main' : ''}" cx="${X}" cy="${Y}" r="5"/>` })
    if (g.cx != null) {
      shapes += `<rect class="mini-card ${isM ? 'is-main' : ''}" x="${g.cx}" y="${Y - 22}" width="${CARD_W}" height="68" rx="10"/>`
      shapes += `<rect class="mini-bar is-title" x="${g.cx + 14}" y="${Y - 8}" width="84" height="8" rx="4"/>`
      shapes += `<rect class="mini-bar" x="${g.cx + 14}" y="${Y + 10}" width="128" height="6" rx="3"/>`
      shapes += `<rect class="mini-bar" x="${g.cx + 14}" y="${Y + 24}" width="102" height="6" rx="3"/>`
    }
  }
  return `<svg class="mini-tree" viewBox="${minX} ${minY} ${vbW} ${vbH}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <defs><pattern id="${pid}" class="mini-dots" patternUnits="userSpaceOnUse" width="44" height="44"><circle cx="22" cy="22" r="2"/></pattern></defs>
    <rect x="${minX}" y="${minY}" width="${vbW}" height="${vbH}" fill="url(#${pid})"/>${shapes}</svg>`
}
projectPreviewSvg.seq = 0
function projectSubtitle(item) {
  const d = DATA[item.name]
  if (!d?.branches?.length) return `Bearbeitet · ${item.updated}`
  const open = d.branches.filter(hasCard).length
  return `${d.branches.length} Branches · ${open} offen · ${item.updated}`
}
function renderHome() {
  const all = allHomeProjects()
  const navBtn = ([id, label, ico]) => {
    const count = id === 'starred' ? all.filter((p) => starred.has(p.name)).length
      : id === 'all' ? all.length
      : id.startsWith('folder:') ? all.filter((p) => p.folder === id.slice(7)).length : 0
    return `<button class="home-nav-btn${homeSection === id ? ' is-active' : ''}" type="button" data-home-sec="${id}">${icon(ico)}<span>${label}</span>${count ? `<span class="home-nav-count">${count}</span>` : ''}</button>`
  }
  $('#home-nav').innerHTML = HOME_NAV.map(navBtn).join('') + '<div class="home-nav-sep"></div><div class="home-nav-label">Ordner</div>' + HOME_FOLDERS.map(navBtn).join('')
  const titleMap = Object.fromEntries([...HOME_NAV, ...HOME_FOLDERS].map(([id, l]) => [id, l]))
  $('#home-title').textContent = titleMap[homeSection] || 'Übersicht'
  $('#home-sort-label').textContent = HOME_SORTS[homeSort]
  document.querySelectorAll('[data-home-layout]').forEach((b) => b.classList.toggle('is-on', b.dataset.homeLayout === homeLayout))
  let list = homeSection === 'trash' ? []
    : homeSection === 'starred' ? all.filter((p) => starred.has(p.name))
    : homeSection.startsWith('folder:') ? all.filter((p) => p.folder === homeSection.slice(7))
    : all
  const q = homeQuery.trim().toLowerCase()
  if (q) list = list.filter((p) => p.name.toLowerCase().includes(q))
  list = sortHome(list)
  const grid = $('#home-grid')
  grid.classList.toggle('is-list', homeLayout === 'list')
  grid.classList.toggle('is-sortable', homeSort === 'custom')
  if (!list.length) {
    grid.innerHTML = `<div class="home-empty"><strong>${homeSection === 'trash' ? 'Der Papierkorb ist leer.' : q ? `Keine Treffer für „${esc(homeQuery)}“` : 'Noch keine Projekte hier.'}</strong><span>${homeSection === 'starred' ? 'Klicke auf die Stecknadel an einem Projekt, um es hier zu sammeln.' : 'Leg über „Neues Projekt“ einen neuen Ordner an.'}</span></div>`
    return
  }
  grid.innerHTML = list.map((item) => `
    <div class="home-card" role="button" tabindex="0" data-home-open="${esc(item.name)}">
      <div class="home-thumb">${projectPreviewSvg(item.name)}</div>
      <div class="home-card-foot">
        <span class="home-card-ico" aria-hidden="true">${icon('branch')}</span>
        <div class="home-card-meta">
          <span class="home-card-name">${esc(item.name)}</span>
          <span class="home-card-sub">${esc(projectSubtitle(item))}</span>
        </div>
        <button class="home-star${starred.has(item.name) ? ' is-on' : ''}" type="button" data-home-star="${esc(item.name)}" aria-label="${starred.has(item.name) ? 'Loslösen' : 'Anpinnen'}" data-title="${starred.has(item.name) ? 'Loslösen' : 'Anpinnen'}">${icon('pin')}</button>
      </div>
    </div>`).join('')
}
function setHome(open) {
  if (homeOpen === open) return
  homeOpen = open
  closeOverlays(); closeMerge()
  $('#window').hidden = homeOpen
  $('#home-view').hidden = !homeOpen
  renderTabs()
  if (homeOpen) renderHome()
  else { fitPaneWidth(); if (autoFit) fit() }
}
$('#home').addEventListener('click', () => setHome(!homeOpen))
$('#home-new').addEventListener('click', openFinder)
$('#home-search').addEventListener('input', (e) => { homeQuery = e.target.value; renderHome() })
$('#home-nav').addEventListener('click', (e) => {
  const b = e.target.closest('[data-home-sec]'); if (!b) return
  homeSection = b.dataset.homeSec; renderHome()
})
$('#home-sort').addEventListener('click', (e) => {
  const btn = e.currentTarget
  if (!$('#menu').hidden && menuAnchor === btn) return closeMenu()
  const opt = (v, l) => [`<span class="switch-check">${homeSort === v ? icon('check') : ''}</span><span class="switch-name">${l}</span>`, () => {
    if (v === 'custom' && !homeOrder.length) homeOrder = sortHome(allHomeProjects()).map((p) => p.name) // startet mit dem, was gerade zu sehen ist
    homeSort = v; saveHomeSort(); renderHome()
  }]
  openMenu(btn, Object.entries(HOME_SORTS).map(([v, l]) => opt(v, l)))
})
document.querySelectorAll('[data-home-layout]').forEach((b) => b.addEventListener('click', () => { homeLayout = b.dataset.homeLayout; renderHome() }))
// Eigene Reihenfolge: Karte ziehen, die anderen rücken nach
let homeDrag = null
function moveHomeDrag() {
  const { card, grid, px, py, gx, gy } = homeDrag, r = grid.getBoundingClientRect(), x = px - r.left, y = py - r.top
  const cards = [...grid.children], at = cards.indexOf(card)
  const to = cards.findIndex((c) => c !== card && x >= c.offsetLeft && x < c.offsetLeft + c.offsetWidth && y >= c.offsetTop && y < c.offsetTop + c.offsetHeight)
  if (to >= 0) {
    const rest = cards.filter((c) => c !== card), before = rest.map((c) => c.getBoundingClientRect())
    cards[to][to > at ? 'after' : 'before'](card)
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) rest.forEach((c, k) => {
      c.getAnimations().forEach((a) => a.cancel())
      const now = c.getBoundingClientRect(), dx = before[k].left - now.left, dy = before[k].top - now.top
      if (dx || dy) c.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.165, .84, .44, 1)' })
    })
  }
  card.style.setProperty('--drag-x', x - gx - card.offsetLeft + 'px')
  card.style.setProperty('--drag-y', y - gy - card.offsetTop + 'px')
}
function endHomeDrag(keep) {
  const { card, grid, on } = homeDrag
  homeDrag = null
  if (!on) return
  if (!keep) return renderHome()
  // Gefiltert (Suche, Ordner, Angepinnt) sind nicht alle Projekte zu sehen: nur neben dem sichtbaren Nachbarn einsetzen
  const name = card.dataset.homeOpen, order = sortHome(allHomeProjects()).map((p) => p.name).filter((n) => n !== name)
  const next = card.nextElementSibling?.dataset.homeOpen, prev = card.previousElementSibling?.dataset.homeOpen
  order.splice(next ? order.indexOf(next) : prev ? order.indexOf(prev) + 1 : 0, 0, name)
  homeOrder = order; saveHomeSort()
  const from = getComputedStyle(card).transform
  card.classList.remove('is-dragging'); card.style.removeProperty('--drag-x'); card.style.removeProperty('--drag-y')
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) card.animate([{ transform: from }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.165, .84, .44, 1)' })
  // Der Klick direkt nach dem Loslassen soll das Projekt nicht öffnen
  const block = (e) => { e.stopPropagation(); e.preventDefault() }
  grid.addEventListener('click', block, { capture: true, once: true })
  setTimeout(() => grid.removeEventListener('click', block, true))
}
$('#home-grid').addEventListener('pointerdown', (e) => {
  const card = e.target.closest('.home-card')
  if (homeSort !== 'custom' || e.button || !card || e.target.closest('[data-home-star]')) return
  homeDrag = { card, grid: e.currentTarget, id: e.pointerId, x: e.clientX, y: e.clientY, on: false }
})
addEventListener('pointermove', (e) => {
  const d = homeDrag
  if (!d || e.pointerId !== d.id) return
  if (!d.card.isConnected) { homeDrag = null; return }
  d.px = e.clientX; d.py = e.clientY
  if (!d.on) {
    if (Math.hypot(d.px - d.x, d.py - d.y) < 5) return
    const r = d.grid.getBoundingClientRect()
    d.on = true; d.gx = d.x - r.left - d.card.offsetLeft; d.gy = d.y - r.top - d.card.offsetTop
    d.card.classList.add('is-dragging'); d.grid.setPointerCapture(d.id); hideTip()
  }
  moveHomeDrag()
})
addEventListener('pointerup', (e) => { if (homeDrag?.id === e.pointerId) endHomeDrag(true) })
addEventListener('pointercancel', (e) => { if (homeDrag?.id === e.pointerId) endHomeDrag(false) })
$('.home-body').addEventListener('scroll', () => { if (homeDrag?.on) moveHomeDrag() })
$('#home-grid').addEventListener('click', (e) => {
  const star = e.target.closest('[data-home-star]')
  if (star) {
    e.stopPropagation()
    const n = star.dataset.homeStar
    if (!starred.delete(n)) starred.add(n)
    saveStars(); return renderHome()
  }
  const card = e.target.closest('[data-home-open]')
  if (card) openProjectByName(card.dataset.homeOpen)
})
$('#home-grid').addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-home-open]')) { e.preventDefault(); openProjectByName(e.target.dataset.homeOpen) }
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
  $('#finder-open').disabled = !fSel
  const items = fs[fPath] || []
  $('#finder-list').innerHTML = items.length ? items.map(([n, d]) => {
    return `<button class="frow${fSel === n ? ' is-selected' : ''}" data-f="${esc(n)}"><span class="fname">${icon('folder')}<b>${esc(n)}</b></span></button>`
  }).join('') : '<div class="finder-empty">Ordner ist leer</div>'
}
function openFinder() { closeOverlays(); hideTip(); fSel = null; openScrim('#finder'); renderFinder(); $('#finder .finder').focus() }
const closeFinder = () => closeScrim('#finder')
function finderOpen() {
  const name = fSel; if (!name) return
  const k = projects.findIndex((p) => p.name === name)
  closeFinder()
  if (k >= 0) return activateProject(k)
  projects.push({ name, full: !!DATA[name] }); activateProject(projects.length - 1)
  toast(`„${name}“ als Projekt geöffnet`)
}
function finderNew() {
  const items = fs[fPath] || (fs[fPath] = [])
  const row = document.createElement('div'); row.className = 'frow is-selected'
  row.innerHTML = `<span class="fname">${icon('folder')}<input value="Neuer Ordner" maxlength="60" aria-label="Ordnername"></span>`
  $('#finder-list').querySelector('.finder-empty')?.remove()
  $('#finder-list').prepend(row)
  const input = row.querySelector('input'); input.select()
  let done = false
  const commit = () => {
    if (done || !row.isConnected) return
    done = true
    let name = input.value.trim() || 'Neuer Ordner', n = 2
    while (items.some(([x]) => x === name)) name = `${input.value.trim() || 'Neuer Ordner'} ${n++}`
    items.unshift([name, 'Jetzt']); fSel = name; renderFinder(); save()
  }
  input.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') commit(); if (e.key === 'Escape') renderFinder() })
  input.addEventListener('blur', commit)
}
function finderKey(e) {
  if (e.key === 'Escape') closeFinder()
  else if (e.key === 'Enter' && fSel && !e.target.matches('input, button:not(.frow)')) { e.preventDefault(); finderOpen() }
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
  const sub = fPath + '/' + row.dataset.f
  if (!fs[sub]) { fSel = row.dataset.f; return finderOpen() } // ohne Unterordner: Doppelklick öffnet ihn als Projekt
  fPath = sub; fSel = null; renderFinder()
})

// ---------- Start ----------
let storedMode = null; try { storedMode = localStorage.getItem('branch-ai-mode') } catch {}
setMode(location.hash.includes('dark') ? 'dark' : storedMode || 'light')
restore()
if (projects[activeProject]?.full && DATA[projects[activeProject].name]) loadProject(projects[activeProject].name)
restoreView()
fitPaneWidth(); render(); renderTabs(); renderUsage(); applyView()
if (location.hash.includes('merge')) openMerge()

// ---------- Neue Version: lädt sich selbst neu, sobald man zum Tab zurückkehrt (Lucas, 18.12.2026) ----------
// Maßgeblich ist die Nummer ?v= in index.html. Offene Chats und Vollbild bleiben, Angefangenes wird nie verworfen.
const versionIn = (html) => html.match(/app\.js\?v=(\d+)/)?.[1]
const VERSION = versionIn(document.documentElement.innerHTML)
const isBusy = () => mergeRun || drag || picking || scrimOpen() || $('.title-input') || Object.values(messages).some((list) => list.some((m) => m.typing))
function reloadNow() {
  if (saveTimer) saveNow() // nur Ungespeichertes: ein alter Tab soll den Stand eines neueren nicht überschreiben
  sessionStorage.setItem(VIEW_KEY, JSON.stringify({ activeProject, panes, focus, full: $('#window').classList.contains('chat-full'), leftOpen: !$('#window').classList.contains('left-closed'), sideW: leftSideW, home: homeOpen }))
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
canvas.addEventListener('mousedown', (e) => {
  if (editable(e.target)) return
  e.preventDefault()
  if (editable(document.activeElement)) document.activeElement.blur() // Klick in den Baum beendet das Tippen, danach gilt die Leertaste dem Baum
})

// ---------- Karten-Ports und Merge-Auswahl (Lucas, 18.12.2026) ----------
// Hover über eine Karte zeigt rechts einen Kreis zum Abzweigen. Gemergt wird per Ziehen auf eine andere Karte (Lucas, 18.12.2026).
// Mergen unter dem Eingabefeld dunkelt die Fläche ab, nur die offenen Chats bleiben hell und lassen sich als Ziel anklicken. Klick daneben oder Esc bricht ab.
let swallowClick = false // der Klick, der die Auswahl abbricht, soll keine Linie darunter öffnen
function startPick(src) {
  if (!hasCard(src)) return
  if (branches.filter(hasCard).length < 2) return toast('Kein anderer offener Chat, in den du mergen kannst')
  closeOverlays(); closeMerge(); selected.clear()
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
cleanFiles()
