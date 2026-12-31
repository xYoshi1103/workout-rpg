import loaderUrl from '@mediapipe/tasks-vision/wasm/vision_wasm_internal.js?url'
import wasmUrl from '@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm?url'
import modelUrl from '../assets/freistellen/koerper.tflite?url'
import { bodyBox, guidedFilter, joinPasses, sharpen } from './guided'

/** Größe der Maske. Fürs Handy scharf genug und schnell fertig. */
const W = 540, H = 720
/** Darunter ist auf dem Foto kein Körper zu sehen */
const MIN_BODY = 0.03

export interface Cutter {
  /** PNG, das nur aus Durchsichtigkeit besteht (Körper deckend), oder null, wenn kein Körper zu sehen ist */
  mask: (photo: Blob) => Promise<Blob | null>
  close: () => void
}

/**
 * Sucht den Körper auf Fotos. Alles passiert auf diesem Gerät.
 * MediaPipe wird erst hier geladen, beim ersten Mal aus dem Netz, danach liegt es im Speicher der App.
 * Seine Messwerte an Google sperrt die Regel (Content-Security-Policy) in index.html.
 */
export async function openCutter(): Promise<Cutter> {
  const { ImageSegmenter } = await import('@mediapipe/tasks-vision')
  const seg = await ImageSegmenter.createFromOptions(
    { wasmLoaderPath: loaderUrl, wasmBinaryPath: wasmUrl },
    { baseOptions: { modelAssetPath: modelUrl, delegate: 'CPU' }, runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false },
  )
  const find = (src: HTMLCanvasElement) => {
    const masks = seg.segment(src).confidenceMasks!
    // Die erste Maske ist der Hintergrund, alles andere gehört zum Körper
    const out = Float32Array.from(masks[0].getAsFloat32Array(), (v) => 1 - v)
    masks.forEach((m) => m.close())
    return out
  }
  return {
    close: () => seg.close(),
    async mask(photo) {
      const bitmap = await createImageBitmap(photo)
      const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H })
      const g = canvas.getContext('2d', { willReadFrequently: true })!
      g.drawImage(bitmap, 0, 0, W, H)
      bitmap.close()
      let raw: Float32Array = find(canvas)
      // Zweiter Durchgang nur auf dem Ausschnitt mit dem Körper: das Modell rechnet klein, so werden die Kanten genauer
      const box = bodyBox(raw, W, H)
      if (box) {
        const cut = Object.assign(document.createElement('canvas'), { width: box.w, height: box.h })
        cut.getContext('2d')!.drawImage(canvas, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h)
        raw = joinPasses(raw, find(cut), W, box)
      }
      const img = g.getImageData(0, 0, W, H)
      const gray = new Float32Array(W * H)
      for (let i = 0; i < gray.length; i++) gray[i] = (img.data[i * 4] * 0.3 + img.data[i * 4 + 1] * 0.59 + img.data[i * 4 + 2] * 0.11) / 255
      const alpha = sharpen(guidedFilter(gray, raw, W, H, 7, 0.0008))
      let sum = 0
      for (let i = 0; i < alpha.length; i++) {
        sum += alpha[i]
        img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = 255
        img.data[i * 4 + 3] = Math.round(alpha[i] * 255)
      }
      if (sum / alpha.length < MIN_BODY) return null
      g.putImageData(img, 0, 0)
      return new Promise((ok) => canvas.toBlob(ok, 'image/png'))
    },
  }
}
