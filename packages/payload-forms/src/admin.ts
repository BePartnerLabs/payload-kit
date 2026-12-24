import type { Block, Field } from 'payload'

type Labels = Record<string, string>

/** Admin labels of the fields this package adds, in English and Spanish. */
export interface FormsAdminLabels {
  valueType: Labels
  valueTypeText: Labels
  valueTypePhone: Labels
  valueTypeWebsite: Labels
  placeholder: Labels
  placeholderDescription: Labels
  autocomplete: Labels
  autocompleteDescription: Labels
  requiresConsent: Labels
  requiresConsentDescription: Labels
  consentGiven: Labels
  consentAt: Labels
}

export const DEFAULT_ADMIN_LABELS: FormsAdminLabels = {
  valueType: { en: 'Value type', es: 'Tipo de valor' },
  valueTypeText: { en: 'Text', es: 'Texto' },
  valueTypePhone: { en: 'Phone', es: 'Teléfono' },
  valueTypeWebsite: { en: 'Website', es: 'Sitio web' },
  placeholder: { en: 'Placeholder', es: 'Texto de ejemplo' },
  placeholderDescription: {
    en: 'Shown inside the empty field, e.g. "name@example.com". The label stays: screen readers read the label.',
    es: 'Se ve dentro del campo vacío, por ejemplo «nombre@correo.cl». El rótulo se mantiene: es lo que lee un lector de pantalla.',
  },
  autocomplete: { en: 'Browser autofill', es: 'Autocompletar del navegador' },
  autocompleteDescription: {
    en: 'What the browser may fill in. Leave it empty when unsure: a wrong one offers the wrong data.',
    es: 'Qué puede llenar el navegador. Vacío si no es claro: uno equivocado ofrece el dato que no es.',
  },
  requiresConsent: { en: 'Requires consent', es: 'Pide consentimiento' },
  requiresConsentDescription: {
    en: 'The form shows a required consent checkbox and every submission stores whether and when it was given.',
    es: 'El formulario muestra una casilla de consentimiento obligatoria y cada envío guarda si se dio y cuándo.',
  },
  consentGiven: { en: 'Consent given', es: 'Consentimiento dado' },
  consentAt: { en: 'Consent date', es: 'Fecha del consentimiento' },
}

/** Autofill tokens (HTML spec) an editor can pick, in plain words. */
const AUTOCOMPLETE: [string, Labels][] = [
  ['name', { en: 'Full name', es: 'Nombre completo' }],
  ['given-name', { en: 'First name', es: 'Nombre' }],
  ['family-name', { en: 'Last name', es: 'Apellido' }],
  ['email', { en: 'Email', es: 'Correo' }],
  ['tel', { en: 'Phone', es: 'Teléfono' }],
  ['organization', { en: 'Company', es: 'Empresa' }],
  ['street-address', { en: 'Street address', es: 'Dirección' }],
  ['address-level2', { en: 'City', es: 'Ciudad o comuna' }],
  ['address-level1', { en: 'Region or state', es: 'Región' }],
  ['postal-code', { en: 'Postal code', es: 'Código postal' }],
  ['country-name', { en: 'Country', es: 'País' }],
]

const INPUT_BLOCKS = new Set(['text', 'email', 'number', 'textarea'])

/** The extra fields of each field block, never twice (configs get evaluated more than once). */
export function withAdminExtras(block: Block, labels: FormsAdminLabels): Block {
  if (!INPUT_BLOCKS.has(block.slug)) return block
  const extras: Field[] = [
    {
      name: 'placeholder',
      type: 'text',
      localized: true,
      label: labels.placeholder,
      admin: { description: labels.placeholderDescription },
    },
    {
      name: 'autocomplete',
      type: 'select',
      label: labels.autocomplete,
      admin: { description: labels.autocompleteDescription },
      options: AUTOCOMPLETE.map(([value, label]) => ({ value, label })),
    },
  ]
  if (block.slug === 'text') {
    extras.unshift({
      name: 'valueType',
      type: 'select',
      label: labels.valueType,
      defaultValue: 'text',
      options: [
        { value: 'text', label: labels.valueTypeText },
        { value: 'phone', label: labels.valueTypePhone },
        { value: 'website', label: labels.valueTypeWebsite },
      ],
    })
  }
  const names = new Set(block.fields.map((field) => ('name' in field ? field.name : undefined)))
  const missing = extras.filter((field) => 'name' in field && !names.has(field.name))
  // A copy: the plugin's block objects are shared, and pushing onto them appends
  // the same field again every time the config is evaluated.
  return missing.length ? { ...block, fields: [...block.fields, ...missing] } : block
}

export function addAdminExtras(fields: Field[], labels: FormsAdminLabels): Field[] {
  return fields.map((field) =>
    field.type === 'blocks' && 'name' in field && field.name === 'fields'
      ? {
          ...field,
          blocks: field.blocks.map((block) =>
            typeof block === 'string' ? block : withAdminExtras(block, labels),
          ),
        }
      : field,
  )
}
