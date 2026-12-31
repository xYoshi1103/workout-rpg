import { useEffect, useState } from 'react'

/** Zeichnet ein Bild, sobald `draw` gesetzt ist, und bietet Teilen und Speichern an. */
export function useShareImage(draw: (() => Promise<Blob | null>) | null, name: string) {
  const [image, setImage] = useState<{ file: File; url: string } | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!draw) return
    let url = ''
    let gone = false
    setFailed(false)
    draw().then((blob) => {
      if (gone) return
      if (!blob) return setFailed(true)
      url = URL.createObjectURL(blob)
      setImage({ file: new File([blob], name, { type: 'image/png' }), url })
    }).catch(() => { if (!gone) setFailed(true) })
    return () => {
      gone = true
      setImage(null)
      if (url) URL.revokeObjectURL(url)
    }
  }, [draw, name])

  return {
    url: image?.url,
    failed,
    canShare: !!image && !!navigator.canShare?.({ files: [image.file] }),
    share: () => { if (image) void navigator.share({ files: [image.file] }).catch(() => {}) },
    save: () => {
      if (!image) return
      const a = document.createElement('a')
      a.href = image.url
      a.download = image.file.name
      a.click()
    },
  }
}
