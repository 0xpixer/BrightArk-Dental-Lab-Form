import { IDESIGN_FILE_SLOTS, requiredFileSlots, type IDesignFileSlot } from '@/lib/idesign/cases'
import { CLEAR_ALIGNER, OCCLUSAL_POSITIONER, ORDER_TYPE_INFO, type IDesignOrderType } from '@/lib/idesign/orderTypes'

/** Upload names as the case form shows them. Every slot must have one, so a new slot cannot be left out. */
const SLOT_LABELS: Record<IDesignFileSlot, string> = {
  'upper-model': 'Upper Model scan (STL or PLY)',
  'lower-model': 'Lower Model scan (STL or PLY)',
  occlusion: 'Occlusion scan (STL or PLY)',
  'panoramic-xray': 'Panoramic X-ray (OPG)',
  'lateral-ceph': 'Lateral Ceph (lateral cephalogram)',
  'frontal-view': 'Frontal View photo',
  'frontal-smile': 'Frontal Smile photo',
  'profile-view': 'Profile View photo',
  'upper-arch': 'Upper Arch intraoral photo',
  '45-central': '45° Central intraoral photo',
  'right-occlusal': 'Right (Occlusal) intraoral photo',
  'central-occlusal': 'Central (Occlusal) intraoral photo',
  'left-occlusal': 'Left (Occlusal) intraoral photo',
  'lower-arch': 'Lower Arch intraoral photo',
  cbct: 'CBCT (DICOM)',
}

const ORDER_TYPES: IDesignOrderType[] = [CLEAR_ALIGNER, OCCLUSAL_POSITIONER]

/**
 * What the case form actually enforces, read from the same code the form uses, so the assistant never
 * contradicts the Portal. Sent with the FAQ and takes precedence over it.
 */
export function portalRulesKnowledge(): string {
  const sections = ORDER_TYPES.map((orderType) => {
    const required = new Set<IDesignFileSlot>(requiredFileSlots(orderType))
    const optional = IDESIGN_FILE_SLOTS.filter((slot) => !required.has(slot))
    return [
      `## ${ORDER_TYPE_INFO[orderType].title} cases`,
      'Files the case form requires before it can be submitted:',
      ...[...required].map((slot) => `- ${SLOT_LABELS[slot]}`),
      'Optional files (recommended when available, never required by the form):',
      ...optional.map((slot) => `- ${SLOT_LABELS[slot]}`),
    ].join('\n')
  })
  return [
    '# Pricing',
    'Never give prices, price ranges, fees, discounts, quotes or payment terms, even if a figure appears elsewhere. For any question about price or cost, reply only that pricing depends on the case and the user should contact their BrightArk sales representative.',
    '',
    '# Order Portal rules (from the case form itself)',
    'These rules are what the Portal enforces. If an FAQ answer says otherwise, these rules are correct: answer from them.',
    '',
    sections.join('\n\n'),
  ].join('\n')
}
