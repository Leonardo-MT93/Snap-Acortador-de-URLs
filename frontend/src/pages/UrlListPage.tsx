import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { getUserUrls, deleteUrl } from '../api/client'
import type { Url } from '../api/client'
import UrlList from '../components/urls/UrlList'

type PageStatus = 'loading' | 'error' | 'loaded'

export default function UrlListPage() {
  const { logout } = useAuth()
  const navigate = useNavigate()
  const [urls, setUrls] = useState<Url[]>([])
  const [status, setStatus] = useState<PageStatus>('loading')
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    getUserUrls()
      .then((data) => {
        setUrls(data)
        setStatus('loaded')
      })
      .catch((err: { message?: string }) => {
        setErrorMessage(err.message || 'Error al cargar las URLs')
        setStatus('error')
      })
  }, [])

  async function handleDelete(slug: string): Promise<void> {
    await deleteUrl(slug)
    setUrls((prev) => prev.filter((u) => u.slug !== slug))
  }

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
              to="/dashboard"
              className="text-sm text-gray-600 hover:text-gray-900 font-medium"
            >
              Dashboard
            </Link>
            <Link
              to="/urls/new"
              className="text-sm text-gray-600 hover:text-gray-900 font-medium"
            >
              Acortar URL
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
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold text-gray-900">Mis URLs</h2>
        </div>

        <div className="bg-white rounded-xl shadow-md p-6">
          {status === 'loading' && (
            <div className="flex justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
            </div>
          )}

          {status === 'error' && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-4 text-sm"
            >
              {errorMessage}
            </div>
          )}

          {status === 'loaded' && <UrlList urls={urls} onDelete={handleDelete} />}
        </div>
      </main>
    </div>
  )
}
