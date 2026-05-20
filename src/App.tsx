import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Editor } from './Editor'
import { Preview } from './Preview'
import { Guide, GuideIcon } from './Guide'
import { openFile, saveFile, fsAccessSupported } from './file'

const STORAGE_KEY = 'mdx-editor:draft:v1'
const STORAGE_META = 'mdx-editor:meta:v1'
const STORAGE_PREFS = 'mdx-editor:prefs:v1'

const SAMPLE = `# Welcome to the MDX Editor

A minimal, fast editor for **MDX** in your browser.

## What is MDX?

MDX lets you write *Markdown* with **JSX** components mixed in. It's perfect for
documentation, blogs, and content that needs interactivity.

## Features

- Live preview as you type
- GitHub-Flavored Markdown (tables, task lists, strikethrough)
- Syntax highlighting in fenced code blocks
- Open and save files directly to disk${fsAccessSupported ? '' : ' (download fallback in this browser)'}
- Auto-saves a draft so you never lose work
- Light & dark themes

## Try a code block

\`\`\`tsx
function greet(name: string) {
  return \`Hello, \${name}!\`
}
\`\`\`

## Tasks

- [x] Render markdown
- [x] Compile MDX off the main thread
- [ ] Ship it

> Pro tip: press **⌘S** to save, **⌘O** to open, **⌘N** for a fresh draft.

| Shortcut | Action |
| -------- | ------ |
| ⌘S       | Save   |
| ⌘O       | Open   |
| ⌘N       | New    |
| ⌘\\\\       | Toggle view |
`

type View = 'split' | 'editor' | 'preview'
type Theme = 'light' | 'dark' | 'auto'

type Meta = {
  name: string
  savedHash: string
}

type Prefs = {
  view: View
  theme: Theme
  splitRatio: number
  lineNumbers: boolean
}

const defaultPrefs: Prefs = {
  view: 'split',
  theme: 'auto',
  splitRatio: 0.5,
  lineNumbers: false,
}

function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(STORAGE_PREFS)
    if (!raw) return defaultPrefs
    return { ...defaultPrefs, ...JSON.parse(raw) }
  } catch {
    return defaultPrefs
  }
}

function quickHash(s: string): string {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return String(h)
}

