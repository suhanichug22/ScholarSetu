import { educationLevels } from '../data/educationLevels.js'
import { useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useDecorativeMotionDisabled } from '../context/useLowInternet.js'
import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import EligibilityResults from '../components/EligibilityResults.jsx'
import { postMatricGuidelinesUrl } from '../data/eligibilityRules.js'
import { evaluateEligibility } from '../utils/eligibilityEngine.js'

const steps = ['Personal Information', 'Academic Information', 'Existing Scholarship Status']
const categories = ['Scheduled Tribe (ST)', 'Scheduled Caste (SC)', 'Other Backward Classes (OBC)', 'General / Unreserved', 'Other', 'Prefer not to say']
const regions = {
  States: [
    'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa',
    'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala',
    'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland',
    'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana',
    'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  ],
  'Union Territories': [
    'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu',
    'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry',
  ],
}

const initialAnswers = {
  socialCategory: '', region: '', familyIncome: '', educationLevel: '', course: '',
  institution: '', percentage: '', studyAbroad: '', receivesScholarship: '', scholarshipName: '',
  postMatricConfirmed: false,
}
const controlClass = 'mt-2 min-h-12 w-full rounded-lg border border-forest/30 bg-white px-3 py-2.5 text-base font-normal text-forest'
const primaryClass = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-forest px-5 py-3 font-semibold text-white hover:bg-forest/90'
const secondaryClass = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-forest/30 px-5 py-3 font-semibold hover:bg-cream'
const incomeFormat = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 })

function SelectField({ label, field, children }) {
  return (
    <label className="block min-w-0 font-semibold">
      {label}
      <select {...field} required className={controlClass}>
        <option value="">Select an option</option>
        {children}
      </select>
    </label>
  )
}

function InputField({ label, field, ...inputProps }) {
  return (
    <label className="block min-w-0 font-semibold">
      {label}
      <input {...field} required className={controlClass} {...inputProps} />
    </label>
  )
}

