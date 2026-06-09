import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { loadConfig } from '../src/config.js'

describe('loadConfig', () => {
  let saved: Record<string, string | undefined>

  beforeEach(() => {
    saved = {
      PORT: process.env.PORT,
      NODE_ENV: process.env.NODE_ENV,
      DB_NAME: process.env.DB_NAME,
      JWT_SECRET: process.env.JWT_SECRET,
    }
  })

  afterEach(() => {
    for (const [key, val] of Object.entries(saved)) {
      if (val === undefined) delete process.env[key]
      else process.env[key] = val
    }
  })

  it('returns default values when no env vars are set', () => {
    delete process.env.PORT
    delete process.env.NODE_ENV
    delete process.env.DB_NAME

    const config = loadConfig()
    expect(config.port).toBe(3000)
    expect(config.nodeEnv).toBe('development')
    expect(config.dbName).toBe('snap.db')
  })

  it('reads PORT and DB_NAME from env vars', () => {
    process.env.PORT = '8080'
    process.env.DB_NAME = 'custom.db'
    delete process.env.NODE_ENV

    const config = loadConfig()
    expect(config.port).toBe(8080)
    expect(config.dbName).toBe('custom.db')
  })

  it('treats any non-production NODE_ENV as development', () => {
    process.env.NODE_ENV = 'test'
    delete process.env.PORT

    const config = loadConfig()
    expect(config.nodeEnv).toBe('development')
  })

  it('throws when PORT is missing in production', () => {
    process.env.NODE_ENV = 'production'
    delete process.env.PORT

    expect(() => loadConfig()).toThrow(/PORT/)
  })

  it('does not throw when PORT and JWT_SECRET are set in production', () => {
    process.env.NODE_ENV = 'production'
    process.env.PORT = '8080'
    process.env.JWT_SECRET = 'a-very-strong-secret'

    expect(() => loadConfig()).not.toThrow()
    expect(loadConfig().nodeEnv).toBe('production')
  })

  it('throws when JWT_SECRET is missing in production', () => {
    process.env.NODE_ENV = 'production'
    process.env.PORT = '8080'
    delete process.env.JWT_SECRET

    expect(() => loadConfig()).toThrow(/JWT_SECRET/)
  })
})
