import { describe, it, expect, vi, beforeEach } from 'vitest'
import jwt from 'jsonwebtoken'

vi.mock('../src/modules/auth/auth.repository.js', () => ({
  insertUser: vi.fn(),
  findByEmail: vi.fn(),
  findById: vi.fn(),
}))

vi.mock('../src/modules/auth/tokens.repository.js', () => ({
  createRefreshToken: vi.fn().mockReturnValue('mock-refresh-token'),
  findRefreshToken: vi.fn(),
  deleteRefreshToken: vi.fn(),
}))

vi.mock('bcrypt', () => ({
  default: { hash: vi.fn(), compare: vi.fn() },
}))

import { register, login } from '../src/modules/auth/auth.service.js'
import * as repo from '../src/modules/auth/auth.repository.js'
import bcrypt from 'bcrypt'

const JWT_SECRET = process.env.JWT_SECRET ?? 'dev-secret-change-in-production'

const mockUser = {
  id: 1,
  email: 'alice@example.com',
  passwordHash: '$2b$mock$hash',
  name: 'Alice',
  createdAt: '2024-01-01T00:00:00',
}

describe('register', () => {
  beforeEach(() => vi.clearAllMocks())

  it('hashes the password, saves the user, and returns a valid JWT', async () => {
    vi.mocked(repo.findByEmail).mockReturnValue(undefined)
    vi.mocked(bcrypt.hash).mockResolvedValue('$2b$mock$hash' as never)
    vi.mocked(repo.insertUser).mockReturnValue(mockUser)

    const result = await register('alice@example.com', 'secret123', 'Alice')

    expect(repo.insertUser).toHaveBeenCalledWith('alice@example.com', '$2b$mock$hash', 'Alice')
    expect(result.userId).toBe(1)
    expect(result.email).toBe('alice@example.com')

    const payload = jwt.verify(result.token, JWT_SECRET) as { userId: number; email: string }
    expect(payload.userId).toBe(1)
    expect(payload.email).toBe('alice@example.com')
  })

  it('normalizes email to lowercase before saving', async () => {
    vi.mocked(repo.findByEmail).mockReturnValue(undefined)
    vi.mocked(bcrypt.hash).mockResolvedValue('$2b$mock$hash' as never)
    vi.mocked(repo.insertUser).mockReturnValue(mockUser)

    await register('Alice@Example.COM', 'secret123', 'Alice')

    expect(repo.findByEmail).toHaveBeenCalledWith('alice@example.com')
    expect(repo.insertUser).toHaveBeenCalledWith('alice@example.com', expect.any(String), 'Alice')
  })

  it('throws 409 when the email is already registered', async () => {
    vi.mocked(repo.findByEmail).mockReturnValue(mockUser)

    await expect(register('alice@example.com', 'secret123', 'Alice'))
      .rejects.toMatchObject({ status: 409 })

    expect(repo.insertUser).not.toHaveBeenCalled()
  })
})

describe('login', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns a valid JWT on successful login', async () => {
    vi.mocked(repo.findByEmail).mockReturnValue(mockUser)
    vi.mocked(bcrypt.compare).mockResolvedValue(true as never)

    const result = await login('alice@example.com', 'secret123')

    expect(result.userId).toBe(1)
    expect(result.email).toBe('alice@example.com')

    const payload = jwt.verify(result.token, JWT_SECRET) as { userId: number; email: string }
    expect(payload.userId).toBe(1)
  })

  it('throws 401 when the password is wrong', async () => {
    vi.mocked(repo.findByEmail).mockReturnValue(mockUser)
    vi.mocked(bcrypt.compare).mockResolvedValue(false as never)

    await expect(login('alice@example.com', 'wrong-password'))
      .rejects.toMatchObject({ status: 401 })
  })

  it('throws 401 when the email does not exist', async () => {
    vi.mocked(repo.findByEmail).mockReturnValue(undefined)

    await expect(login('nobody@example.com', 'secret123'))
      .rejects.toMatchObject({ status: 401 })

    expect(bcrypt.compare).not.toHaveBeenCalled()
  })

  it('accepts email with uppercase letters (normalizes before lookup)', async () => {
    vi.mocked(repo.findByEmail).mockReturnValue(mockUser)
    vi.mocked(bcrypt.compare).mockResolvedValue(true as never)

    const result = await login('ALICE@EXAMPLE.COM', 'secret123')

    expect(repo.findByEmail).toHaveBeenCalledWith('alice@example.com')
    expect(result.email).toBe('alice@example.com')
  })
})
