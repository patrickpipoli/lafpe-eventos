/**
 * Resizes and compresses an uploaded image file (PNG, JPG, WebP, SVG) into a
 * compact data URL suitable for Firestore documents and fast PWA rendering,
 * preserving alpha transparency.
 */
export async function processLogoFile(file: File, maxSize = 256): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecione um arquivo de imagem válido (PNG, JPG, WebP ou SVG).')
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('A imagem é muito grande (limite de 10 MB).')
  }

  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'))
      el.src = objectUrl
    })

    const naturalW = img.naturalWidth || maxSize
    const naturalH = img.naturalHeight || maxSize
    const scale = Math.min(1, maxSize / Math.max(naturalW, naturalH))
    const targetW = Math.max(1, Math.round(naturalW * scale))
    const targetH = Math.max(1, Math.round(naturalH * scale))

    const canvas = document.createElement('canvas')
    canvas.width = targetW
    canvas.height = targetH
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      throw new Error('Navegador não suporta processamento de imagem.')
    }

    ctx.clearRect(0, 0, targetW, targetH)
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, targetW, targetH)

    // Prefer WebP with alpha for compact Firestore storage; fall back to PNG if unsupported
    const webp = canvas.toDataURL('image/webp', 0.88)
    if (webp.startsWith('data:image/webp') && webp.length < 180_000) {
      return webp
    }
    const png = canvas.toDataURL('image/png')
    if (png.length > 350_000) {
      // Retry smaller size to stay safely within Firestore document limits
      const small = document.createElement('canvas')
      const smallScale = Math.min(1, 160 / Math.max(naturalW, naturalH))
      small.width = Math.max(1, Math.round(naturalW * smallScale))
      small.height = Math.max(1, Math.round(naturalH * smallScale))
      const sctx = small.getContext('2d')
      if (sctx) {
        sctx.drawImage(img, 0, 0, small.width, small.height)
        return small.toDataURL('image/png')
      }
    }
    return png
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

/**
 * Compresses a match photo into a lightweight WebP/JPEG data URL (<= ~110 KB)
 * so multiple photos per match remain safely within Firestore's 1 MiB document limit
 * and load rapidly on mobile networks.
 */
export async function processMatchPhotoFile(file: File, maxSize = 960): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecione um arquivo de imagem válido (JPG, PNG ou WebP).')
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('A foto é muito grande (limite de 15 MB por arquivo).')
  }

  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Não foi possível ler a foto selecionada.'))
      el.src = objectUrl
    })

    const naturalW = img.naturalWidth || maxSize
    const naturalH = img.naturalHeight || maxSize

    const encodeAt = (edge: number, quality: number): string => {
      const scale = Math.min(1, edge / Math.max(naturalW, naturalH))
      const targetW = Math.max(1, Math.round(naturalW * scale))
      const targetH = Math.max(1, Math.round(naturalH * scale))
      const canvas = document.createElement('canvas')
      canvas.width = targetW
      canvas.height = targetH
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Navegador não suporta processamento de imagem.')
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, 0, 0, targetW, targetH)
      const webp = canvas.toDataURL('image/webp', quality)
      if (webp.startsWith('data:image/webp')) return webp
      return canvas.toDataURL('image/jpeg', quality)
    }

    let result = encodeAt(maxSize, 0.76)
    if (result.length > 135_000) {
      result = encodeAt(760, 0.68)
    }
    if (result.length > 135_000) {
      result = encodeAt(600, 0.62)
    }
    return result
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}
