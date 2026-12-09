import { Award, BookOpen, Globe, GraduationCap, Microscope } from 'lucide-react'
import { scholarships as scholarshipCatalog } from '../../../shared/scholarships.mjs'

export { ministryScholarships } from '../../../shared/scholarships.mjs'

const icons = {
  'pre-matric': BookOpen,
  'post-matric': GraduationCap,
  'top-class': Award,
  nfst: Microscope,
  nos: Globe,
}

export const scholarships = scholarshipCatalog.map((scheme) => ({ ...scheme, icon: icons[scheme.id] }))
