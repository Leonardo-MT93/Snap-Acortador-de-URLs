import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import RegisterForm from './RegisterForm'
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
const mockRegister = vi.fn()

function renderRegisterForm() {
  mockUseAuth.mockReturnValue({
    user: null,
    isAuthenticated: false,
    isLoading: false,
    login: vi.fn(),
    register: mockRegister,
    logout: vi.fn(),
  })

  return render(
    <MemoryRouter>
      <RegisterForm />
    </MemoryRouter>,
  )
}

async function fillForm(
  user: ReturnType<typeof userEvent.setup>,
  values: { name?: string; email?: string; password?: string; confirmPassword?: string },
) {
  if (values.name !== undefined)
    await user.type(screen.getByLabelText(/^nombre/i), values.name)
  if (values.email !== undefined)
    await user.type(screen.getByLabelText(/^email/i), values.email)
  if (values.password !== undefined)
    await user.type(screen.getByLabelText(/^contraseña/i), values.password)
  if (values.confirmPassword !== undefined)
    await user.type(screen.getByLabelText(/confirmar contraseña/i), values.confirmPassword)
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('RegisterForm — rendering', () => {
  it('renders all four fields and submit button', () => {
    renderRegisterForm()

    expect(screen.getByLabelText(/^nombre/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/^email/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/^contraseña/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/confirmar contraseña/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /crear cuenta/i })).toBeInTheDocument()
  })

  it('renders a link to /login', () => {
    renderRegisterForm()

    expect(screen.getByRole('link', { name: /iniciá sesión/i })).toHaveAttribute('href', '/login')
  })
})

describe('RegisterForm — client-side validation', () => {
  it('shows error when name is empty', async () => {
    renderRegisterForm()
    const user = userEvent.setup()

    await fillForm(user, { email: 'a@b.com', password: 'password123', confirmPassword: 'password123' })
    await user.click(screen.getByRole('button', { name: /crear cuenta/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/nombre/i)
    expect(mockRegister).not.toHaveBeenCalled()
  })

  it('shows error for invalid email format', async () => {
    renderRegisterForm()
    const user = userEvent.setup()

    await fillForm(user, { name: 'Alice', email: 'not-an-email', password: 'password123', confirmPassword: 'password123' })
    await user.click(screen.getByRole('button', { name: /crear cuenta/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/email válido/i)
    expect(mockRegister).not.toHaveBeenCalled()
  })

  it('shows error when password is shorter than 8 characters', async () => {
    renderRegisterForm()
    const user = userEvent.setup()

    await fillForm(user, { name: 'Alice', email: 'a@b.com', password: '1234567', confirmPassword: '1234567' })
    await user.click(screen.getByRole('button', { name: /crear cuenta/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/8 caracteres/i)
    expect(mockRegister).not.toHaveBeenCalled()
  })

  it('shows error when passwords do not match', async () => {
    renderRegisterForm()
    const user = userEvent.setup()

    await fillForm(user, { name: 'Alice', email: 'a@b.com', password: 'password123', confirmPassword: 'different' })
    await user.click(screen.getByRole('button', { name: /crear cuenta/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/no coinciden/i)
    expect(mockRegister).not.toHaveBeenCalled()
  })
})

describe('RegisterForm — submission', () => {
  it('calls register with trimmed values on valid submit', async () => {
    mockRegister.mockResolvedValue(undefined)
    renderRegisterForm()
    const user = userEvent.setup()

    await fillForm(user, {
      name: '  Alice  ',
      email: '  alice@example.com  ',
      password: 'password123',
      confirmPassword: 'password123',
    })
    await user.click(screen.getByRole('button', { name: /crear cuenta/i }))

    await waitFor(() =>
      expect(mockRegister).toHaveBeenCalledWith('alice@example.com', 'password123', 'Alice'),
    )
  })

  it('redirects to /dashboard on successful registration', async () => {
    mockRegister.mockResolvedValue(undefined)
    renderRegisterForm()
    const user = userEvent.setup()

    await fillForm(user, {
      name: 'Alice',
      email: 'alice@example.com',
      password: 'password123',
      confirmPassword: 'password123',
    })
    await user.click(screen.getByRole('button', { name: /crear cuenta/i }))

    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/dashboard'))
  })

  it('disables button and shows loading text while submitting', async () => {
    let resolve!: () => void
    mockRegister.mockReturnValue(new Promise<void>((r) => { resolve = r }))
    renderRegisterForm()
    const user = userEvent.setup()

    await fillForm(user, {
      name: 'Alice',
      email: 'alice@example.com',
      password: 'password123',
      confirmPassword: 'password123',
    })
    await user.click(screen.getByRole('button', { name: /crear cuenta/i }))

    expect(screen.getByRole('button', { name: /creando cuenta/i })).toBeDisabled()

    resolve()
  })

  it('shows "Este email ya está registrado" on 409 error', async () => {
    mockRegister.mockRejectedValue(
      Object.assign(new Error('Email already registered'), { status: 409 }),
    )
    renderRegisterForm()
    const user = userEvent.setup()

    await fillForm(user, {
      name: 'Alice',
      email: 'dup@example.com',
      password: 'password123',
      confirmPassword: 'password123',
    })
    await user.click(screen.getByRole('button', { name: /crear cuenta/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/ya está registrado/i)
  })

  it('shows server error message on 400 error', async () => {
    mockRegister.mockRejectedValue(
      Object.assign(new Error('"name" is required'), { status: 400 }),
    )
    renderRegisterForm()
    const user = userEvent.setup()

    await fillForm(user, {
      name: 'Alice',
      email: 'alice@example.com',
      password: 'password123',
      confirmPassword: 'password123',
    })
    await user.click(screen.getByRole('button', { name: /crear cuenta/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/"name" is required/i)
  })
})
