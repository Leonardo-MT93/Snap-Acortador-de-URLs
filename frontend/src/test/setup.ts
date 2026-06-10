import '@testing-library/jest-dom'

// Ensure navigator.clipboard is available in jsdom — some environments don't expose it.
// Individual tests can then vi.spyOn(navigator.clipboard, 'writeText') as needed.
if (!navigator.clipboard) {
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: async () => {}, readText: async () => '' },
    configurable: true,
    writable: true,
  })
}
