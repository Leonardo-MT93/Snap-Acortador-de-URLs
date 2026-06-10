import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import DashboardPage from './DashboardPage'
import * as client from '../api/client'

// Recharts renders SVG that jsdom handles poorly — use lightweight stubs.
vi.mock('recharts', () => ({
  BarChart: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="bar-chart">{children}</div>
  ),
  Bar: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))

vi.mock('../api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof client>()
  return { ...actual, getDashboardData: vi.fn() }
})

const mockLogout = vi.fn()
const mockNavigate = vi.fn()

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(() => ({
    user: { userId: 1, name: 'Alice', email: 'alice@example.com', createdAt: '2026-01-01' },
    logout: mockLogout,
  })),
}))

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return { ...actual, useNavigate: () => mockNavigate }
})

const DASHBOARD_DATA = {
  totals: { urls: 10, clicks: 142, urlsThisMonth: 3, clicksThisMonth: 38 },
  clicksPerDay: [
    { date: '2026-05-10', clicks: 5 },
    { date: '2026-05-11', clicks: 12 },
    { date: '2026-05-12', clicks: 0 },
  ],
  period: { days: 30, from: '2026-05-10', to: '2026-06-09' },
}

function renderPage() {
  return render(
    <MemoryRouter>
      <DashboardPage />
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
// Loading state
// ---------------------------------------------------------------------------

describe('DashboardPage — loading state', () => {
  it('shows loading spinner while fetching data', () => {
    vi.mocked(client.getDashboardData).mockReturnValue(new Promise(() => {}))
    renderPage()
    expect(screen.getByRole('status', { name: /cargando/i })).toBeInTheDocument()
  })

  it('calls getDashboardData with 30 days by default', () => {
    vi.mocked(client.getDashboardData).mockReturnValue(new Promise(() => {}))
    renderPage()
    expect(client.getDashboardData).toHaveBeenCalledWith(30)
  })
})

// ---------------------------------------------------------------------------
// Error state
// ---------------------------------------------------------------------------

describe('DashboardPage — error state', () => {
  it('shows error alert when fetch fails', async () => {
    vi.mocked(client.getDashboardData).mockRejectedValue(new Error('Server error'))
    renderPage()
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/server error/i)
  })

  it('shows fallback error message when error has no message', async () => {
    vi.mocked(client.getDashboardData).mockRejectedValue(new Error(''))
    renderPage()
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/error al cargar/i)
  })
})

// ---------------------------------------------------------------------------
// Loaded state — stats cards
// ---------------------------------------------------------------------------

describe('DashboardPage — stats cards', () => {
  it('renders four stat cards with correct values', async () => {
    vi.mocked(client.getDashboardData).mockResolvedValue(DASHBOARD_DATA)
    renderPage()

    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument())

    expect(screen.getByText('10')).toBeInTheDocument()
    expect(screen.getByText('142')).toBeInTheDocument()
    expect(screen.getByText('3')).toBeInTheDocument()
    expect(screen.getByText('38')).toBeInTheDocument()
  })

  it('renders all four stat card labels', async () => {
    vi.mocked(client.getDashboardData).mockResolvedValue(DASHBOARD_DATA)
    renderPage()

    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument())

    expect(screen.getByText(/total urls/i)).toBeInTheDocument()
    expect(screen.getByText(/total clicks/i)).toBeInTheDocument()
    expect(screen.getByText(/urls este mes/i)).toBeInTheDocument()
    expect(screen.getByText(/clicks este mes/i)).toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------
// Loaded state — chart
// ---------------------------------------------------------------------------

describe('DashboardPage — chart', () => {
  it('renders the bar chart when data is loaded', async () => {
    vi.mocked(client.getDashboardData).mockResolvedValue(DASHBOARD_DATA)
    renderPage()

    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument())
    expect(screen.getByTestId('bar-chart')).toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------
// Period selector
// ---------------------------------------------------------------------------

describe('DashboardPage — period selector', () => {
  it('renders 7, 30 and 90-day buttons', async () => {
    vi.mocked(client.getDashboardData).mockResolvedValue(DASHBOARD_DATA)
    renderPage()

    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument())

    expect(screen.getByRole('button', { name: /7 días/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /30 días/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /90 días/i })).toBeInTheDocument()
  })

  it('30-days button is active (aria-pressed=true) by default', async () => {
    vi.mocked(client.getDashboardData).mockResolvedValue(DASHBOARD_DATA)
    renderPage()

    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument())

    expect(screen.getByRole('button', { name: /30 días/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: /7 días/i })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('clicking 7-días refetches with days=7', async () => {
    vi.mocked(client.getDashboardData).mockResolvedValue(DASHBOARD_DATA)
    renderPage()
    const user = userEvent.setup()

    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument())

    await user.click(screen.getByRole('button', { name: /7 días/i }))

    expect(client.getDashboardData).toHaveBeenCalledWith(7)
  })

  it('clicking 90-días refetches with days=90', async () => {
    vi.mocked(client.getDashboardData).mockResolvedValue(DASHBOARD_DATA)
    renderPage()
    const user = userEvent.setup()

    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument())

    await user.click(screen.getByRole('button', { name: /90 días/i }))

    expect(client.getDashboardData).toHaveBeenCalledWith(90)
  })
})

// ---------------------------------------------------------------------------
// Header
// ---------------------------------------------------------------------------

describe('DashboardPage — header', () => {
  it('renders navigation links to /urls/new and /urls/mine', () => {
    vi.mocked(client.getDashboardData).mockReturnValue(new Promise(() => {}))
    renderPage()

    expect(screen.getByRole('link', { name: /acortar url/i })).toHaveAttribute('href', '/urls/new')
    expect(screen.getByRole('link', { name: /mis urls/i })).toHaveAttribute('href', '/urls/mine')
  })

  it('shows the logged-in user name', async () => {
    vi.mocked(client.getDashboardData).mockResolvedValue(DASHBOARD_DATA)
    renderPage()

    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument())
    expect(screen.getByText(/bienvenido, alice/i)).toBeInTheDocument()
  })

  it('calls logout and navigates to /login on cerrar sesión click', async () => {
    vi.mocked(client.getDashboardData).mockReturnValue(new Promise(() => {}))
    mockLogout.mockResolvedValue(undefined)
    renderPage()
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: /cerrar sesión/i }))

    expect(mockLogout).toHaveBeenCalledOnce()
    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/login'))
  })
})
