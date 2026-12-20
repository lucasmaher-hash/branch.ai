// Branch AI · Linke Leiste: eigene Notizen und abgelegte Dateien, je Projekt (Lucas, 18.12.2026).
// Text und Namen stehen mit im Projekt (localStorage), die Dateien selbst in IndexedDB: dort ist Platz für Bilder.
// Nichts davon verlässt den Browser.
const sideEl = document.getElementById('side-items'), sidebar = document.querySelector('.sidebar')
const MAX_FILE = 50 * 1024 * 1024
let side = [] // Einträge des offenen Projekts: { id, type: 'note' | 'file' | 'link', name, … }
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
const isImage = (it) => it.type === 'file' && it.mime.startsWith('image/')
const sizeText = (n) => (n < 1e6 ? Math.max(1, Math.round(n / 1e3)) + ' KB' : (n / 1e6).toFixed(1).replace('.', ',') + ' MB')

// ---------- Dateien ----------
let dbOpen = null
const openDb = () => (dbOpen ||= new Promise((res, rej) => {
  const r = indexedDB.open('branch-ai-files', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('files')
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error)
}))
async function dbDo(mode, run) {
  const db = await openDb()
  return new Promise((res, rej) => {
    const tx = db.transaction('files', mode), q = run(tx.objectStore('files'))
    tx.oncomplete = () => res(q?.result); tx.onerror = tx.onabort = () => rej(tx.error)
  })
}
const urls = new Map() // Datei → Adresse im Browser, gilt bis zum Neuladen
async function fileUrl(id) {
  if (!urls.has(id)) {
    const rec = await dbDo('readonly', (s) => s.get(id)).catch(() => null); if (!rec) return null
    if (!urls.has(id)) urls.set(id, URL.createObjectURL(rec.blob))
  }
  return urls.get(id)
}
async function addFile(file, list) {
  const id = newId(), mime = file.type || 'application/octet-stream'
  let ok = true
  try {
    const blob = new Blob([await file.arrayBuffer()], { type: mime })
    urls.set(id, URL.createObjectURL(blob))
    await dbDo('readwrite', (s) => s.put({ blob, t: Date.now() }, id))
  } catch { ok = urls.has(id); toast(ok ? `„${file.name}“ passt nicht in den Speicher des Browsers und ist nach dem Neuladen weg` : `„${file.name}“ lässt sich nicht lesen`) }
  if (ok) list.push({ id, type: 'file', name: file.name, mime, size: file.size })
}
// Dateien, auf die seit über einem Tag kein Projekt mehr zeigt, räumt der nächste Start weg
async function cleanFiles() {
  const used = new Set(Object.values(DATA).flatMap((d) => (d.side || []).map((it) => it.id)))
  await dbDo('readwrite', (s) => {
    const c = s.openCursor()
    c.onsuccess = () => { const cur = c.result; if (!cur) return; if (!used.has(cur.key) && Date.now() - cur.value.t > 864e5) cur.delete(); cur.continue() }
  }).catch(() => {})
}

