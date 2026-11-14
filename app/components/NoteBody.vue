<script setup lang="ts">
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { renderMarkdown, toggleTask } from '../composables/useMarkdown'
import { useNotes } from '../composables/useNotes'
import { copyCodeOnClick } from '../utils/copyCode'

const props = defineProps<{ source: string; noteId: number; title?: string | null }>()
const { update } = useNotes()
const taskError = ref<string | null>(null)
let taskErrorTimer: ReturnType<typeof setTimeout> | null = null

const html = ref('<p class="dim">Rendu…</p>')
const root = ref<HTMLElement | null>(null)
const showAll = ref(false)
const overflowing = ref(false)
const hasDetails = computed(() => html.value.includes('class="detail-ref"'))
let resizeObserver: ResizeObserver | null = null

function measure() {
  const el = root.value
  if (!el) return
  overflowing.value = el.scrollHeight > el.clientHeight + 1
}

// Le corps est plafonné en hauteur : seuls ses enfants signalent que le contenu grandit.
function observeContent() {
  if (!root.value || !resizeObserver) return
  resizeObserver.disconnect()
  resizeObserver.observe(root.value)
  for (const child of Array.from(root.value.children)) resizeObserver.observe(child)
}

async function render() {
  html.value = await renderMarkdown(props.source)
}

watch(() => props.source, render, { immediate: true })

const DETAIL_TITLE_MAX = 80
const detail = ref<{ title: string; html: string } | null>(null)
// The card's « ? » that opened the popup, and its detail id to find it again once the body is re-rendered.
let opener: { button: HTMLElement; id: string } | null = null

// The popup title: the text of the line holding the « ? », else the note title.
function detailTitle(button: HTMLElement): string {
  const block = button.closest('li, p, td, th, h1, h2, h3, h4, h5, h6')
  let text = ''
  if (block) {
    const copy = block.cloneNode(true) as HTMLElement
    copy.querySelectorAll('.detail-ref, ul, ol').forEach((el) => el.remove())
    text = (copy.textContent ?? '').replace(/\s+/g, ' ').trim()
  }
  if (text.length > DETAIL_TITLE_MAX) text = `${text.slice(0, DETAIL_TITLE_MAX - 1).trimEnd()}…`
  return text || props.title?.trim() || 'Détail'
}

function detailHtml(id: string): string | null {
  const source = root.value?.querySelector(`.details .detail[data-detail="${id}"]`)
  if (!source) return null
  const copy = source.cloneNode(true) as HTMLElement
  // A box ticked in the popup could not be saved: it stays read-only.
  copy.querySelectorAll<HTMLInputElement>('.task-checkbox').forEach((box) => { box.disabled = true })
  return copy.innerHTML
}

// Opens the detail of a « ? » from the card, or from the popup when a detail refers to another one.
function openDetail(button: HTMLElement) {
  const id = button.dataset.detail ?? ''
  const html = detailHtml(id)
  if (html === null) return
  if (!detail.value) opener = { button, id }
  detail.value = { title: detailTitle(button), html }
}

function closeDetail() {
  detail.value = null
  if (!opener) return
  const button = opener.button.isConnected
    ? opener.button
    : root.value?.querySelector<HTMLElement>(`.detail-ref[data-detail="${opener.id}"]`)
  button?.focus()
  opener = null
}

// The label read by screen readers names the line, the visible button only says « ? ».
function labelDetailRefs() {
  root.value?.querySelectorAll<HTMLElement>('.detail-ref').forEach((button) => {
    button.setAttribute('aria-label', `Voir le détail : ${detailTitle(button)}`)
  })
}

function onClick(e: MouseEvent) {
  const detailRef = (e.target as HTMLElement | null)?.closest('button.detail-ref') as HTMLElement | null
  if (detailRef) {
    openDetail(detailRef)
    return
  }
  copyCodeOnClick(e)
}

function showTaskError(message: string) {
  taskError.value = message
  if (taskErrorTimer) clearTimeout(taskErrorTimer)
  taskErrorTimer = setTimeout(() => { taskError.value = null }, 4000)
}

async function onChange(e: Event) {
  const box = e.target as HTMLInputElement | null
  if (!box?.classList.contains('task-checkbox')) return
  const next = toggleTask(props.source, Number(box.dataset.line))
  if (next === props.source) {
    box.checked = !box.checked
    return
  }
  box.disabled = true
  try {
    await update(props.noteId, { body: next })
  } catch {
    box.checked = !box.checked
    showTaskError('Impossible d\'enregistrer la case.')
  } finally {
    box.disabled = false
  }
}

onMounted(() => {
  root.value?.addEventListener('click', onClick)
  root.value?.addEventListener('change', onChange)
  resizeObserver = new ResizeObserver(measure)
  observeContent()
})
// v-html recrée les enfants à chaque rendu.
watch(html, () => requestAnimationFrame(() => {
  observeContent()
  measure()
  labelDetailRefs()
}))
onBeforeUnmount(() => {
  root.value?.removeEventListener('click', onClick)
  root.value?.removeEventListener('change', onChange)
  if (taskErrorTimer) clearTimeout(taskErrorTimer)
  resizeObserver?.disconnect()
})
</script>

