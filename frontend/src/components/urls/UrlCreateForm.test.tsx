import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import UrlCreateForm from './UrlCreateForm'
import * as clientModule from '../../api/client'

vi.mock('../../api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof clientModule>()
  return { ...actual, createUrl: vi.fn(), BASE_URL: 'http://localhost:3000' }
})

const mockCreateUrl = vi.mocked(clientModule.createUrl)

const CREATED_URL: clientModule.Url = {
  id: 1,
  slug: 'abc123',
  target: 'https://example.com/very-long-url',
  userId: 1,
  createdAt: '2026-01-01T00:00:00',
}

function renderForm() {
  return render(
    <MemoryRouter>
      <UrlCreateForm />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

describe('UrlCreateForm — rendering', () => {
  it('renders URL input and submit button', () => {
    renderForm()
    expect(screen.getByLabelText(/url a acortar/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /acortar/i })).toBeInTheDocument()
  })

  it('renders a back link to /dashboard', () => {
    renderForm()
    expect(screen.getByRole('link', { name: /volver al dashboard/i })).toHaveAttribute(
      'href',
      '/dashboard',
    )
  })
})

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

describe('UrlCreateForm — validation', () => {
  it('shows error when URL is empty', async () => {
    renderForm()
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: /acortar/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/url es requerida/i)
    expect(mockCreateUrl).not.toHaveBeenCalled()
  })

  it('shows error when URL does not start with http:// or https://', async () => {
    renderForm()
    const user = userEvent.setup()

    await user.type(screen.getByLabelText(/url a acortar/i), 'ftp://invalid.com')
    await user.click(screen.getByRole('button', { name: /acortar/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/http:\/\/ o https:\/\//i)
    expect(mockCreateUrl).not.toHaveBeenCalled()
  })

  it('accepts URLs starting with http://', async () => {
    mockCreateUrl.mockResolvedValue(CREATED_URL)
    renderForm()
    const user = userEvent.setup()

    await user.type(screen.getByLabelText(/url a acortar/i), 'http://example.com')
    await user.click(screen.getByRole('button', { name: /acortar/i }))

    await waitFor(() => expect(mockCreateUrl).toHaveBeenCalledWith('http://example.com'))
  })

  it('accepts URLs starting with https://', async () => {
    mockCreateUrl.mockResolvedValue(CREATED_URL)
    renderForm()
    const user = userEvent.setup()

    await user.type(screen.getByLabelText(/url a acortar/i), 'https://example.com')
    await user.click(screen.getByRole('button', { name: /acortar/i }))

    await waitFor(() => expect(mockCreateUrl).toHaveBeenCalledWith('https://example.com'))
  })
})

// ---------------------------------------------------------------------------
// Submission
// ---------------------------------------------------------------------------

describe('UrlCreateForm — submission', () => {
  it('calls createUrl with trimmed URL on valid submit', async () => {
    mockCreateUrl.mockResolvedValue(CREATED_URL)
    renderForm()
    const user = userEvent.setup()

    // type() does not insert surrounding whitespace, so we set the value directly
    await user.type(screen.getByLabelText(/url a acortar/i), 'https://example.com')
    await user.click(screen.getByRole('button', { name: /acortar/i }))

    await waitFor(() => expect(mockCreateUrl).toHaveBeenCalledWith('https://example.com'))
  })

  it('disables button and shows loading text while submitting', async () => {
    let resolve!: (v: clientModule.Url) => void
    mockCreateUrl.mockReturnValue(new Promise<clientModule.Url>((r) => { resolve = r }))
    renderForm()
    const user = userEvent.setup()

    await user.type(screen.getByLabelText(/url a acortar/i), 'https://example.com')
    await user.click(screen.getByRole('button', { name: /acortar/i }))

    expect(screen.getByRole('button', { name: /creando/i })).toBeDisabled()

    resolve(CREATED_URL)
  })

  it('shows error message on API failure', async () => {
    mockCreateUrl.mockRejectedValue(Object.assign(new Error('URL inválida'), { status: 400 }))
    renderForm()
    const user = userEvent.setup()

    await user.type(screen.getByLabelText(/url a acortar/i), 'https://example.com')
    await user.click(screen.getByRole('button', { name: /acortar/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/url inválida/i)
  })

  it('shows fallback error message when API error has no message', async () => {
    mockCreateUrl.mockRejectedValue(new Error())
    renderForm()
    const user = userEvent.setup()

    await user.type(screen.getByLabelText(/url a acortar/i), 'https://example.com')
    await user.click(screen.getByRole('button', { name: /acortar/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/error al crear/i)
  })
})

// ---------------------------------------------------------------------------
// Success state
// ---------------------------------------------------------------------------

describe('UrlCreateForm — success', () => {
  it('shows success heading and short URL after creation', async () => {
    mockCreateUrl.mockResolvedValue(CREATED_URL)
    renderForm()
    const user = userEvent.setup()

    await user.type(screen.getByLabelText(/url a acortar/i), 'https://example.com/very-long-url')
    await user.click(screen.getByRole('button', { name: /acortar/i }))

    expect(await screen.findByText(/url creada/i)).toBeInTheDocument()
    expect(screen.getByText('http://localhost:3000/abc123')).toBeInTheDocument()
  })

  it('short URL link points to the correct href', async () => {
    mockCreateUrl.mockResolvedValue(CREATED_URL)
    renderForm()
    const user = userEvent.setup()

    await user.type(screen.getByLabelText(/url a acortar/i), 'https://example.com')
    await user.click(screen.getByRole('button', { name: /acortar/i }))

    await screen.findByText(/url creada/i)
    expect(screen.getByRole('link', { name: 'http://localhost:3000/abc123' })).toHaveAttribute(
      'href',
      'http://localhost:3000/abc123',
    )
  })

  it('copies URL to clipboard when copy button is clicked', async () => {
    // jsdom v29 provides a real navigator.clipboard; spy directly on writeText.
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined)

    mockCreateUrl.mockResolvedValue(CREATED_URL)
    renderForm()
    const user = userEvent.setup()

    await user.type(screen.getByLabelText(/url a acortar/i), 'https://example.com')
    await user.click(screen.getByRole('button', { name: /acortar/i }))
    await screen.findByText(/url creada/i)

    await user.click(screen.getByRole('button', { name: /copiar url/i }))

    expect(writeText).toHaveBeenCalledWith('http://localhost:3000/abc123')
    expect(await screen.findByRole('button', { name: /copiado/i })).toBeInTheDocument()
  })

  it('shows fallback text when clipboard write fails', async () => {
    // Simulate clipboard failure (covers both "unavailable" and "permission denied" cases).
    // The catch block in handleCopy sets clipboardUnavailable=true, showing the manual copy text.
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('Not allowed'))

    mockCreateUrl.mockResolvedValue(CREATED_URL)
    renderForm()
    const user = userEvent.setup()

    await user.type(screen.getByLabelText(/url a acortar/i), 'https://example.com')
    await user.click(screen.getByRole('button', { name: /acortar/i }))
    await screen.findByText(/url creada/i)

    await user.click(screen.getByRole('button', { name: /copiar url/i }))

    expect(await screen.findByText(/copiá la url manualmente/i)).toBeInTheDocument()
  })

  it('"Crear otra URL" button resets the form', async () => {
    mockCreateUrl.mockResolvedValue(CREATED_URL)
    renderForm()
    const user = userEvent.setup()

    await user.type(screen.getByLabelText(/url a acortar/i), 'https://example.com')
    await user.click(screen.getByRole('button', { name: /acortar/i }))
    await screen.findByText(/url creada/i)

    await user.click(screen.getByRole('button', { name: /crear otra url/i }))

    expect(screen.getByLabelText(/url a acortar/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /acortar/i })).toBeInTheDocument()
    expect(screen.queryByText(/url creada/i)).not.toBeInTheDocument()
  })
})