export default function App() {
  const [doc, setDoc] = useState<string>(() => localStorage.getItem(STORAGE_KEY) ?? SAMPLE)
  const [meta, setMeta] = useState<Meta>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_META)
      if (raw) return JSON.parse(raw)
    } catch {}
    return { name: 'untitled.mdx', savedHash: quickHash(localStorage.getItem(STORAGE_KEY) ?? SAMPLE) }
  })
  const [handle, setHandle] = useState<FileSystemFileHandle | null>(null)
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs)
  const [toast, setToast] = useState<string | null>(null)
  const [guideOpen, setGuideOpen] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [draftName, setDraftName] = useState(meta.name)
  const nameInputRef = useRef<HTMLInputElement | null>(null)

  const dirty = quickHash(doc) !== meta.savedHash

  // Persist draft + meta + prefs
  useEffect(() => {
    const id = window.setTimeout(() => localStorage.setItem(STORAGE_KEY, doc), 250)
    return () => window.clearTimeout(id)
  }, [doc])
  useEffect(() => {
    localStorage.setItem(STORAGE_META, JSON.stringify(meta))
  }, [meta])
  useEffect(() => {
    localStorage.setItem(STORAGE_PREFS, JSON.stringify(prefs))
  }, [prefs])

  // Theme
  const effectiveTheme = useEffectiveTheme(prefs.theme)
  useEffect(() => {
    document.documentElement.dataset.theme = effectiveTheme
  }, [effectiveTheme])

  // Beforeunload guard
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirty && handle) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty, handle])

  const flashToast = useCallback((msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(null), 1600)
  }, [])

  const startRename = useCallback(() => {
    setDraftName(meta.name)
    setRenaming(true)
  }, [meta.name])

  const cancelRename = useCallback(() => {
    setDraftName(meta.name)
    setRenaming(false)
  }, [meta.name])

  const commitRename = useCallback(() => {
    const nextName = draftName.trim()
    if (!nextName || nextName === meta.name) {
      setDraftName(meta.name)
      setRenaming(false)
      return
    }

    setMeta((m) => ({ ...m, name: nextName }))
    setHandle(null)
    setRenaming(false)
    flashToast(`Renamed to ${nextName}`)
  }, [draftName, meta.name, flashToast])

  useEffect(() => {
    if (!renaming) return
    nameInputRef.current?.focus()
    nameInputRef.current?.select()
  }, [renaming])

  const handleOpen = useCallback(async () => {
    if (dirty && !confirm('You have unsaved changes. Open another file anyway?')) return
    const f = await openFile()
    if (!f) return
    setDoc(f.text)
    setHandle(f.handle)
    setMeta({ name: f.name, savedHash: quickHash(f.text) })
    flashToast(`Opened ${f.name}`)
  }, [dirty, flashToast])

  const handleSave = useCallback(
    async (saveAs = false) => {
      const res = await saveFile(doc, { name: meta.name, handle }, saveAs)
      if (!res) return
      setHandle(res.handle)
      setMeta({ name: res.name, savedHash: quickHash(doc) })
      flashToast(`Saved ${res.name}`)
    },
    [doc, meta.name, handle, flashToast],
  )

  const handleNew = useCallback(() => {
    if (dirty && !confirm('You have unsaved changes. Start a new file anyway?')) return
    setDoc('')
    setHandle(null)
    setMeta({ name: 'untitled.mdx', savedHash: quickHash('') })
    flashToast('New file')
  }, [dirty, flashToast])

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey
      if (!mod) return
      const k = e.key.toLowerCase()
      if (k === 's') {
        e.preventDefault()
        handleSave(e.shiftKey)
      } else if (k === 'o') {
        e.preventDefault()
        handleOpen()
      } else if (k === 'n') {
        e.preventDefault()
        handleNew()
      } else if (k === '\\') {
        e.preventDefault()
        setPrefs((p) => ({
          ...p,
          view: p.view === 'split' ? 'editor' : p.view === 'editor' ? 'preview' : 'split',
        }))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [handleOpen, handleSave, handleNew])

  // Drag-and-drop
  const [dragOver, setDragOver] = useState(false)
  const dragResetTimer = useRef<number | null>(null)
  useEffect(() => {
    const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes('Files')
    const clearDragState = () => {
      if (dragResetTimer.current !== null) {
        window.clearTimeout(dragResetTimer.current)
        dragResetTimer.current = null
      }
      setDragOver(false)
    }
    const scheduleDragReset = () => {
      if (dragResetTimer.current !== null) window.clearTimeout(dragResetTimer.current)
      dragResetTimer.current = window.setTimeout(() => {
        dragResetTimer.current = null
        setDragOver(false)
      }, 250)
    }
    const onDragOver = (e: DragEvent) => {
      if (hasFiles(e)) {
        e.preventDefault()
        setDragOver(true)
        scheduleDragReset()
      }
    }
    const onDragLeave = (e: DragEvent) => {
      const leftWindow = e.clientX <= 0 || e.clientY <= 0 || e.clientX >= window.innerWidth || e.clientY >= window.innerHeight
      if (e.target === document.documentElement || leftWindow) clearDragState()
    }
    const onDrop = async (e: DragEvent) => {
      e.preventDefault()
      clearDragState()
      const file = e.dataTransfer?.files?.[0]
      if (!file) return
      const text = await file.text()
      setDoc(text)
      setHandle(null)
      setMeta({ name: file.name, savedHash: quickHash(text) })
      flashToast(`Opened ${file.name}`)
    }
    window.addEventListener('dragover', onDragOver)
    window.addEventListener('dragleave', onDragLeave)
    window.addEventListener('drop', onDrop)
    window.addEventListener('dragend', clearDragState)
    window.addEventListener('blur', clearDragState)
    return () => {
      clearDragState()
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('dragleave', onDragLeave)
      window.removeEventListener('drop', onDrop)
      window.removeEventListener('dragend', clearDragState)
      window.removeEventListener('blur', clearDragState)
    }
  }, [flashToast])

  // Resizable split
  const splitRef = useRef<HTMLDivElement | null>(null)
  const [dragging, setDragging] = useState(false)
  useEffect(() => {
    if (!dragging) return
    const onMove = (e: MouseEvent) => {
      const el = splitRef.current
      if (!el) return
      const r = el.getBoundingClientRect()
      const ratio = Math.min(0.85, Math.max(0.15, (e.clientX - r.left) / r.width))
      setPrefs((p) => ({ ...p, splitRatio: ratio }))
    }
    const onUp = () => setDragging(false)
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [dragging])

  const counts = useMemo(() => countWords(doc), [doc])

  const cycleTheme = () =>
    setPrefs((p) => ({
      ...p,
      theme: p.theme === 'auto' ? 'light' : p.theme === 'light' ? 'dark' : 'auto',
    }))

  const themeIcon = prefs.theme === 'auto' ? AutoIcon : prefs.theme === 'light' ? SunIcon : MoonIcon

  const editorWidth = prefs.view === 'editor' ? '100%' : prefs.view === 'preview' ? '0%' : `${prefs.splitRatio * 100}%`
  const previewWidth = prefs.view === 'preview' ? '100%' : prefs.view === 'editor' ? '0%' : `${(1 - prefs.splitRatio) * 100}%`

  return (
    <div className={`app${dragOver ? ' is-drag' : ''}`}>
      <header className="toolbar">
        <div className="brand">
          {renaming ? (
            <input
              ref={nameInputRef}
              className="title-input"
              value={draftName}
              aria-label="File name"
              onChange={(e) => setDraftName(e.target.value)}
              onBlur={commitRename}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitRename()
                if (e.key === 'Escape') cancelRename()
              }}
            />
          ) : (
            <button className="title title-button" onClick={startRename} title="Rename file">
              <span className="title-text">{meta.name}</span>
              {dirty ? <span className="dot" aria-label="unsaved" /> : null}
            </button>
          )}
        </div>

        <div className="actions">
          <ToolbarButton onClick={handleNew} title="New (⌘N)">
            New
          </ToolbarButton>
          <ToolbarButton onClick={handleOpen} title="Open (⌘O)">
            Open
          </ToolbarButton>
          <ToolbarButton onClick={() => handleSave(false)} title="Save (⌘S)" primary>
            Save
          </ToolbarButton>
        </div>

        <div className="view-controls">
          <SegButton active={prefs.view === 'editor'} onClick={() => setPrefs((p) => ({ ...p, view: 'editor' }))} title="Editor only">
            <EditorIcon />
          </SegButton>
          <SegButton active={prefs.view === 'split'} onClick={() => setPrefs((p) => ({ ...p, view: 'split' }))} title="Split (⌘\\)">
            <SplitIcon />
          </SegButton>
          <SegButton active={prefs.view === 'preview'} onClick={() => setPrefs((p) => ({ ...p, view: 'preview' }))} title="Preview only">
            <PreviewIcon />
          </SegButton>
          <button
            className={`icon-btn${guideOpen ? ' is-active' : ''}`}
            onClick={() => setGuideOpen((v) => !v)}
            title="MDX guide"
            aria-expanded={guideOpen}
          >
            <GuideIcon />
          </button>
          <button className="icon-btn" onClick={cycleTheme} title={`Theme: ${prefs.theme}`}>
            {themeIcon()}
          </button>
        </div>
      </header>

      <div className="split" ref={splitRef}>
        <section className="pane editor-pane" style={{ width: editorWidth, display: prefs.view === 'preview' ? 'none' : 'flex' }}>
          <Editor value={doc} onChange={setDoc} showLineNumbers={prefs.lineNumbers} />
        </section>

        {prefs.view === 'split' && (
          <div
            className={`divider${dragging ? ' is-dragging' : ''}`}
            onMouseDown={() => setDragging(true)}
            onDoubleClick={() => setPrefs((p) => ({ ...p, splitRatio: 0.5 }))}
            title="Drag to resize · double-click to reset"
          />
        )}

        <section className="pane preview-pane" style={{ width: previewWidth, display: prefs.view === 'editor' ? 'none' : 'flex' }}>
          <Preview source={doc} />
        </section>
      </div>

      <footer className="statusbar">
        <span className="status-left">
          {dirty ? 'Unsaved changes' : handle ? 'Saved' : 'Draft (local only)'}
        </span>
        <span className="status-right">
          {counts.words} words · {counts.chars} chars · {counts.lines} lines
        </span>
      </footer>

      {toast && <div className="toast">{toast}</div>}
      {dragOver && <div className="drop-overlay">Drop to open</div>}
      <Guide open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  )
}