// ---------- Anzeige ----------
function renderSide() {
  const del = (it) => `<button class="icon-btn side-x" type="button" data-side-del aria-label="${esc(it.name)} löschen" data-title="Löschen"><svg class="icon"><use href="#i-x"/></svg></button>`
  const row = (it, ico, sub = '') => `<button class="sb-row sb-state${it.open ? ' is-active' : ''}" type="button" data-side-open${it.type === 'note' ? ` aria-expanded="${!!it.open}"` : ''}>${icon(ico)}<span class="label">${esc(it.name)}</span>${sub ? `<span class="side-sub">${esc(sub)}</span>` : ''}</button>`
  sideEl.innerHTML = side.map((it) => `<div class="side-item ${isImage(it) ? 'side-image' : 'side-' + it.type}${it.type === 'note' ? ' side-md' : ''}${it.open ? ' is-open' : ''}" data-side="${it.id}">${
    it.type === 'note' ? row(it, 'doc') + `<textarea class="side-text" rows="1" placeholder="Schreib etwas …" aria-label="${esc(it.name)}"></textarea>`
    : it.type === 'link' ? `<a class="sb-row sb-state" href="${esc(it.url)}" target="_blank" rel="noopener noreferrer" draggable="false" data-title="${esc(clip(it.url, 80))}">${icon('link')}<span class="label">${esc(it.name)}</span></a>`
    : isImage(it) ? `<button class="side-thumb" type="button" data-side-open aria-label="${esc(it.name)} groß ansehen"><img alt="" draggable="false"></button><span class="side-cap">${esc(it.name)}</span>`
    : row(it, 'paperclip', sizeText(it.size))}${del(it)}</div>`).join('')
  for (const it of side) {
    const el = sideEl.querySelector(`[data-side="${it.id}"]`)
    if (it.type === 'note') el.querySelector('textarea').value = it.text
    if (isImage(it)) {
      const img = el.querySelector('img'), lost = () => el.classList.add('is-lost') // z. B. HEIC in Chrome: Name statt Bild
      img.onerror = lost
      fileUrl(it.id).then((u) => { if (u) img.src = u; else lost() })
    }
  }
  fitNotes()
  document.getElementById('side-hint').hidden = side.some((it) => it.type !== 'note')
}
const fitNotes = () => sideEl.querySelectorAll('.is-open .side-text').forEach((t) => { t.style.height = '0'; t.style.height = t.scrollHeight + 'px' })
let sideW = 0
new ResizeObserver(() => { if (sideEl.clientWidth !== sideW) { sideW = sideEl.clientWidth; fitNotes() } }).observe(sideEl)
const sideChanged = () => { renderSide(); save() }
const itemOf = (el) => side.find((it) => it.id === el.closest('[data-side]')?.dataset.side)

// ---------- Notizen ----------
function noteName(want = 'notiz.md', self) {
  const base = want.replace(/\.md$/i, '')
  let n = base + '.md'
  for (let k = 2; side.some((it) => it !== self && it.name === n); k++) n = `${base}-${k}.md`
  return n
}
function addNote(text = '') {
  const it = { id: newId(), type: 'note', name: noteName(), text, open: true }
  side.push(it); sideChanged()
  const ta = sideEl.querySelector(`[data-side="${it.id}"] textarea`)
  ta.focus(); ta.scrollIntoView({ block: 'nearest' })
}
document.getElementById('side-add').addEventListener('click', () => addNote())
sideEl.addEventListener('input', (e) => {
  if (!e.target.matches('.side-text')) return
  itemOf(e.target).text = e.target.value; fitNotes(); save()
})
sideEl.addEventListener('click', async (e) => {
  const it = itemOf(e.target); if (!it) return
  if (e.target.closest('[data-side-del]')) {
    const list = side, i = list.indexOf(it)
    list.splice(i, 1); sideChanged()
    return toast(`„${it.name}“ gelöscht`, ['Rückgängig', () => { list.splice(i, 0, it); sideChanged() }])
  }
  const btn = e.target.closest('[data-side-open]'); if (!btn) return
  if (it.type === 'note') { // an Ort und Stelle umschalten, damit der Doppelklick auf denselben Namen trifft
    it.open = !it.open
    btn.closest('.side-item').classList.toggle('is-open', it.open); btn.classList.toggle('is-active', it.open); btn.setAttribute('aria-expanded', it.open)
    fitNotes(); return save()
  }
  const url = await fileUrl(it.id)
  if (!url) return toast(`„${it.name}“ ist nicht mehr gespeichert`)
  if (isImage(it) && !btn.closest('.is-lost')) {
    $('#preview-img').src = url; $('#preview-img').alt = $('#preview-name').textContent = it.name
    openScrim('#preview'); $('#preview-close').focus()
  } else if (it.mime === 'application/pdf') window.open(url, '_blank')
  else Object.assign(document.createElement('a'), { href: url, download: it.name }).click()
})
document.getElementById('preview').addEventListener('click', () => closeScrim('#preview'))
// Doppelklick auf den Namen benennt um, wie beim Chat-Titel
sideEl.addEventListener('dblclick', (e) => {
  const btn = e.target.closest('.side-note [data-side-open]'); if (!btn) return
  const it = itemOf(btn), input = Object.assign(document.createElement('input'), { className: 'title-input side-rename', value: it.name.replace(/\.md$/i, ''), maxLength: 60 })
  input.setAttribute('aria-label', 'Name der Notiz')
  btn.replaceWith(input); input.select()
  let done = false
  const finish = (ok) => {
    if (done) return; done = true
    const n = input.value.trim(); if (ok && n) it.name = noteName(n, it)
    sideChanged()
  }
  input.addEventListener('keydown', (k) => { if (k.key === 'Enter') finish(true); if (k.key === 'Escape') { k.stopPropagation(); finish(false) } })
  input.addEventListener('blur', () => finish(true))
})

