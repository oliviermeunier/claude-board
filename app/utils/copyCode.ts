// Handles a click on the copy button of a rendered code block; returns true when the click was one.
export function copyCodeOnClick(e: MouseEvent): boolean {
  const button = (e.target as HTMLElement | null)?.closest('button.copy-code') as HTMLElement | null
  const wrap = button?.closest('.code-wrap') as HTMLElement | null
  if (!button || !wrap) return false
  const raw = wrap.getAttribute('data-raw') ?? ''
  const decoded = raw
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
  navigator.clipboard.writeText(decoded).then(() => {
    button.classList.add('copied')
    setTimeout(() => button.classList.remove('copied'), 1200)
  })
  return true
}
