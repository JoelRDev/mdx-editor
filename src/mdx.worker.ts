/// <reference lib="webworker" />
import { compile } from '@mdx-js/mdx'
import remarkGfm from 'remark-gfm'

type Req = { id: number; source: string }
type Res =
  | { id: number; ok: true; code: string }
  | { id: number; ok: false; error: string }

self.onmessage = async (e: MessageEvent<Req>) => {
  const { id, source } = e.data
  try {
    const compiled = await compile(source, {
      outputFormat: 'function-body',
      development: false,
      remarkPlugins: [remarkGfm],
    })
    const res: Res = { id, ok: true, code: String(compiled) }
    ;(self as unknown as Worker).postMessage(res)
  } catch (err) {
    const res: Res = { id, ok: false, error: err instanceof Error ? err.message : String(err) }
    ;(self as unknown as Worker).postMessage(res)
  }
}
