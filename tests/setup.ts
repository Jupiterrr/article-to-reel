// Bun loads .env by itself. The tests must never call an AI or anything else on the internet.
delete process.env.OPENROUTER_API_KEY

globalThis.fetch = Object.assign(
  async (input: RequestInfo | URL) => {
    throw new Error(`The tests must not use the internet: ${input instanceof Request ? input.url : input}`)
  },
  { preconnect() {} },
)
