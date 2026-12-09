import { useEffect, useRef } from 'react'

export default function DocumentPreview({ preview, onClose }) {
  const dialog = useRef(null)

  useEffect(() => {
    const element = dialog.current
    if (!element.open) element.showModal()
  }, [])

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="document-preview-title"
      className="fixed inset-0 m-auto max-h-[90dvh] w-[min(92vw,54rem)] overflow-auto rounded-2xl border border-forest/15 bg-cream p-4 text-forest shadow-xl backdrop:bg-black/55 sm:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <h2 id="document-preview-title" className="min-w-0 font-display text-xl font-semibold [overflow-wrap:anywhere]">{preview.name}</h2>
        <form method="dialog">
          <button className="min-h-11 rounded-md bg-forest px-4 font-semibold text-white">Close</button>
        </form>
      </div>
      {preview.mimeType === 'application/pdf' ? (
        <iframe title={`PDF preview for ${preview.name}`} src={preview.url} sandbox="" className="h-[55dvh] w-full rounded-md border border-forest/15 bg-white" />
      ) : (
        <img src={preview.url} alt={preview.name} className="mx-auto max-h-[60dvh] w-auto max-w-full object-contain" />
      )}
      <a href={preview.url} download={preview.name} className="mt-3 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Download file</a>
    </dialog>
  )
}
