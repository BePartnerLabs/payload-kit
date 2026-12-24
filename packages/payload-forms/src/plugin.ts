import type { PluginConfig as FormBuilderPluginConfig } from '@payloadcms/plugin-form-builder/types'
import type { Access, Field } from 'payload'
import { addAdminExtras, DEFAULT_ADMIN_LABELS, type FormsAdminLabels } from './admin.js'
import { adminOnly } from './adminOnly.js'
import { createSubmitHandler, type SubmitOptions } from './submit.js'

export interface SecureFormsOptions
  extends Partial<Omit<SubmitOptions, 'formsSlug' | 'submissionsSlug'>> {
  /** Admin labels of the added fields. Default: English and Spanish. */
  labels?: Partial<FormsAdminLabels>
  /** Path of the submit endpoint on the submissions collection. Default: `/submit`. */
  path?: string
}

const closed: Access = () => false

/**
 * The options of `formBuilderPlugin` with the forms made safe. The site keeps
 * calling the plugin with its own version and fields:
 *
 * ```ts
 * formBuilderPlugin(secureFormBuilder({ fields: { payment: false } }, { rateLimit, turnstileSecret }))
 * ```
 *
 * - Submissions: no public create, whatever the site passes; they come in
 *   through `POST /api/<submissions>/submit` (`createSubmitHandler`).
 *   `consentGiven` and `consentAt` are stored with each one (`consent: false`
 *   leaves them out, and `requiresConsent` with them). Read and delete are
 *   for who may enter the admin (`adminOnly`) unless the site sets them.
 * - Forms: `requiresConsent`, and per field a value type (phone, website), a
 *   placeholder and the browser autofill. All access is `adminOnly` unless the
 *   site sets it: a form carries its notification e-mails (`getPublicForm` reads
 *   what a page needs on the server).
 */
export function secureFormBuilder(
  config: FormBuilderPluginConfig = {},
  options: SecureFormsOptions = {},
): FormBuilderPluginConfig {
  const labels = { ...DEFAULT_ADMIN_LABELS, ...options.labels }
  const formsSlug = config.formOverrides?.slug ?? 'forms'
  const submissionsSlug = config.formSubmissionOverrides?.slug ?? 'form-submissions'
  const forms = config.formOverrides ?? {}
  const submissions = config.formSubmissionOverrides ?? {}

  const consentFields: Field[] = [
    {
      name: 'consentGiven',
      type: 'checkbox',
      label: labels.consentGiven,
      access: { update: () => false },
      admin: { readOnly: true, position: 'sidebar' },
    },
    {
      name: 'consentAt',
      type: 'date',
      label: labels.consentAt,
      access: { update: () => false },
      admin: { readOnly: true, position: 'sidebar', date: { pickerAppearance: 'dayAndTime' } },
    },
  ]

  return {
    ...config,
    formOverrides: {
      ...forms,
      // Who edits a form decides where its e-mails go.
      access: {
        create: adminOnly,
        read: adminOnly,
        update: adminOnly,
        delete: adminOnly,
        ...forms.access,
      },
      fields: ({ defaultFields }) => {
        const fields = forms.fields ? forms.fields({ defaultFields }) : defaultFields
        const withExtras = addAdminExtras(fields, labels)
        if (options.consent === false) return withExtras
        if (withExtras.some((field) => 'name' in field && field.name === 'requiresConsent')) {
          return withExtras
        }
        return [
          ...withExtras,
          {
            name: 'requiresConsent',
            type: 'checkbox',
            label: labels.requiresConsent,
            admin: { description: labels.requiresConsentDescription },
          },
        ]
      },
    },
    formSubmissionOverrides: {
      // A submission never changes, and it is personal data. Payload 4 would keep a
      // second copy of each one by default.
      versions: false,
      ...submissions,
      // Never public, even if the site passes it: the endpoint below is the way in.
      access: {
        read: adminOnly,
        update: closed,
        delete: adminOnly,
        ...submissions.access,
        create: closed,
      },
      endpoints: [
        ...(Array.isArray(submissions.endpoints) ? submissions.endpoints : []),
        {
          path: options.path ?? '/submit',
          method: 'post',
          handler: createSubmitHandler({ ...options, formsSlug, submissionsSlug }),
        },
      ],
      fields: ({ defaultFields }) => {
        const fields = submissions.fields ? submissions.fields({ defaultFields }) : defaultFields
        if (options.consent === false) return fields
        const names = new Set(fields.map((field) => ('name' in field ? field.name : undefined)))
        return [
          ...fields,
          ...consentFields.filter((field) => 'name' in field && !names.has(field.name)),
        ]
      },
    },
  }
}