<template>
  <div class="note-body-wrap">
    <div
      ref="root"
      class="note-body"
      :class="{ clamped: !showAll, faded: !showAll && overflowing, 'has-details': hasDetails }"
      v-html="html"
    />
    <DetailPopup v-if="detail" :title="detail.title" :html="detail.html" @close="closeDetail" @open-ref="openDetail" />
    <p v-if="taskError" class="task-error" role="alert">{{ taskError }}</p>
    <button v-if="overflowing || showAll" type="button" class="see-more" @click="showAll = !showAll">
      {{ showAll ? 'Voir moins' : 'Voir plus' }}
    </button>
  </div>
</template>

<style>
.note-body {
  font-size: 1rem;
  line-height: 1.65;
  color: var(--text);
  word-wrap: break-word;
}
/* Environ dix lignes de texte, avec l'interligne 1.5. */
.note-body.clamped {
  max-height: 15em;
  overflow: hidden;
}
/* A note with details is a synthesis of 20 lines at most: it must read without « Voir plus ». */
.note-body.clamped.has-details {
  max-height: 40em;
}
.note-body .detail-ref {
  position: relative;
  display: inline-grid;
  place-items: center;
  width: 1.15em;
  height: 1.15em;
  margin: 0 0.15em;
  padding: 0;
  vertical-align: 0.1em;
  font-size: 0.8em;
  font-weight: 700;
  line-height: 1;
  color: var(--on-primary);
  background: var(--primary);
  border: none;
  border-radius: 999px;
  cursor: pointer;
}
/* Wider hit area than the drawn dot (about 24px at normal size). */
.note-body .detail-ref::before {
  content: '';
  position: absolute;
  inset: -0.4em;
}
.note-body .detail-ref:hover {
  filter: brightness(1.12);
}
.note-body .detail-ref:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}
.note-body.faded {
  mask-image: linear-gradient(to bottom, #000 70%, transparent);
}
.note-body-wrap .see-more {
  margin-top: 6px;
  padding: 3px 10px;
  font-size: 0.8125rem;
  color: var(--primary);
  background: transparent;
  border: 1px solid var(--border);
  border-radius: 999px;
  cursor: pointer;
}
.note-body-wrap .see-more:hover {
  border-color: var(--primary);
}
.note-body p { margin: 0.6em 0; }
.note-body h1, .note-body h2, .note-body h3 { margin: 0.9em 0 0.35em; line-height: 1.3; letter-spacing: -0.01em; }
.note-body h1 { font-size: 1.45em; }
.note-body h2 { font-size: 1.25em; }
.note-body h3 { font-size: 1.08em; }
.note-body ul, .note-body ol { padding-left: 1.5em; margin: 0.6em 0; }
.note-body li + li { margin-top: 0.2em; }
.note-body table { border-collapse: collapse; margin: 0.8em 0; font-size: 0.9375rem; }
.note-body th, .note-body td { border: 1px solid var(--border); padding: 0.35em 0.7em; text-align: left; }
.note-body th { background: var(--bg-elev-2); }
.note-body hr { border: none; border-top: 1px solid var(--border); margin: 1.2em 0; }
.note-body a { color: var(--primary); }
.note-body code:not(pre code) {
  background: var(--bg-elev-2);
  padding: 0.1em 0.4em;
  border-radius: 4px;
  font-size: 0.9em;
}
.note-body .code-wrap {
  position: relative;
  margin: 0.6em 0;
}
.note-body .code-wrap pre {
  margin: 0;
  padding: 0.9rem 1rem;
  border-radius: 8px;
  overflow-x: auto;
  font-size: 0.875rem;
  line-height: 1.55;
  border: 1px solid var(--border);
}
.note-body .code-wrap .copy-code {
  position: absolute;
  top: 6px;
  right: 6px;
  display: inline-flex;
  align-items: center;
  padding: 5px;
  color: var(--text-dim);
  background: var(--bg-elev);
  opacity: 0;
  transition: opacity 0.1s;
}
.note-body .code-wrap .copy-code:hover {
  color: var(--text);
}
.note-body .code-wrap .copy-code .icon-check,
.note-body .code-wrap .copy-code.copied .icon-copy {
  display: none;
}
.note-body .code-wrap .copy-code.copied .icon-check {
  display: block;
}
.note-body .code-wrap .copy-code.copied {
  opacity: 1;
  color: var(--primary);
}
.note-body .code-wrap:hover .copy-code {
  opacity: 1;
}
.note-body blockquote {
  border-left: 3px solid var(--border);
  padding-left: 12px;
  color: var(--text-dim);
  margin: 0.6em 0;
}
.note-body li.task-item { list-style: none; margin-left: -1.5em; }
.note-body .task-checkbox {
  width: 1em;
  height: 1em;
  margin: 0 0.45em 0 0;
  vertical-align: -0.12em;
  accent-color: var(--primary);
  cursor: pointer;
}
.note-body .task-checkbox:disabled { cursor: progress; }
.note-body li.task-item:has(.task-checkbox:checked) { color: var(--text-dim); text-decoration: line-through; }
.note-body .dim { color: var(--text-dim); }
.note-body-wrap .task-error {
  margin: 6px 0 0;
  font-size: 0.8125rem;
  color: var(--danger);
}
</style>
