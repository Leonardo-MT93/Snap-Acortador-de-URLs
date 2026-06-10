import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { useAuth } from '../context/AuthContext'
import { getDashboardData } from '../api/client'
import type { DashboardData } from '../api/client'

type Period = 7 | 30 | 90
type Status = 'loading' | 'error' | 'loaded'

const PERIODS: Period[] = [7, 30, 90]

function formatDate(dateStr: string): string {
  const [, month, day] = dateStr.split('-')
  return `${parseInt(day)}/${parseInt(month)}`
}

export default function DashboardPage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [days, setDays] = useState<Period>(30)
  const [data, setData] = useState<DashboardData | null>(null)
  const [status, setStatus] = useState<Status>('loading')
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    setStatus('loading')
    getDashboardData(days)
      .then((d) => {
        setData(d)
        setStatus('loaded')
      })
      .catch((err: Error) => {
        setErrorMsg(err.message || 'Error al cargar el dashboard')
        setStatus('error')
      })
  }, [days])

  async function handleLogout() {
    await logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-xl font-bold text-gray-900">Snap</h1>
          <nav className="flex items-center gap-4">
            <Link
              to="/urls/new"
              className="text-sm text-gray-600 hover:text-gray-900 font-medium"
            >
              Acortar URL
            </Link>
            <Link
              to="/urls/mine"
              className="text-sm text-gray-600 hover:text-gray-900 font-medium"
            >
              Mis URLs
            </Link>
            <button
              onClick={handleLogout}
              className="text-sm text-gray-600 hover:text-gray-900 font-medium"
            >
              Cerrar sesión
            </button>
          </nav>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        <h2 className="text-2xl font-bold text-gray-900 mb-6">
          Bienvenido, {user?.name}
        </h2>

        {status === 'loading' && (
          <div
            role="status"
            aria-label="Cargando"
            className="flex justify-center py-12"
          >
            <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {status === 'error' && (
          <div
            role="alert"
            className="rounded-lg bg-red-50 border border-red-200 p-4 text-red-700"
          >
            {errorMsg}
          </div>
        )}

        {status === 'loaded' && data && (
          <>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 mb-8">
              <StatCard label="Total URLs" value={data.totals.urls} />
              <StatCard label="Total clicks" value={data.totals.clicks} />
              <StatCard label="URLs este mes" value={data.totals.urlsThisMonth} />
              <StatCard label="Clicks este mes" value={data.totals.clicksThisMonth} />
            </div>

            <div className="flex gap-2 mb-4">
              {PERIODS.map((p) => (
                <button
                  key={p}
                  onClick={() => setDays(p)}
                  aria-pressed={days === p}
                  className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
                    days === p
                      ? 'bg-blue-600 text-white'
                      : 'bg-white border border-gray-300 text-gray-600 hover:border-blue-400'
                  }`}
                >
                  {p} días
                </button>
              ))}
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
              <h3 className="text-sm font-semibold text-gray-600 mb-4">
                Clicks por día — últimos {days} días
              </h3>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart
                  data={data.clicksPerDay}
                  margin={{ top: 4, right: 4, bottom: 4, left: -16 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={formatDate}
                    tick={{ fontSize: 11, fill: '#9ca3af' }}
                    axisLine={false}
                    tickLine={false}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#9ca3af' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value: number) => [value, 'Clicks']}
                    labelFormatter={(label: string) => `Fecha: ${label}`}
                  />
                  <Bar dataKey="clicks" fill="#2563eb" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </>
        )}
      </main>
    </div>
  )
}

interface StatCardProps {
  label: string
  value: number
}

function StatCard({ label, value }: StatCardProps) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
      <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">{label}</p>
      <p className="mt-1 text-3xl font-bold text-gray-900">{value}</p>
    </div>
  )
}