function useEffectiveTheme(theme: Theme): 'light' | 'dark' {
  const [systemDark, setSystemDark] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches,
  )
  useEffect(() => {
    const mql = window.matchMedia('(prefers-color-scheme: dark)')
    const cb = (e: MediaQueryListEvent) => setSystemDark(e.matches)
    mql.addEventListener('change', cb)
    return () => mql.removeEventListener('change', cb)
  }, [])
  if (theme === 'auto') return systemDark ? 'dark' : 'light'
  return theme
}

function countWords(s: string) {
  const trimmed = s.trim()
  const words = trimmed.length === 0 ? 0 : trimmed.split(/\s+/).length
  const chars = s.length
  const lines = s === '' ? 0 : s.split('\n').length
  return { words, chars, lines }
}

function ToolbarButton({
  children,
  onClick,
  title,
  primary,
}: {
  children: React.ReactNode
  onClick: () => void
  title?: string
  primary?: boolean
}) {
  return (
    <button className={`btn${primary ? ' btn-primary' : ''}`} onClick={onClick} title={title}>
      {children}
    </button>
  )
}

function SegButton({
  children,
  active,
  onClick,
  title,
}: {
  children: React.ReactNode
  active: boolean
  onClick: () => void
  title?: string
}) {
  return (
    <button className={`seg${active ? ' is-active' : ''}`} onClick={onClick} title={title}>
      {children}
    </button>
  )
}

