import { useEffect, useRef } from 'react'

type Props = {
  open: boolean
  onClose: () => void
}

export function Guide({ open, onClose }: Props) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    closeBtnRef.current?.focus()
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return (
    <>
      <div
        className={`guide-backdrop${open ? ' is-open' : ''}`}
        onClick={onClose}
        aria-hidden={!open}
      />
      <aside
        className={`guide${open ? ' is-open' : ''}`}
        role="dialog"
        aria-label="MDX formatting guide"
        aria-hidden={!open}
      >
        <header className="guide-header">
          <div>
            <h2 className="guide-title">MDX Guide</h2>
            <p className="guide-sub">Markdown syntax + JSX components, side by side.</p>
          </div>
          <button ref={closeBtnRef} className="guide-close" onClick={onClose} title="Close (Esc)">
            <CloseIcon />
          </button>
        </header>

        <div className="guide-body">
          <Section title="Headings" hint="Use # symbols. One # for top-level, more for nested.">
            <Row
              syntax={`# Heading 1
## Heading 2
### Heading 3`}
              preview={
                <>
                  <h1 className="g-h1">Heading 1</h1>
                  <h2 className="g-h2">Heading 2</h2>
                  <h3 className="g-h3">Heading 3</h3>
                </>
              }
            />
          </Section>

          <Section title="Emphasis" hint="Wrap text in *asterisks* or _underscores_.">
            <Row
              syntax={`*italic* or _italic_
**bold** or __bold__
***both***
~~strikethrough~~`}
              preview={
                <p>
                  <em>italic</em> or <em>italic</em>
                  <br />
                  <strong>bold</strong> or <strong>bold</strong>
                  <br />
                  <strong><em>both</em></strong>
                  <br />
                  <del>strikethrough</del>
                </p>
              }
            />
          </Section>

          <Section title="Lists" hint="Use -, *, or + for bullets. Numbers for ordered lists.">
            <Row
              syntax={`- Apples
- Oranges
  - Mandarins
- Pears

1. First
2. Second
3. Third`}
              preview={
                <>
                  <ul className="g-ul">
                    <li>Apples</li>
                    <li>
                      Oranges
                      <ul className="g-ul">
                        <li>Mandarins</li>
                      </ul>
                    </li>
                    <li>Pears</li>
                  </ul>
                  <ol className="g-ol">
                    <li>First</li>
                    <li>Second</li>
                    <li>Third</li>
                  </ol>
                </>
              }
            />
          </Section>

          <Section title="Task lists" hint="Use - [ ] for unchecked, - [x] for checked.">
            <Row
              syntax={`- [x] Write draft
- [x] Edit
- [ ] Publish`}
              preview={
                <ul className="g-ul g-tasks">
                  <li>
                    <input type="checkbox" checked readOnly /> Write draft
                  </li>
                  <li>
                    <input type="checkbox" checked readOnly /> Edit
                  </li>
                  <li>
                    <input type="checkbox" readOnly /> Publish
                  </li>
                </ul>
              }
            />
          </Section>

          <Section title="Links" hint="[label](url) — title in brackets, URL in parens.">
            <Row
              syntax={`[MDX docs](https://mdxjs.com)

<https://example.com>`}
              preview={
                <p>
                  <a className="g-a" href="https://mdxjs.com">MDX docs</a>
                  <br />
                  <a className="g-a" href="https://example.com">https://example.com</a>
                </p>
              }
            />
          </Section>

          <Section title="Images" hint="Same as links, with a leading ! — ![alt](url).">
            <Row
              syntax={`![A sunset](sunset.jpg)`}
              preview={
                <div className="g-img-stub" aria-label="image placeholder">
                  <ImageIcon />
                  <span>A sunset</span>
                </div>
              }
            />
          </Section>

          <Section title="Blockquotes" hint="Prefix lines with >. Nest with >>.">
            <Row
              syntax={`> A quote stands apart
> from the main text.`}
              preview={
                <blockquote className="g-quote">
                  A quote stands apart from the main text.
                </blockquote>
              }
            />
          </Section>

          <Section title="Inline code" hint="Wrap in backticks.">
            <Row
              syntax={'Run `npm install` to begin.'}
              preview={
                <p>
                  Run <code className="g-code-inline">npm install</code> to begin.
                </p>
              }
            />
          </Section>

          <Section title="Code blocks" hint="Triple backticks. Add a language for syntax highlighting.">
            <Row
              syntax={'```tsx\nfunction greet(name: string) {\n  return `Hello, ${name}!`\n}\n```'}
              preview={
                <pre className="g-pre">
                  <code>
                    {`function greet(name: string) {
  return \`Hello, \${name}!\`
}`}
                  </code>
                </pre>
              }
            />
          </Section>

          <Section title="Tables" hint="Pipes separate columns. The --- row sets alignment.">
            <Row
              syntax={`| Name  | Role     |
| ----- | -------- |
| Ada   | Engineer |
| Linus | Hacker   |`}
              preview={
                <table className="g-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Role</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Ada</td>
                      <td>Engineer</td>
                    </tr>
                    <tr>
                      <td>Linus</td>
                      <td>Hacker</td>
                    </tr>
                  </tbody>
                </table>
              }
            />
          </Section>

          <Section title="Horizontal rule" hint="Three or more dashes on their own line.">
            <Row syntax={`---`} preview={<hr className="g-hr" />} />
          </Section>

          <Section title="JSX components" hint="MDX lets you drop JSX directly into the document.">
            <Row
              syntax={`<div style={{
  padding: 12,
  border: '1px solid #ccc',
  borderRadius: 8,
}}>
  Custom **markdown** inside.
</div>`}
              preview={
                <div className="g-jsx-demo">
                  Custom <strong>markdown</strong> inside.
                </div>
              }
            />
          </Section>

          <Section
            title="Frontmatter"
            hint="Add metadata at the top of the file between --- fences."
          >
            <Row
              syntax={`---
title: My post
date: 2026-05-21
tags: [mdx, react]
---`}
              preview={
                <div className="g-frontmatter">
                  <div><span className="g-fm-key">title</span>: My post</div>
                  <div><span className="g-fm-key">date</span>: 2026-05-21</div>
                  <div><span className="g-fm-key">tags</span>: [mdx, react]</div>
                </div>
              }
            />
          </Section>

          <Section title="Shortcuts" hint="Built-in keyboard shortcuts for this editor.">
            <ul className="g-shortcuts">
              <li><kbd>⌘S</kbd> Save</li>
              <li><kbd>⌘O</kbd> Open</li>
              <li><kbd>⌘N</kbd> New file</li>
              <li><kbd>⌘\</kbd> Cycle view (split / editor / preview)</li>
              <li><kbd>Esc</kbd> Close this guide</li>
            </ul>
          </Section>
        </div>
      </aside>
    </>
  )
}

