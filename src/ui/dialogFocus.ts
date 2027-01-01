/** Cycle through the current controls, including buttons that appear only while playback is paused. */
export function cycleDialogFocus(event: KeyboardEvent, panel: HTMLElement | null) {
  if (!panel) return
  const items = Array.from(panel.querySelectorAll<HTMLElement>('button:enabled, [tabindex="0"]'))
  if (!items.length) return
  const current = items.findIndex((item) => item === document.activeElement)
  const next = event.shiftKey ? (current <= 0 ? items.length - 1 : current - 1) : (current + 1) % items.length
  event.preventDefault()
  items[next].focus()
}
