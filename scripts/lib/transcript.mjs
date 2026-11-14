// Finds the <note> blocks Claude writes in its answers.
//
// A block opens with a line that starts with <note> (or <note pin> for a pinned note) and closes with a line
// that ends with </note>. The first line is the title, the rest is the markdown body. Mentions inside a sentence
// (`<note>` in inline code) and examples inside code fences outside a block are ignored;
// code fences inside a block belong to the body.

const OPEN = /^\s*<note(\s+pin)?>/
const CLOSE = /<\/note>\s*$/
const FENCE = /^\s*(```|~~~)/

export function extractNotes(text) {
  const notes = []
  let inFence = false
  let block = null
  let pinned = false

  for (const line of text.split(/\r?\n/)) {
    if (block) {
      if (CLOSE.test(line)) {
        block.push(line.replace(CLOSE, ''))
        const note = toNote(block.join('\n'), pinned)
        if (note) notes.push(note)
        block = null
      } else {
        block.push(line)
      }
      continue
    }
    if (FENCE.test(line)) {
      inFence = !inFence
      continue
    }
    const open = inFence ? null : line.match(OPEN)
    if (!open) continue

    pinned = Boolean(open[1])
    const rest = line.slice(open[0].length)
    if (CLOSE.test(rest)) {
      const note = toNote(rest.replace(CLOSE, ''), pinned)
      if (note) notes.push(note)
    } else {
      block = [rest]
    }
  }
  return notes
}

function toNote(inner, pinned) {
  const content = inner.trim()
  if (!content) return null
  const newline = content.indexOf('\n')
  const title = (newline === -1 ? content : content.slice(0, newline)).replace(/^#+\s*/, '').trim()
  const body = newline === -1 ? '' : content.slice(newline + 1).trim()
  // The board needs a body: a one-line note becomes an untitled note.
  if (!body) return { title: null, body: title, pinned }
  return { title: title || null, body, pinned }
}

// Text of the assistant messages of a Claude Code transcript (JSON Lines).
export function assistantTexts(jsonl) {
  const texts = []
  for (const line of jsonl.split('\n')) {
    if (!line.trim()) continue
    let event
    try {
      event = JSON.parse(line)
    } catch {
      continue
    }
    if (event?.type !== 'assistant') continue
    const content = event.message?.content
    if (typeof content === 'string') texts.push(content)
    else if (Array.isArray(content)) {
      for (const part of content) {
        if (part?.type === 'text' && typeof part.text === 'string') texts.push(part.text)
      }
    }
  }
  return texts
}

export function notesFromTranscript(jsonl) {
  return assistantTexts(jsonl).flatMap(extractNotes)
}

// Claude Code may run the Stop hook before the answer that just ended is written to the transcript;
// the hook input carries that answer as last_assistant_message, so its notes are read from there too.
export function notesFromStop(jsonl, lastMessage) {
  const notes = notesFromTranscript(jsonl)
  const known = new Set(notes.map((n) => JSON.stringify(n)))
  const fresh = typeof lastMessage === 'string' ? extractNotes(lastMessage) : []
  return [...notes, ...fresh.filter((n) => !known.has(JSON.stringify(n)))]
}