function Review({ answers, onEdit }) {
  const groups = [
    [
      ['Social category', answers.socialCategory],
      ['State or Union Territory', answers.region],
      ['Annual family income', incomeFormat.format(answers.familyIncome)],
    ],
    [
      ['Current education level', answers.educationLevel],
      ['Course', answers.course],
      ['Institution', answers.institution],
      ['Academic percentage', answers.percentage + '%'],
      ['Plans to study abroad', answers.studyAbroad],
    ],
  ]

  return (
    <div className="mt-7 space-y-5">
      {groups.map((rows, index) => (
        <section key={steps[index]} className="min-w-0 rounded-lg border border-forest/15 bg-cream/60 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-x-3 border-b border-forest/15 pb-3">
            <h3 className="font-display text-xl font-semibold">{steps[index]}</h3>
            <button type="button" aria-label={`Edit ${steps[index]}`} onClick={() => onEdit(index)} className="min-h-11 font-semibold underline underline-offset-4">
              Edit
            </button>
          </div>
          <dl className="mt-3 grid gap-4 sm:grid-cols-2">
            {rows.map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="text-sm font-semibold text-ink">{label}</dt>
                <dd className="wrap-break-word">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  )
}

export default function Eligibility() {
  const [answers, setAnswers] = useState(initialAnswers)
  const [step, setStep] = useState(0)
  const [results, setResults] = useState(null)
  const reduceMotion = useDecorativeMotionDisabled()
  const moveFocus = useRef(false)

  function field(name) {
    return {
      name,
      value: answers[name],
      onChange(event) {
        const { value } = event.target
        setAnswers((previous) => ({
          ...previous,
          [name]: value,
          postMatricConfirmed: step < 2 ? false : previous.postMatricConfirmed,
        }))
      },
    }
  }

  function changeStep(nextStep) {
    moveFocus.current = true
    setStep(nextStep)
    setResults(null)
  }

  function focusStepHeading(node) {
    if (node && moveFocus.current) {
      moveFocus.current = false
      node.focus()
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    if (step < steps.length - 1) {
      changeStep(step + 1)
    } else {
      moveFocus.current = true
      setResults(evaluateEligibility(answers))
    }
  }

  function confirmPostMatric(event) {
    const { checked } = event.target
    setAnswers((previous) => ({ ...previous, postMatricConfirmed: checked }))
  }

  if (results) {
    return (
      <div className="mx-auto max-w-[90rem] px-5 py-12 sm:px-8 sm:py-16 lg:py-20">
        <EligibilityResults results={results} headingRef={focusStepHeading}
          onEdit={() => changeStep(0)}
          onReset={() => {
            setAnswers(initialAnswers)
            changeStep(0)
          }}
        />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-[90rem] px-5 py-12 sm:px-8 sm:py-16 lg:py-20">
      <div className="mb-10 max-w-3xl">
        <h1 className="font-display text-[clamp(2.5rem,6vw,5rem)] font-semibold leading-[1.05] tracking-[-0.045em]">
          Smart Scholarship Eligibility Checker
        </h1>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink">
          Enter your details in three steps to see which scholarships may fit. Your answers stay in this browser session while the form is open.
        </p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(15rem,1fr)_minmax(0,3fr)] lg:gap-10">
        <div className="rounded-xl bg-forest p-5 text-white sm:p-6">
          <p id="eligibility-progress" className="mb-4 font-semibold text-gold">
            Step {step + 1} of {steps.length}
          </p>
          <ol aria-labelledby="eligibility-progress" className="grid gap-3 sm:max-lg:grid-cols-3">
            {steps.map((label, index) => (
              <li key={label} aria-current={index === step ? 'step' : undefined}
                className="flex items-center gap-3 rounded-md py-1 text-sm aria-[current=step]:font-bold">
                <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full border border-gold/65 text-gold">
                  {index < step ? <Check size={17} /> : index + 1}
                </span>
                {label}
              </li>
            ))}
          </ol>
        </div>

        <motion.div
          key={step}
          initial={reduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.22 }}
          className="min-w-0 rounded-xl border border-forest/15 bg-white p-5 sm:p-8 lg:p-10"
        >
          <h2 ref={focusStepHeading} tabIndex={-1} className="scroll-mt-6 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            {steps[step]}
          </h2>

          <form aria-label={steps[step]} onSubmit={handleSubmit} className="mt-6">
            {step === 0 && (
              <div className="grid gap-5 sm:grid-cols-2">
                <SelectField label="Social category" field={field('socialCategory')}>
                  {categories.map((category) => <option key={category}>{category}</option>)}
                </SelectField>
                <SelectField label="State or Union Territory" field={field('region')}>
                  {Object.entries(regions).map(([group, names]) => (
                    <optgroup key={group} label={group}>
                      {names.map((name) => <option key={name}>{name}</option>)}
                    </optgroup>
                  ))}
                </SelectField>
                <InputField label="Annual family income (INR)" field={field('familyIncome')} type="number" min="0" step="0.01" inputMode="decimal" />
              </div>
            )}

            {step === 1 && (
              <div className="grid gap-5 sm:grid-cols-2">
                <SelectField label="Current education level" field={field('educationLevel')}>
                  {educationLevels.map((level) => <option key={level}>{level}</option>)}
                </SelectField>
                <InputField label="Course" field={field('course')} pattern=".*\S.*" placeholder="e.g. Class 10 or B.Sc. Biology" />
                <InputField label="Institution" field={field('institution')} pattern=".*\S.*" />
                <InputField label="Academic percentage (0 to 100)" field={field('percentage')} type="number" min="0" max="100" step="any" inputMode="decimal" />
                <SelectField label="Are you studying abroad or planning to do so?" field={field('studyAbroad')}>
                  <option>Yes</option><option>No</option>
                </SelectField>
              </div>
            )}

            {step === 2 && (
              <>
                <div className="grid gap-5 sm:grid-cols-2">
                  <SelectField label="Do you currently receive a scholarship?" field={field('receivesScholarship')}>
                    <option>Yes</option><option>No</option>
                  </SelectField>
                  {answers.receivesScholarship === 'Yes' && (
                    <InputField label="Existing scholarship name" field={field('scholarshipName')} pattern=".*\S.*" />
                  )}
                </div>
                <div className="mt-6 rounded-lg border border-forest/15 bg-cream/60 p-4">
                  <p className="font-semibold">Post-Matric requirements (optional)</p>
                  <p className="mt-1 text-sm leading-relaxed text-ink">
                    Check sections 3.1 to 3.3 of the <a className="font-semibold underline underline-offset-4" href={postMatricGuidelinesUrl} target="_blank" rel="noreferrer">Ministry guidelines (opens in a new tab)</a> for domicile, qualifying exam, course and institution recognition, income calculation, and exclusions.
                  </p>
                  <label className="mt-3 flex min-h-11 items-start gap-3 py-2">
                    <input type="checkbox" name="postMatricConfirmed" checked={answers.postMatricConfirmed}
                      onChange={confirmPostMatric}
                      className="mt-1 size-5 shrink-0 accent-forest" />
                    I checked the applicable Post-Matric requirements and believe I meet them.
                  </label>
                </div>
                <h3 className="mt-8 font-display text-2xl font-semibold">Review your information</h3>
                <Review answers={answers} onEdit={changeStep} />
              </>
            )}

            <div className="mt-8 flex flex-wrap justify-end gap-3 border-t border-forest/15 pt-5">
              {step > 0 && (
                <button type="button" onClick={() => changeStep(step - 1)} className={secondaryClass}>
                  <ArrowLeft size={18} aria-hidden="true" /> Back
                </button>
              )}
              <button type="submit" className={primaryClass}>
                {step === 2 ? 'Check Eligibility' : 'Next'} <ArrowRight size={18} aria-hidden="true" />
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </div>
  )
}
