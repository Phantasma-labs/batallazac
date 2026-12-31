import { expect, it } from 'vitest'
import { gunKick, SHELL, shellAt } from './impactEffect'

it('kicks the matching gun at each launch and settles during flight', () => {
  for (let k = 0; k < SHELL.shells; k++) {
    const time = 4 - shellAt(SHELL, k, 4, 13).phase + 0.001
    expect(gunKick(k % 3, 3, time, 13)).toBeGreaterThan(0.98)
    expect(gunKick(k, 4, time + 0.5, 13)).toBeLessThan(0.1)
  }
})
