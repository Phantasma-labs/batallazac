/** The part of an object R2 sent back for a Range request: from `offset`, `length` bytes, or the last `suffix` bytes. */
export type R2Range = { offset?: number; length?: number; suffix?: number }

/** The single byte range a `Range` header names; null for no header, several ranges or bad syntax (then the whole body is the answer). */
export function parseRange(header: string | null): R2Range | null {
  const m = header === null ? null : /^bytes=(\d*)-(\d*)$/.exec(header.trim())
  if (!m || (m[1] === '' && m[2] === '')) return null
  if (m[1] === '') return { suffix: Number(m[2]) }
  const start = Number(m[1])
  if (m[2] === '') return { offset: start }
  const end = Number(m[2])
  return end < start ? null : { offset: start, length: end - start + 1 }
}

/**
 * The first and last byte (inclusive) of the part `range` names in an object of `size` bytes. R2 sends every key, some undefined
 * (`{ offset: 0, length: 1024, suffix: undefined }`), so test the values, not the keys.
 */
export function rangeBounds(range: R2Range, size: number): { start: number; end: number } {
  if (typeof range.suffix === 'number') {
    const start = Math.max(0, size - range.suffix)
    return { start, end: size - 1 }
  }
  const start = range.offset ?? 0
  const length = range.length ?? size - start
  return { start, end: Math.min(size, start + length) - 1 }
}

/** The `Content-Range` header of a 206 answer. */
export function contentRange(range: R2Range, size: number): string {
  const { start, end } = rangeBounds(range, size)
  return `bytes ${start}-${end}/${size}`
}
