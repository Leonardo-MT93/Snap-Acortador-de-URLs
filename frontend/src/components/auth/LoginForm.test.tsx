import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import LoginForm from './LoginForm'
import * as AuthContextModule from '../../context/AuthContext'

const mockNavigate = vi.fn()

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return { ...actual, useNavigate: () => mockNavigate }
})

vi.mock('../../context/AuthContext', () => ({
  useAuth: vi.fn(),
}))

const mockUseAuth = vi.mocked(AuthContextModule.useAuth)
const mockLogin = vi.fn()

function renderLoginForm() {
  mockUseAuth.mockReturnValue({
    user: null,
    isAuthenticated: false,
    isLoading: false,
    login: mockLogin,
    register: vi.fn(),
    logout: vi.fn(),
  })

  return render(
    <MemoryRouter>
      <LoginForm />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('LoginForm — rendering', () => {
  it('renders email, password fields and submit button', () => {
    renderLoginForm()

    expect(screen.getByLabelText(/email/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/contraseña/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /iniciar sesión/i })).toBeInTheDocument()
  })

  it('renders a link to /register', () => {
    renderLoginForm()

    expect(screen.getByRole('link', { name: /registrate/i })).toHaveAttribute('href', '/register')
  })
})

describe('LoginForm — client-side validation', () => {
  it('shows error for invalid email format', async () => {
    renderLoginForm()
    const user = userEvent.setup()

    await user.type(screen.getByLabelText(/email/i), 'not-an-email')
    await user.type(screen.getByLabelText(/contraseña/i), 'password123')
    await user.click(screen.getByRole('button', { name: /iniciar sesión/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/email válido/i)
    expect(mockLogin).not.toHaveBeenCalled()
  })

  it('shows error when password is empty', async () => {
    renderLoginForm()
    const user = userEvent.setup()

    await user.type(screen.getByLabelText(/email/i), 'user@example.com')
    await user.click(screen.getByRole('button', { name: /iniciar sesión/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/contraseña/i)
    expect(mockLogin).not.toHaveBeenCalled()
  })
})

describe('LoginForm — submission', () => {
  it('calls login with trimmed email and password on valid submit', async () => {
    mockLogin.mockResolvedValue(undefined)
    renderLoginForm()
    const user = userEvent.setup()

    await user.type(screen.getByLabelText(/email/i), '  user@example.com  ')
    await user.type(screen.getByLabelText(/contraseña/i), 'password123')
    await user.click(screen.getByRole('button', { name: /iniciar sesión/i }))

    await waitFor(() => expect(mockLogin).toHaveBeenCalledWith('user@example.com', 'password123'))
  })

  it('redirects to /dashboard on successful login', async () => {
    mockLogin.mockResolvedValue(undefined)
    renderLoginForm()
    const user = userEvent.setup()

    await user.type(screen.getByLabelText(/email/i), 'user@example.com')
    await user.type(screen.getByLabelText(/contraseña/i), 'password123')
    await user.click(screen.getByRole('button', { name: /iniciar sesión/i }))

    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/dashboard'))
  })

  it('disables the button and shows loading text while submitting', async () => {
    let resolve!: () => void
    mockLogin.mockReturnValue(new Promise<void>((r) => { resolve = r }))
    renderLoginForm()
    const user = userEvent.setup()

    await user.type(screen.getByLabelText(/email/i), 'user@example.com')
    await user.type(screen.getByLabelText(/contraseña/i), 'password123')
    await user.click(screen.getByRole('button', { name: /iniciar sesión/i }))

    expect(screen.getByRole('button', { name: /iniciando sesión/i })).toBeDisabled()

    resolve()
  })

  it('shows "Email o contraseña incorrectos" on 401 error', async () => {
    mockLogin.mockRejectedValue(Object.assign(new Error('Invalid credentials'), { status: 401 }))
    renderLoginForm()
    const user = userEvent.setup()

    await user.type(screen.getByLabelText(/email/i), 'user@example.com')
    await user.type(screen.getByLabelText(/contraseña/i), 'wrongpass')
    await user.click(screen.getByRole('button', { name: /iniciar sesión/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/email o contraseña incorrectos/i)
  })

  it('shows server error message on non-401 error', async () => {
    mockLogin.mockRejectedValue(
      Object.assign(new Error('"email" must be a valid email address'), { status: 400 }),
    )
    renderLoginForm()
    const user = userEvent.setup()

    await user.type(screen.getByLabelText(/email/i), 'user@example.com')
    await user.type(screen.getByLabelText(/contraseña/i), 'password123')
    await user.click(screen.getByRole('button', { name: /iniciar sesión/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/email.*valid/i)
  })
})
