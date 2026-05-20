import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { run } from '@mdx-js/mdx'
import * as runtime from 'react/jsx-runtime'
import hljs from 'highlight.js/lib/common'
import MdxWorker from './mdx.worker.ts?worker'

type WorkerRes =
  | { id: number; ok: true; code: string }
  | { id: number; ok: false; error: string }

type Props = {
  source: string
  debounceMs?: number
}

const DEBOUNCE_DEFAULT = 180
const COMPILE_TIMEOUT_MS = 8000

export const Preview = memo(function Preview({ source, debounceMs = DEBOUNCE_DEFAULT }: Props) {
  const [Content, setContent] = useState<React.ComponentType<{ components?: Record<string, React.ComponentType<any>> }> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [compiling, setCompiling] = useState(false)

  const workerRef = useRef<Worker | null>(null)
  const reqIdRef = useRef(0)
  const lastDoneRef = useRef(0)
  const watchdogRef = useRef<number | null>(null)

  const clearWatchdog = useCallback(() => {
    if (watchdogRef.current !== null) {
      window.clearTimeout(watchdogRef.current)
      watchdogRef.current = null
    }
  }, [])

  const spawnWorker = useCallback((): Worker => {
    const w = new MdxWorker()

    w.addEventListener('message', async (e: MessageEvent<WorkerRes>) => {
      const msg = e.data
      if (msg.id <= lastDoneRef.current) return
      lastDoneRef.current = msg.id
      clearWatchdog()

      if (!msg.ok) {
        setError(msg.error)
        setCompiling(false)
        return
      }

      try {
        const mod = await run(msg.code, { ...(runtime as any), baseUrl: import.meta.url })
        const C = mod.default as React.ComponentType<{ components?: Record<string, React.ComponentType<any>> }>
        setContent(() => C)
        setError(null)
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err))
      } finally {
        setCompiling(false)
      }
    })

    const onWorkerCrash = (e: ErrorEvent | MessageEvent) => {
      const detail = 'message' in e && typeof (e as ErrorEvent).message === 'string'
        ? (e as ErrorEvent).message
        : 'Worker crashed'
      setError(`Preview worker failed: ${detail}. Restarting…`)
      setCompiling(false)
      clearWatchdog()
      // Replace with a fresh worker so the next keystroke compiles cleanly.
      try { w.terminate() } catch {}
      workerRef.current = spawnWorker()
    }
    w.addEventListener('error', onWorkerCrash)
    w.addEventListener('messageerror', onWorkerCrash)

    return w
  }, [clearWatchdog])

  // Initialize / dispose the worker once.
  useEffect(() => {
    workerRef.current = spawnWorker()
    return () => {
      clearWatchdog()
      workerRef.current?.terminate()
      workerRef.current = null
    }
  }, [spawnWorker, clearWatchdog])

  // Schedule a compile each time the source changes.
  useEffect(() => {
    const handle = window.setTimeout(() => {
      const w = workerRef.current
      if (!w) return
      setCompiling(true)
      const id = ++reqIdRef.current
      w.postMessage({ id, source })

      clearWatchdog()
      watchdogRef.current = window.setTimeout(() => {
        if (id <= lastDoneRef.current) return
        lastDoneRef.current = id
        setError('Preview timed out (took longer than 8s). The worker has been restarted — try editing again.')
        setCompiling(false)
        try { w.terminate() } catch {}
        workerRef.current = spawnWorker()
      }, COMPILE_TIMEOUT_MS)
    }, debounceMs)
    return () => window.clearTimeout(handle)
  }, [source, debounceMs, spawnWorker, clearWatchdog])

  const contentRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    const root = contentRef.current
    if (!root) return
    root.querySelectorAll<HTMLElement>('pre > code').forEach((el) => {
      if (el.dataset.highlighted === 'yes') return
      try {
        hljs.highlightElement(el)
      } catch {
        // ignore — keep the un-highlighted source visible
      }
    })
  }, [Content])

  return (
    <div className="preview-scroll">
      <div className="preview-content prose" ref={contentRef}>
        {error ? (
          <div className="error">
            <strong>MDX error</strong>
            <pre>{error}</pre>
          </div>
        ) : Content ? (
          <Content components={mdxComponents} />
        ) : (
          <div className="empty">Preview will appear here…</div>
        )}
      </div>
      <div className={`compile-indicator${compiling ? ' is-on' : ''}`} aria-hidden />
    </div>
  )
})

// Custom components — keeps the rendered output styleable & semantically clean
const mdxComponents = {
  a: (props: any) => <a {...props} target="_blank" rel="noreferrer noopener" />,
}
