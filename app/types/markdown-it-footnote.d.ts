// The package ships no types; @types/markdown-it-footnote would pull a second copy of the markdown-it types.
declare module 'markdown-it-footnote' {
  import type { MarkdownIt } from 'markdown-it'
  const footnote: (md: MarkdownIt) => void
  export default footnote
}