function Section({
  title,
  hint,
  children,
}: {
  title: string
  hint?: string
  children: React.ReactNode
}) {
  return (
    <section className="guide-section">
      <h3 className="guide-section-title">{title}</h3>
      {hint && <p className="guide-section-hint">{hint}</p>}
      {children}
    </section>
  )
}

function Row({ syntax, preview }: { syntax: string; preview: React.ReactNode }) {
  return (
    <div className="guide-row">
      <pre className="guide-syntax"><code>{syntax}</code></pre>
      <div className="guide-preview">{preview}</div>
    </div>
  )
}

const CloseIcon = () => (
  <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
    <path d="M4 4l8 8M12 4l-8 8" />
  </svg>
)

const ImageIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.4">
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <circle cx="8.5" cy="9.5" r="1.5" fill="currentColor" stroke="none" />
    <path d="M21 16l-5-5-9 9" />
  </svg>
)

export const GuideIcon = () => (
  <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.4">
    <circle cx="8" cy="8" r="6.2" />
    <path d="M6.3 6.4a1.8 1.8 0 1 1 2.3 1.7c-.6.2-.9.6-.9 1.2v.3" strokeLinecap="round" />
    <circle cx="8" cy="11.8" r="0.6" fill="currentColor" stroke="none" />
  </svg>
)
