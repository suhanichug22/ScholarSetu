import { useState } from 'react'
import { Scale, X } from 'lucide-react'
import { educationLevels } from '../data/educationLevels.js'
import { documentName, educationName } from '../../../shared/jago/labels.mjs'

const documentOptions = ['Identity Proof', 'ST Certificate', 'Income Certificate', 'Academic Marksheet', 'Admission or Bonafide Certificate']
const inputClass = 'mt-1 block min-h-11 w-full rounded-lg border border-forest/25 bg-white px-3 py-2 font-normal'

export default function JagoScenario({ copy, language, busy, onSubmit, onClose, formRef }) {
  const [missingAssumptions, setMissingAssumptions] = useState(false)

  function submit(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const profileChanges = {}
    const income = fields.get('familyIncome').trim()
    if (income) profileChanges.familyIncome = Number(income)
    for (const field of ['educationLevel', 'course']) {
      const value = fields.get(field).trim()
      if (value) profileChanges[field] = value
    }
    const assumeVerifiedDocuments = fields.getAll('documents')
    if (!Object.keys(profileChanges).length && !assumeVerifiedDocuments.length) {
      setMissingAssumptions(true)
      return
    }
    setMissingAssumptions(false)
    onSubmit({ profileChanges, assumeVerifiedDocuments })
  }

  return (
    <form ref={formRef} tabIndex={-1} onSubmit={submit} aria-labelledby="jago-scenario-title" className="space-y-3 border-t border-forest/15 bg-[#faf7ee] p-4 text-sm sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <h3 id="jago-scenario-title" className="font-display text-xl font-semibold">{copy.scenario}</h3>
        <button type="button" onClick={onClose} aria-label={copy.close} className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-forest/8">
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <p className="text-ink">{copy.simulationHint}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="font-semibold">{copy.income}
          <input className={inputClass} name="familyIncome" type="number" min="0" max={Number.MAX_SAFE_INTEGER} step="1" inputMode="numeric" />
        </label>
        <label className="font-semibold">{copy.education}
          <select className={inputClass} name="educationLevel" defaultValue="">
            <option value="">{copy.unchanged}</option>
            {educationLevels.map((level) => <option key={level} value={level}>{educationName(level, language)}</option>)}
          </select>
        </label>
        <label className="font-semibold">{copy.course}
          <input className={inputClass} name="course" maxLength={150} />
        </label>
      </div>
      <fieldset>
        <legend className="font-semibold">{copy.assume}</legend>
        <div className="flex flex-wrap gap-x-4">
          {documentOptions.map((type) => (
            <label key={type} className="inline-flex min-h-11 cursor-pointer items-center gap-2">
              <input type="checkbox" name="documents" value={type} className="size-4 accent-forest" />
              {documentName(type, language)}
            </label>
          ))}
        </div>
      </fieldset>
      {missingAssumptions && <p role="alert" className="font-semibold text-red-800">{copy.emptyScenario}</p>}
      <button disabled={busy} type="submit" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-forest px-4 font-semibold text-white hover:bg-forest/90 disabled:opacity-55">
        <Scale size={16} aria-hidden="true" />{copy.run}
      </button>
    </form>
  )
}
