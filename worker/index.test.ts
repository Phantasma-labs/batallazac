import { expect, it, vi } from 'vitest'
import worker from './index'

const film = { size: 10, httpEtag: '"v1"', writeHttpMetadata() {} }
const request = (range?: string, method = 'GET') =>
  new Request('https://example.org/videos/test.mp4', { method, headers: range ? { range } : {} })

function bindings() {
  return {
    FILMS: {
      get: vi.fn(async () => { throw new Error('R2 failed') }),
      head: vi.fn(async () => film),
    },
    ASSETS: { fetch: vi.fn(async () => new Response('fallback')) },
  }
}

it.each(['bytes=10-', 'bytes=-0'])('confirms an unsatisfiable range %s against the size', async (range) => {
  const response = await worker.fetch(request(range), bindings())
  expect(response.status).toBe(416)
  expect(response.headers.get('content-range')).toBe('bytes */10')
})

it.each([undefined, 'bytes=0-1'])('reports a storage failure for a valid request (%s)', async (range) => {
  const response = await worker.fetch(request(range), bindings())
  expect(response.status).toBe(503)
  expect(response.headers.has('content-range')).toBe(false)
})

it.each(['HEAD', 'GET'])('handles unavailable metadata for %s', async (method) => {
  const env = bindings()
  env.FILMS.head.mockRejectedValue(new Error('unavailable'))
  expect((await worker.fetch(request('bytes=15-', method), env)).status).toBe(503)
})

it('serves a successful range and preserves the static fallback for absent films', async () => {
  const env = bindings()
  const body = new Response('ab').body!
  const get = async () => ({ ...film, body, range: { offset: 2, length: 2 } })
  const response = await worker.fetch(request('bytes=2-3'), { ...env, FILMS: { ...env.FILMS, get } })
  expect(response.status).toBe(206)
  expect(response.headers.get('content-range')).toBe('bytes 2-3/10')
  expect(await response.text()).toBe('ab')
  const missing = await worker.fetch(request(), { ...env, FILMS: { ...env.FILMS, get: async () => null } })
  expect(await missing.text()).toBe('fallback')
})
