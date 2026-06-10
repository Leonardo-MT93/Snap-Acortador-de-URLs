import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, within, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import UrlList from './UrlList'
import type { Url } from '../../api/client'

vi.mock('../../api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api/client')>()
  return { ...actual, BASE_URL: 'http://localhost:3000' }
})

const URLS: Url[] = [
  {
    id: 1,
    slug: 'abc123',
    target: 'https://example.com/some-path',
    userId: 1,
    createdAt: '2026-06-01T10:00:00',
  },
  {
    id: 2,
    slug: 'xyz789',
    target: 'https://other.com/another-path',
    userId: 1,
    createdAt: '2026-06-02T12:00:00',
  },
]

function renderList(urls: Url[] = URLS, onDelete = vi.fn<[string], Promise<void>>()) {
  return render(
    <MemoryRouter>
      <UrlList urls={urls} onDelete={onDelete} />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(() => {
  vi.restoreAllMocks()
})

// ---------------------------------------------------------------------------
// Empty state
// ---------------------------------------------------------------------------

describe('UrlList — empty state', () => {
  it('shows empty message when no URLs', () => {
    renderList([])
    expect(screen.getByText(/todavía no creaste ninguna url/i)).toBeInTheDocument()
  })

  it('shows link to /urls/new in empty state', () => {
    renderList([])
    expect(screen.getByRole('link', { name: /crear tu primera url/i })).toHaveAttribute(
      'href',
      '/urls/new',
    )
  })
})

// ---------------------------------------------------------------------------
// Rendering with URLs
// ---------------------------------------------------------------------------

describe('UrlList — rendering with URLs', () => {
  it('renders a row for each URL', () => {
    renderList()
    expect(screen.getByText('http://localhost:3000/abc123')).toBeInTheDocument()
    expect(screen.getByText('http://localhost:3000/xyz789')).toBeInTheDocument()
  })

  it('renders short URL as an external link with correct href', () => {
    renderList()
    const link = screen.getByRole('link', { name: 'http://localhost:3000/abc123' })
    expect(link).toHaveAttribute('href', 'http://localhost:3000/abc123')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('truncates long target URLs to 40 characters', () => {
    const longUrl: Url = {
      id: 3,
      slug: 'long1',
      target: 'https://example.com/this-is-a-very-long-path-that-exceeds-forty-characters',
      userId: 1,
      createdAt: '2026-06-01T10:00:00',
    }
    renderList([longUrl])
    const truncated = 'https://example.com/this-is-a-very-long-'
    expect(screen.getByText(`${truncated}…`)).toBeInTheDocument()
  })

  it('shows Copiar and Eliminar buttons for each row', () => {
    renderList()
    const copyButtons = screen.getAllByRole('button', { name: /copiar/i })
    const deleteButtons = screen.getAllByRole('button', { name: /eliminar/i })
    expect(copyButtons).toHaveLength(2)
    expect(deleteButtons).toHaveLength(2)
  })
})

// ---------------------------------------------------------------------------
// Copy button
// ---------------------------------------------------------------------------

describe('UrlList — copy button', () => {
  it('shows "¡Copiado!" after copying the short URL', async () => {
    vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined)
    renderList()
    const user = userEvent.setup()

    const copyButtons = screen.getAllByRole('button', { name: /copiar/i })
    await user.click(copyButtons[0])

    // findByText waits for the async handleCopy to update state
    expect(await screen.findByText('¡Copiado!')).toBeInTheDocument()
  })

  it('does not throw when clipboard writeText rejects', async () => {
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('Not allowed'))
    renderList()
    const user = userEvent.setup()

    const copyButtons = screen.getAllByRole('button', { name: /copiar/i })
    await expect(user.click(copyButtons[0])).resolves.not.toThrow()
  })
})

// ---------------------------------------------------------------------------
// Delete modal
// ---------------------------------------------------------------------------

describe('UrlList — delete modal', () => {
  it('opens the delete modal when Eliminar is clicked', async () => {
    renderList()
    const user = userEvent.setup()

    const deleteButtons = screen.getAllByRole('button', { name: /eliminar/i })
    await user.click(deleteButtons[0])

    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText(/seguro que querés eliminar/i)).toBeInTheDocument()
    expect(within(dialog).getByText(/abc123/)).toBeInTheDocument()
  })

  it('closes the modal when Cancelar is clicked', async () => {
    renderList()
    const user = userEvent.setup()

    const deleteButtons = screen.getAllByRole('button', { name: /eliminar/i })
    await user.click(deleteButtons[0])
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /cancelar/i }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('calls onDelete with the correct slug when confirmed', async () => {
    const onDelete = vi.fn<[string], Promise<void>>().mockResolvedValue(undefined)
    renderList(URLS, onDelete)
    const user = userEvent.setup()

    const deleteButtons = screen.getAllByRole('button', { name: /eliminar/i })
    await user.click(deleteButtons[0])

    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: /^eliminar$/i }))

    await waitFor(() => expect(onDelete).toHaveBeenCalledWith('abc123'))
  })

  it('closes the modal after successful deletion', async () => {
    const onDelete = vi.fn<[string], Promise<void>>().mockResolvedValue(undefined)
    renderList(URLS, onDelete)
    const user = userEvent.setup()

    const deleteButtons = screen.getAllByRole('button', { name: /eliminar/i })
    await user.click(deleteButtons[0])

    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^eliminar$/i }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('shows loading state in modal while deleting', async () => {
    let resolveDelete!: () => void
    const onDelete = vi.fn<[string], Promise<void>>(
      () => new Promise<void>((r) => { resolveDelete = r }),
    )
    renderList(URLS, onDelete)
    const user = userEvent.setup()

    const deleteButtons = screen.getAllByRole('button', { name: /eliminar/i })
    await user.click(deleteButtons[0])

    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: /^eliminar$/i }))

    expect(await screen.findByRole('button', { name: /eliminando/i })).toBeDisabled()

    // Resolve and wait for the component to settle to avoid act() warnings
    await act(async () => { resolveDelete() })
  })
})
