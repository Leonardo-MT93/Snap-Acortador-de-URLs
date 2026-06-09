import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ProtectedRoute } from './index'
import * as AuthContextModule from '../context/AuthContext'

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}))

const mockUseAuth = vi.mocked(AuthContextModule.useAuth)

function renderProtectedRoute(authState: ReturnType<typeof AuthContextModule.useAuth>) {
  mockUseAuth.mockReturnValue(authState)

  return render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <ProtectedRoute>
        <div>Protected content</div>
      </ProtectedRoute>
    </MemoryRouter>,
  )
}

describe('ProtectedRoute', () => {
  it('shows a spinner while auth is loading', () => {
    renderProtectedRoute({
      isLoading: true,
      isAuthenticated: false,
      user: null,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
    })

    expect(screen.queryByText('Protected content')).not.toBeInTheDocument()
    expect(document.querySelector('.animate-spin')).toBeInTheDocument()
  })

  it('renders children when the user is authenticated', () => {
    renderProtectedRoute({
      isLoading: false,
      isAuthenticated: true,
      user: { userId: 1, email: 'a@b.com', name: 'Alice', createdAt: '2026-01-01' },
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
    })

    expect(screen.getByText('Protected content')).toBeInTheDocument()
  })

  it('redirects to /login when the user is not authenticated', () => {
    renderProtectedRoute({
      isLoading: false,
      isAuthenticated: false,
      user: null,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
    })

    expect(screen.queryByText('Protected content')).not.toBeInTheDocument()
  })
})
