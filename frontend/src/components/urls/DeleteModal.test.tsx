import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import DeleteModal from './DeleteModal'

const defaultProps = {
  slug: 'abc123',
  onConfirm: vi.fn(),
  onCancel: vi.fn(),
  isDeleting: false,
}

function renderModal(props = {}) {
  return render(<DeleteModal {...defaultProps} {...props} />)
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('DeleteModal — rendering', () => {
  it('shows the title and confirmation message', () => {
    renderModal()
    expect(screen.getByText(/eliminar url/i)).toBeInTheDocument()
    expect(screen.getByText(/seguro que querés eliminar/i)).toBeInTheDocument()
  })

  it('shows the slug in the modal', () => {
    renderModal()
    expect(screen.getByText(/abc123/)).toBeInTheDocument()
  })

  it('renders Cancelar and Eliminar buttons', () => {
    renderModal()
    expect(screen.getByRole('button', { name: /cancelar/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /eliminar/i })).toBeInTheDocument()
  })
})

describe('DeleteModal — callbacks', () => {
  it('calls onConfirm when Eliminar is clicked', async () => {
    const onConfirm = vi.fn()
    renderModal({ onConfirm })
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: /^eliminar$/i }))

    expect(onConfirm).toHaveBeenCalledOnce()
  })

  it('calls onCancel when Cancelar is clicked', async () => {
    const onCancel = vi.fn()
    renderModal({ onCancel })
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: /cancelar/i }))

    expect(onCancel).toHaveBeenCalledOnce()
  })
})

describe('DeleteModal — isDeleting state', () => {
  it('disables both buttons when isDeleting is true', () => {
    renderModal({ isDeleting: true })

    expect(screen.getByRole('button', { name: /cancelar/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /eliminando/i })).toBeDisabled()
  })

  it('shows "Eliminando..." text on confirm button when isDeleting is true', () => {
    renderModal({ isDeleting: true })

    expect(screen.getByRole('button', { name: /eliminando/i })).toBeInTheDocument()
  })

  it('buttons are enabled when isDeleting is false', () => {
    renderModal({ isDeleting: false })

    expect(screen.getByRole('button', { name: /cancelar/i })).not.toBeDisabled()
    expect(screen.getByRole('button', { name: /^eliminar$/i })).not.toBeDisabled()
  })
})
