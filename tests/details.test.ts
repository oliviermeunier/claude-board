import { test } from 'node:test'
import assert from 'node:assert/strict'
import { renderMarkdown } from '../app/composables/useMarkdown'

const SRC = [
  '- Bloquant[^a]',
  '- Vues[^b] et rappel[^a]',
  '',
  '[^a]: Accès **prod**',
  '',
  '    ```sql',
  '    GRANT SELECT;',
  '    ```',
  '',
  '[^b]: Trois vues',
].join('\n')

const REF = /<button type="button" class="detail-ref" data-detail="(\d+)" aria-haspopup="dialog" aria-label="Voir le détail" title="Voir le détail">\?<\/button>/g

function detailHtml(html: string, id: string): string {
  const start = html.indexOf(`<div class="detail" data-detail="${id}">`)
  assert.notEqual(start, -1, `détail ${id} absent`)
  const next = html.indexOf('<div class="detail" data-detail=', start + 1)
  return html.slice(start, next === -1 ? undefined : next)
}

test('un renvoi devient un bouton « ? »', async () => {
  const html = await renderMarkdown(SRC)
  assert.equal([...html.matchAll(REF)].length, 3)
})

test('deux renvois vers la même définition partagent data-detail', async () => {
  const ids = [...(await renderMarkdown(SRC)).matchAll(REF)].map((m) => m[1])
  assert.equal(ids[0], ids[2])
  assert.notEqual(ids[0], ids[1])
})

test('les définitions sont dans un conteneur masqué, sans section footnotes ni lien retour', async () => {
  const html = await renderMarkdown(SRC)
  assert.match(html, /<div class="details" hidden>/)
  assert.doesNotMatch(html, /class="footnotes"/)
  assert.doesNotMatch(html, /footnote-backref/)
  assert.doesNotMatch(html, /↩/)
  assert.match(detailHtml(html, [...html.matchAll(REF)][1]![1]!), /Trois vues/)
})

test('le code d\'un détail passe par Shiki', async () => {
  const html = await renderMarkdown(SRC)
  const detail = detailHtml(html, [...html.matchAll(REF)][0]![1]!)
  assert.match(detail, /<strong>prod<\/strong>/)
  assert.match(detail, /class="code-wrap" data-raw="GRANT SELECT;"/)
})

test('le HTML d\'un détail est échappé', async () => {
  const html = await renderMarkdown('Voir[^x]\n\n[^x]: <script>alert(1)</script> <img src=x onerror=alert(1)>')
  assert.match(html, /&lt;script&gt;/)
  assert.doesNotMatch(html, /<script>/)
  assert.doesNotMatch(html, /<img/)
})

test('un renvoi sans définition reste du texte', async () => {
  const html = await renderMarkdown('voir[^zz]')
  assert.match(html, /\[\^zz\]/)
  assert.doesNotMatch(html, /detail-ref/)
})

test('une note sans renvoi est rendue comme avant', async () => {
  const html = await renderMarkdown('# Titre\n\n- [ ] tâche\n- texte')
  assert.doesNotMatch(html, /class="details"/)
  assert.match(html, /class="task-checkbox"/)
})

test('une définition sans renvoi reste visible', async () => {
  const html = await renderMarkdown('Intro[^b]\n\n[^a]: Orphelin\n\n[^b]: Utilisé')
  const visible = html.slice(0, html.indexOf('<div class="details" hidden>'))
  assert.match(visible, /\[\^a\]/)
  assert.match(visible, /Orphelin/)
  assert.doesNotMatch(visible, /Utilisé/)
})
