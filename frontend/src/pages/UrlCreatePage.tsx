import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import UrlCreateForm from '../components/urls/UrlCreateForm'

export default function UrlCreatePage() {
  const { logout } = useAuth()
  const navigate = useNavigate()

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

      <main className="max-w-4xl mx-auto px-4 py-12 flex justify-center">
        <UrlCreateForm />
      </main>
    </div>
  )
}
