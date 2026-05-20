import { useEffect, useRef } from 'react'
import { EditorState, Compartment } from '@codemirror/state'
import { EditorView, keymap, lineNumbers, highlightActiveLine, drawSelection } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { markdown } from '@codemirror/lang-markdown'
import { languages } from '@codemirror/language-data'
import { HighlightStyle, syntaxHighlighting, indentOnInput, bracketMatching, defaultHighlightStyle } from '@codemirror/language'
import { tags as t } from '@lezer/highlight'

const baseTheme = EditorView.theme({
  '&': {
    height: '100%',
    fontSize: '15px',
    backgroundColor: 'transparent',
  },
  '.cm-scroller': {
    fontFamily: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace',
    lineHeight: '1.65',
    padding: '24px 0',
  },
  '.cm-content': {
    padding: '0 28px',
    caretColor: 'var(--accent)',
    maxWidth: '780px',
    margin: '0 auto',
  },
  '.cm-line': {
    padding: '0',
  },
  '&.cm-focused': {
    outline: 'none',
  },
  '.cm-gutters': {
    backgroundColor: 'transparent',
    border: 'none',
    color: 'var(--muted-2)',
    paddingRight: '8px',
  },
  '.cm-activeLineGutter, .cm-activeLine': {
    backgroundColor: 'var(--active-line)',
  },
  '.cm-cursor': {
    borderLeftColor: 'var(--accent)',
    borderLeftWidth: '2px',
  },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection': {
    backgroundColor: 'var(--selection)',
  },
})

const mdHighlight = HighlightStyle.define([
  { tag: t.heading1, fontSize: '1.6em', fontWeight: '700', color: 'var(--text)' },
  { tag: t.heading2, fontSize: '1.35em', fontWeight: '700', color: 'var(--text)' },
  { tag: t.heading3, fontSize: '1.15em', fontWeight: '600', color: 'var(--text)' },
  { tag: [t.heading4, t.heading5, t.heading6], fontWeight: '600', color: 'var(--text)' },
  { tag: t.strong, fontWeight: '700', color: 'var(--text)' },
  { tag: t.emphasis, fontStyle: 'italic', color: 'var(--text)' },
  { tag: t.link, color: 'var(--accent)', textDecoration: 'underline' },
  { tag: t.url, color: 'var(--accent)' },
  { tag: t.monospace, color: 'var(--accent-2)', fontFamily: 'ui-monospace, "SF Mono", Menlo, monospace' },
  { tag: t.quote, color: 'var(--muted)', fontStyle: 'italic' },
  { tag: t.list, color: 'var(--accent)' },
  { tag: t.processingInstruction, color: 'var(--muted-2)' },
  { tag: t.contentSeparator, color: 'var(--muted-2)' },
  { tag: t.atom, color: 'var(--accent)' },
  { tag: t.keyword, color: 'var(--accent-2)' },
  { tag: t.tagName, color: 'var(--accent-2)' },
  { tag: t.attributeName, color: 'var(--accent)' },
  { tag: t.attributeValue, color: 'var(--accent-3)' },
  { tag: t.string, color: 'var(--accent-3)' },
  { tag: t.comment, color: 'var(--muted-2)', fontStyle: 'italic' },
])

type Props = {
  value: string
  onChange: (v: string) => void
  showLineNumbers?: boolean
}

export function Editor({ value, onChange, showLineNumbers = false }: Props) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const viewRef = useRef<EditorView | null>(null)
  const onChangeRef = useRef(onChange)
  const gutterCompartment = useRef(new Compartment()).current

  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  useEffect(() => {
    if (!hostRef.current) return

    const state = EditorState.create({
      doc: value,
      extensions: [
        history(),
        drawSelection(),
        indentOnInput(),
        bracketMatching(),
        highlightActiveLine(),
        gutterCompartment.of(showLineNumbers ? lineNumbers() : []),
        markdown({ codeLanguages: languages, addKeymap: true }),
        syntaxHighlighting(mdHighlight),
        syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
        keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
        EditorView.lineWrapping,
        baseTheme,
        EditorView.updateListener.of((u) => {
          if (u.docChanged) onChangeRef.current(u.state.doc.toString())
        }),
      ],
    })

    const view = new EditorView({ state, parent: hostRef.current })
    viewRef.current = view
    view.focus()

    return () => {
      view.destroy()
      viewRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // External value sync (when opening a new file)
  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    const current = view.state.doc.toString()
    if (current !== value) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
      })
    }
  }, [value])

  // Toggle line numbers
  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    view.dispatch({
      effects: gutterCompartment.reconfigure(showLineNumbers ? lineNumbers() : []),
    })
  }, [showLineNumbers, gutterCompartment])

  return <div ref={hostRef} className="editor-host" />
}
