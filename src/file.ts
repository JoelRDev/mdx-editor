// File I/O with File System Access API + graceful fallback to download/upload.

type FsHandle = FileSystemFileHandle | null

const hasFsAccess = typeof (window as any).showOpenFilePicker === 'function'

export type OpenedFile = {
  name: string
  text: string
  handle: FsHandle
}

export async function openFile(): Promise<OpenedFile | null> {
  if (hasFsAccess) {
    try {
      const [handle] = await (window as any).showOpenFilePicker({
        types: [
          {
            description: 'MDX / Markdown',
            accept: { 'text/markdown': ['.mdx', '.md', '.markdown'] },
          },
        ],
        multiple: false,
      })
      const file = await handle.getFile()
      const text = await file.text()
      return { name: file.name, text, handle }
    } catch (err) {
      // User cancelled
      if ((err as DOMException).name === 'AbortError') return null
      throw err
    }
  }

  // Fallback: hidden input
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.mdx,.md,.markdown,text/markdown'
    input.onchange = async () => {
      const file = input.files?.[0]
      if (!file) return resolve(null)
      const text = await file.text()
      resolve({ name: file.name, text, handle: null })
    }
    input.oncancel = () => resolve(null)
    input.click()
  })
}

export async function saveFile(
  text: string,
  current: { name: string; handle: FsHandle },
  saveAs = false,
): Promise<{ name: string; handle: FsHandle } | null> {
  if (hasFsAccess) {
    try {
      let handle = current.handle
      if (!handle || saveAs) {
        handle = await (window as any).showSaveFilePicker({
          suggestedName: current.name || 'untitled.mdx',
          types: [
            {
              description: 'MDX',
              accept: { 'text/markdown': ['.mdx', '.md'] },
            },
          ],
        })
      }
      const writable = await handle!.createWritable()
      await writable.write(text)
      await writable.close()
      return { name: handle!.name, handle: handle! }
    } catch (err) {
      if ((err as DOMException).name === 'AbortError') return null
      throw err
    }
  }

  // Fallback: download
  const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = current.name || 'untitled.mdx'
  a.click()
  URL.revokeObjectURL(url)
  return { name: a.download, handle: null }
}

export const fsAccessSupported = hasFsAccess
