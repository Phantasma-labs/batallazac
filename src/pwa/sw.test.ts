import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})

it.each(['network', 'quota', 'success'])('keeps the old film until the new download commits (%s)', async (outcome) => {
  const url = 'https://example.org/videos/test.mp4'
  const movie = (body: string | null, etag: string) => new Response(body, { headers: { 'content-type': 'video/mp4', etag } })
  let stored: Response | undefined = movie('old', 'v1')
  const cache = {
    match: async () => stored?.clone(),
    delete: async () => { stored = undefined },
    put: async (_url: string, response: Response) => {
      if (outcome === 'quota') throw new Error('quota')
      stored = response
    },
  }
  vi.stubGlobal('caches', { open: async () => cache })
  const fetchFilm = vi.fn(async (_url: string, init: RequestInit) => {
    if (init.method === 'HEAD') return movie(null, 'v2')
    if (outcome === 'network') throw new Error('offline')
    return movie('new', 'v2')
  })
  vi.stubGlobal('fetch', fetchFilm)
  let dispatch!: (event: Partial<FetchEvent>) => void
  vi.stubGlobal('self', {
    location: new URL(url),
    addEventListener(type: string, handler: typeof dispatch) {
      if (type === 'fetch') dispatch = handler
    },
  })
  await import('./sw')
  let response!: Promise<Response>
  let refresh!: Promise<unknown>
  dispatch({
    request: new Request(url),
    respondWith(value) { response = Promise.resolve(value) },
    waitUntil(value) { refresh = value },
  })
  expect(await (await response).text()).toBe('old')
  await refresh
  expect(fetchFilm).toHaveBeenCalledTimes(2)
  expect(await stored?.text()).toBe(outcome === 'success' ? 'new' : 'old')
})
