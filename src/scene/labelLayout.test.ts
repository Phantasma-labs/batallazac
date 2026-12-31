import { expect, it } from 'vitest'
import { labelLayout, screenLabels } from './unitLabel'

it('keeps labels off neighbouring formations when two columns meet', () => {
  const labels = labelLayout(1280, 720)
  labels.formation('villa', 418, 476)
  expect(labels.blocked(390, 470, 80, 'natera')).toBe(true)
  labels.formation('villa', 420, 560)
  expect(labels.blocked(390, 470, 80, 'natera')).toBe(false)
})

it('reserves the timeline, controls, portraits and frame edges', () => {
  const labels = labelLayout(1280, 720)
  for (const [x, y] of [[640, 40], [95, 698], [640, 660], [1260, 420]]) {
    expect(labels.blocked(x, y, 70)).toBe(true)
  }
  expect(labels.blocked(400, 500, 70)).toBe(false)
})

it('reserves a moving label only for the current frame', () => {
  screenLabels(1, 1280, 720).reserve(460, 300, 50)
  expect(screenLabels(1, 1280, 720).blocked(490, 310, 60)).toBe(true)
  expect(screenLabels(2, 1280, 720).blocked(490, 310, 60)).toBe(false)
})