const EditorIcon = () => (
  <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.4">
    <rect x="2" y="3" width="12" height="10" rx="1.5" />
    <path d="M5 6h6M5 8.5h6M5 11h4" strokeLinecap="round" />
  </svg>
)
const PreviewIcon = () => (
  <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.4">
    <rect x="2" y="3" width="12" height="10" rx="1.5" />
    <path d="M5 6.5h6M5 9h6M5 11.5h3" strokeLinecap="round" />
    <circle cx="11.2" cy="11.4" r="1" fill="currentColor" stroke="none" />
  </svg>
)
const SplitIcon = () => (
  <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.4">
    <rect x="2" y="3" width="12" height="10" rx="1.5" />
    <path d="M8 3v10" />
  </svg>
)
const SunIcon = () => (
  <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.4">
    <circle cx="8" cy="8" r="2.8" />
    <path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M3.4 12.6l1.1-1.1M11.5 4.5l1.1-1.1" strokeLinecap="round" />
  </svg>
)
const MoonIcon = () => (
  <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.4">
    <path d="M13 9.5A5.5 5.5 0 0 1 6.5 3a5 5 0 1 0 6.5 6.5z" strokeLinejoin="round" />
  </svg>
)
const AutoIcon = () => (
  <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.4">
    <circle cx="8" cy="8" r="5.5" />
    <path d="M8 2.5v11" />
    <path d="M8 13.5a5.5 5.5 0 0 0 0-11z" fill="currentColor" stroke="none" />
  </svg>
)
