interface DeleteModalProps {
  slug: string
  onConfirm(): void
  onCancel(): void
  isDeleting: boolean
}

export default function DeleteModal({ slug, onConfirm, onCancel, isDeleting }: DeleteModalProps) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div role="dialog" aria-modal="true" aria-labelledby="delete-modal-title" className="bg-white rounded-xl shadow-lg p-6 w-full max-w-sm mx-4">
        <h2 id="delete-modal-title" className="text-lg font-bold text-gray-900 mb-2">Eliminar URL</h2>
        <p className="text-sm text-gray-600 mb-3">¿Seguro que querés eliminar esta URL?</p>
        <p className="text-sm font-mono font-medium text-gray-800 mb-6 break-all">
          localhost:3000/{slug}
        </p>
        <div className="flex justify-end gap-3">
          <button
            onClick={onCancel}
            disabled={isDeleting}
            className="px-4 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Cancelar
          </button>
          <button
            onClick={onConfirm}
            disabled={isDeleting}
            className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isDeleting ? 'Eliminando...' : 'Eliminar'}
          </button>
        </div>
      </div>
    </div>
  )
}
