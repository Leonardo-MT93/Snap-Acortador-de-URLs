import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BASE_URL } from '../../api/client'
import type { Url } from '../../api/client'
import DeleteModal from './DeleteModal'

interface UrlListProps {
  urls: Url[]
  onDelete(slug: string): Promise<void>
}

export default function UrlList({ urls, onDelete }: UrlListProps) {
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null)

  async function handleCopy(slug: string) {
    const shortUrl = `${BASE_URL}/${slug}`
    if (!navigator.clipboard) return
    try {
      await navigator.clipboard.writeText(shortUrl)
      setCopiedSlug(slug)
      setTimeout(() => setCopiedSlug(null), 2000)
    } catch {
      // clipboard unavailable — no inline fallback in table view
    }
  }

  async function handleConfirmDelete() {
    if (!selectedSlug) return
    setIsDeleting(true)
    try {
      await onDelete(selectedSlug)
      setSelectedSlug(null)
    } finally {
      setIsDeleting(false)
    }
  }

  if (urls.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500 mb-4">Todavía no creaste ninguna URL</p>
        <Link
          to="/urls/new"
          className="inline-block bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg text-sm transition-colors"
        >
          Crear tu primera URL
        </Link>
      </div>
    )
  }

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200">
              <th className="text-left py-3 px-4 font-medium text-gray-600">URL corta</th>
              <th className="text-left py-3 px-4 font-medium text-gray-600">Destino</th>
              <th className="text-left py-3 px-4 font-medium text-gray-600">Fecha</th>
              <th className="text-left py-3 px-4 font-medium text-gray-600">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {urls.map((url) => {
              const shortUrl = `${BASE_URL}/${url.slug}`
              const safeHref =
                shortUrl.startsWith('http://') || shortUrl.startsWith('https://')
                  ? shortUrl
                  : '#'
              const truncatedTarget =
                url.target.length > 40 ? `${url.target.slice(0, 40)}…` : url.target
              const date = new Date(url.createdAt).toLocaleDateString('es-AR', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
              })

              return (
                <tr key={url.slug} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="py-3 px-4">
                    <a
                      href={safeHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:underline"
                    >
                      {shortUrl}
                    </a>
                  </td>
                  <td className="py-3 px-4 text-gray-700">{truncatedTarget}</td>
                  <td className="py-3 px-4 text-gray-500 whitespace-nowrap">{date}</td>
                  <td className="py-3 px-4">
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleCopy(url.slug)}
                        className="px-3 py-1 text-xs font-medium text-gray-600 border border-gray-300 rounded hover:bg-gray-50 transition-colors"
                      >
                        {copiedSlug === url.slug ? '¡Copiado!' : 'Copiar'}
                      </button>
                      <button
                        onClick={() => setSelectedSlug(url.slug)}
                        className="px-3 py-1 text-xs font-medium text-red-600 border border-red-200 rounded hover:bg-red-50 transition-colors"
                      >
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {selectedSlug !== null && (
        <DeleteModal
          slug={selectedSlug}
          onConfirm={handleConfirmDelete}
          onCancel={() => setSelectedSlug(null)}
          isDeleting={isDeleting}
        />
      )}
    </>
  )
}