// ---------- Ablegen per Drag-and-drop ----------
// Dateien, Bilder, Links und markierter Text aus anderen Programmen. Daneben losgelassen passiert nichts,
// sonst würde der Browser die Datei statt der App öffnen.
let ownDrag = false, dropTimer = 0
document.addEventListener('dragstart', () => { ownDrag = true })
document.addEventListener('dragend', () => { ownDrag = false })
function markDrop(on) {
  clearTimeout(dropTimer); sidebar.classList.toggle('is-drop', on)
  if (on) dropTimer = setTimeout(() => markDrop(false), 600) // dragover kommt laufend, bleibt es aus, ist der Zeiger weg
}
function dropKind(e) {
  if (ownDrag || !e.dataTransfer) return null
  const t = [...e.dataTransfer.types]
  return t.includes('Files') ? 'files' : t.includes('text/uri-list') ? 'link' : t.includes('text/plain') ? 'text' : null
}
const inSide = (e, kind) => e.target.closest?.('.sidebar') && !document.body.classList.contains('is-empty-project') && !(kind === 'text' && e.target.matches('.side-text'))
document.addEventListener('dragover', (e) => {
  const kind = dropKind(e); if (!kind) return
  if (e.clientX < 56 && !leftW() && !scrimOpen() && !document.body.classList.contains('is-empty-project')) toggleLeft() // Leiste zu: an den linken Rand ziehen öffnet sie
  if (inSide(e, kind)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; return markDrop(true) }
  markDrop(false)
  if (kind === 'files' || (kind === 'link' && !editable(e.target))) { e.preventDefault(); e.dataTransfer.dropEffect = 'none' }
})
document.addEventListener('drop', async (e) => {
  const kind = dropKind(e); if (!kind) return
  markDrop(false)
  if (!inSide(e, kind)) { if (kind === 'files' || (kind === 'link' && !editable(e.target))) e.preventDefault(); return }
  e.preventDefault()
  const dt = e.dataTransfer, list = side // alles sofort auslesen, nach dem ersten await ist es leer
  if (kind === 'text') return addNote(dt.getData('text/plain'))
  if (kind === 'link') {
    const url = dt.getData('text/uri-list').split(/\r?\n/).find((l) => l && !l.startsWith('#')) || ''
    if (!/^https?:\/\//i.test(url)) return toast('Nur Links mit http oder https gehen hier')
    const title = new DOMParser().parseFromString(dt.getData('text/html'), 'text/html').body.textContent.trim()
    list.push({ id: newId(), type: 'link', url, name: clip(title && title !== url ? title : url.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, ''), 60) })
    return sideChanged()
  }
  const items = [...dt.items].filter((i) => i.kind === 'file').map((i) => ({ dir: i.webkitGetAsEntry?.()?.isDirectory, file: i.getAsFile() }))
  const files = items.filter((i) => !i.dir && i.file).map((i) => i.file), big = files.filter((f) => f.size > MAX_FILE)
  if (items.some((i) => i.dir)) toast('Ordner gehen nicht, zieh die Dateien daraus hierher')
  if (big.length) toast(`„${big[0].name}“ ist größer als 50 MB`)
  for (const f of files) if (!big.includes(f)) await addFile(f, list)
  if (list === side) { renderSide(); sideEl.lastElementChild?.scrollIntoView({ block: 'nearest' }) }
  save()
})
