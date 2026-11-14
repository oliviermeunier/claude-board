<script setup lang="ts">
import { ref, watch, nextTick, onMounted } from 'vue'
import { copyCodeOnClick } from '../utils/copyCode'

const props = defineProps<{ title: string; html: string }>()
const emit = defineEmits<{ close: []; openRef: [button: HTMLElement] }>()

const panel = ref<HTMLElement | null>(null)

onMounted(() => panel.value?.focus())
// The clicked « ? » disappears with the old content: the focus goes back to the panel so keys stay here.
watch(() => props.html, () => nextTick(() => panel.value?.focus()))

function onContentClick(e: MouseEvent) {
  const button = (e.target as HTMLElement | null)?.closest('button.detail-ref') as HTMLElement | null
  if (button) emit('openRef', button)
  else copyCodeOnClick(e)
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'

// aria-modal alone does not keep the keyboard in: Tab cycles over the popup's own controls.
function trapTab(e: KeyboardEvent) {
  const items = Array.from(panel.value?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])
  if (!items.length) return
  const first = items[0]!
  const last = items[items.length - 1]!
  const active = document.activeElement
  if (e.shiftKey && (active === first || active === panel.value)) {
    e.preventDefault()
    last.focus()
  } else if (!e.shiftKey && active === last) {
    e.preventDefault()
    first.focus()
  }
}

// A text selection dragged out of the panel ends with a click on the overlay: only a press on it closes.
let pressedOnOverlay = false

function onPointerdown(e: PointerEvent) {
  pressedOnOverlay = e.target === e.currentTarget
}

function onOverlayClick(e: MouseEvent) {
  if (pressedOnOverlay && e.target === e.currentTarget) emit('close')
  pressedOnOverlay = false
}

// Keys stay inside the popup: the board's shortcuts would otherwise act on the notes behind it.
function onKeydown(e: KeyboardEvent) {
  e.stopPropagation()
  if (e.key === 'Escape') {
    e.preventDefault()
    emit('close')
  } else if (e.key === 'Tab') trapTab(e)
}
</script>

<template>
  <Teleport to="body">
    <div class="detail-overlay" @pointerdown="onPointerdown" @click="onOverlayClick" @keydown="onKeydown">
      <div
        ref="panel"
        class="detail-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-title"
        tabindex="-1"
      >
        <header class="detail-head">
          <h2 id="detail-title">{{ title }}</h2>
          <button type="button" class="detail-close" aria-label="Fermer" title="Fermer (Échap)" @click="emit('close')">✕</button>
        </header>
        <div class="note-body detail-content" @click="onContentClick" v-html="html" />
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.detail-content :deep(.task-checkbox:disabled) {
  cursor: default;
}
.detail-overlay {
  position: fixed;
  inset: 0;
  display: grid;
  place-items: center;
  background: var(--overlay);
  z-index: 20;
  padding: 1rem;
}
.detail-panel {
  display: flex;
  flex-direction: column;
  width: min(42rem, 100%);
  max-height: min(80vh, 48rem);
  background: var(--bg-elev);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  outline: none;
}
.detail-head {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  padding: 1rem 1.25rem 0.5rem;
}
h2 {
  flex: 1;
  margin: 0;
  font-size: 1.0625rem;
  line-height: 1.4;
}
.detail-close {
  flex: none;
  padding: 0.15rem 0.5rem;
  color: var(--text-dim);
  background: transparent;
}
.detail-close:hover {
  color: var(--text);
}
.detail-content {
  overflow-y: auto;
  padding: 0 1.25rem 1rem;
}
</style>
