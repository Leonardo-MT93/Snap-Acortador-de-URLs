import { useState } from 'react'
import { Link } from 'react-router-dom'
import { createUrl, BASE_URL } from '../../api/client'
import type { Url } from '../../api/client'

type FormStatus = 'idle' | 'loading' | 'success' | 'error'

export default function UrlCreateForm() {
  const [target, setTarget] = useState('')
  const [status, setStatus] = useState<FormStatus>('idle')
  const [errorMessage, setErrorMessage] = useState('')
  const [createdUrl, setCreatedUrl] = useState<Url | null>(null)
  const [copied, setCopied] = useState(false)
  const [clipboardUnavailable, setClipboardUnavailable] = useState(false)

  const shortUrl = createdUrl ? `${BASE_URL}/${createdUrl.slug}` : ''

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    const trimmed = target.trim()
    if (!trimmed) {
      setStatus('error')
      setErrorMessage('La URL es requerida')
      return
    }
    if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
      setStatus('error')
      setErrorMessage('La URL debe comenzar con http:// o https://')
      return
    }

    setStatus('loading')
    setErrorMessage('')

    try {
      const url = await createUrl(trimmed)
      setCreatedUrl(url)
      setStatus('success')
    } catch (err) {
      const e = err as { message?: string }
      setStatus('error')
      setErrorMessage(e.message || 'Error al crear la URL')
    }
  }

  async function handleCopy() {
    if (!navigator.clipboard) {
      setClipboardUnavailable(true)
      return
    }
    try {
      await navigator.clipboard.writeText(shortUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setClipboardUnavailable(true)
    }
  }

  function handleReset() {
    setTarget('')
    setStatus('idle')
    setErrorMessage('')
    setCreatedUrl(null)
    setCopied(false)
    setClipboardUnavailable(false)
  }

  if (status === 'success' && createdUrl) {
    const safeHref =
      shortUrl.startsWith('http://') || shortUrl.startsWith('https://') ? shortUrl : '#'

    return (
      <div className="bg-white rounded-xl shadow-md p-8 w-full max-w-md">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-green-100 mb-3">
            <svg
              className="w-6 h-6 text-green-600"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-gray-900">¡URL creada!</h2>
        </div>

        <div className="mb-4">
          <p className="text-sm text-gray-600 mb-1">Tu URL corta:</p>
          <a
            href={safeHref}
            target="_blank"
            rel="noopener noreferrer"
            className="block text-blue-600 font-medium text-sm break-all hover:underline"
          >
            {shortUrl}
          </a>
        </div>

        {clipboardUnavailable ? (
          <p className="text-xs text-gray-500 mb-4">
            Copiá la URL manualmente desde el texto de arriba.
          </p>
        ) : (
          <button
            onClick={handleCopy}
            className="w-full mb-4 border border-gray-300 hover:bg-gray-50 text-gray-700 font-medium py-2 px-4 rounded-lg transition-colors text-sm"
          >
            {copied ? '¡Copiado!' : 'Copiar URL'}
          </button>
        )}

        <button
          onClick={handleReset}
          className="w-full mb-3 bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg transition-colors text-sm"
        >
          Crear otra URL
        </button>

        <Link
          to="/urls/mine"
          className="block w-full text-center border border-gray-300 hover:bg-gray-50 text-gray-700 font-medium py-2 px-4 rounded-lg transition-colors text-sm"
        >
          Ver mis URLs
        </Link>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-xl shadow-md p-8 w-full max-w-md">
      <h2 className="text-xl font-bold text-gray-900 mb-6">Acortar URL</h2>

      {status === 'error' && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 mb-4 text-sm"
        >
          {errorMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="target" className="block text-sm font-medium text-gray-700 mb-1">
            URL a acortar
          </label>
          <input
            id="target"
            type="url"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="https://ejemplo.com/mi-url-larga"
            autoComplete="off"
          />
        </div>

        <button
          type="submit"
          disabled={status === 'loading'}
          className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium py-2 px-4 rounded-lg transition-colors"
        >
          {status === 'loading' ? 'Creando...' : 'Acortar'}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-gray-600">
        <Link to="/dashboard" className="text-blue-600 hover:underline font-medium">
          Volver al dashboard
        </Link>
      </p>
    </div>
  )
}
