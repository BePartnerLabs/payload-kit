import { absoluteUrl } from './url.js'

export type JsonLd = Record<string, unknown>

export type SiteIdentity = {
  /** Organization name, as it should appear in search results. */
  name: string
  /** Site origin (`https://example.com`). */
  url: string
  /** Logo path or URL. Prefer a raster or a simple SVG. */
  logo?: string
}

export type PostalAddressInput = {
  streetAddress?: string | null
  addressLocality?: string | null
  addressRegion?: string | null
  postalCode?: string | null
  addressCountry?: string | null
}

type Maybe<T> = T | null | undefined

const CONTEXT = 'https://schema.org'

const present = <T>(values: Maybe<Maybe<T>[]>): T[] =>
  (values ?? []).filter((value): value is T => Boolean(value))

/**
 * A `PostalAddress` only with a street and a city: half an address ("FL, US")
 * reads as a placeholder and doesn't match a business listing.
 */
const postalAddress = (address: Maybe<PostalAddressInput>): JsonLd | null => {
  if (!address?.streetAddress || !address.addressLocality) return null
  const parts = Object.entries(address).filter(([, value]) => Boolean(value))
  return { '@type': 'PostalAddress', ...Object.fromEntries(parts) }
}

/**
 * schema.org generators bound to one site. Optional fields are omitted when
 * empty: `author: undefined` or an empty date gets flagged by validators and
 * is worse than saying nothing. Paths are resolved against the site URL.
 */
export const createJsonLd = (site: SiteIdentity) => {
  const origin = site.url.replace(/\/+$/, '')
  const at = (path: string) => absoluteUrl(path, origin)
  const logo = site.logo ? at(site.logo) : undefined

  return {
    organization: (
      args: {
        description?: Maybe<string>
        email?: Maybe<string>
        telephone?: Maybe<string>
        /** Official profiles: `sameAs` ties them to the brand. */
        socialUrls?: Maybe<Maybe<string>[]>
        address?: Maybe<PostalAddressInput>
        /** `ContactPoint.contactType`. Default `customer service`. */
        contactType?: string
      } = {},
    ): JsonLd => {
      const { description, email, telephone, contactType = 'customer service' } = args
      const sameAs = present(args.socialUrls)
      const address = postalAddress(args.address)
      return {
        '@context': CONTEXT,
        '@type': 'Organization',
        name: site.name,
        url: origin,
        ...(logo && { logo }),
        ...(description && { description }),
        ...(address && { address }),
        ...(telephone && { telephone }),
        ...(sameAs.length > 0 && { sameAs }),
        ...((email || telephone) && {
          contactPoint: {
            '@type': 'ContactPoint',
            ...(email && { email }),
            ...(telephone && { telephone }),
            contactType,
          },
        }),
      }
    },

    website: (
      args: {
        /** Search URL with `{search_term_string}`, e.g. `/search?q={search_term_string}`. */
        searchPath?: string
      } = {},
    ): JsonLd => ({
      '@context': CONTEXT,
      '@type': 'WebSite',
      name: site.name,
      url: origin,
      ...(args.searchPath && {
        potentialAction: {
          '@type': 'SearchAction',
          target: at(args.searchPath),
          'query-input': 'required name=search_term_string',
        },
      }),
    }),

    /** What a page is, who wrote it and when: engines quoting it attribute by these. */
    article: (args: {
      /** Canonical path (or URL) of the article. */
      path: string
      headline?: Maybe<string>
      description?: Maybe<string>
      imageUrl?: Maybe<string>
      datePublished?: Maybe<string>
      dateModified?: Maybe<string>
      authors?: Maybe<Maybe<string>[]>
      /** `NewsArticle`, `BlogPosting`… Default `Article`: the supertype, never wrong. */
      schemaType?: Maybe<string>
    }): JsonLd => {
      const url = at(args.path)
      const { headline, description, imageUrl, datePublished } = args
      const authors = present(args.authors)
      // Never edited means last modified when published.
      const dateModified = args.dateModified || datePublished
      return {
        '@context': CONTEXT,
        '@type': args.schemaType || 'Article',
        ...(headline && { headline }),
        ...(description && { description }),
        ...(imageUrl && { image: at(imageUrl) }),
        ...(datePublished && { datePublished }),
        ...(dateModified && { dateModified }),
        ...(authors.length > 0 && {
          author: authors.map((name) => ({ '@type': 'Person', name })),
        }),
        publisher: {
          '@type': 'Organization',
          name: site.name,
          ...(logo && { logo: { '@type': 'ImageObject', url: logo } }),
        },
        mainEntityOfPage: { '@type': 'WebPage', '@id': url },
        url,
      }
    },

    /**
     * A listing page: `CollectionPage` with an `ItemList`. Each item carries
     * the `@type` its own page emits, so listing and detail agree.
     */
    collectionList: (args: {
      path: string
      name: string
      description?: Maybe<string>
      items: {
        path: string
        headline: string
        datePublished?: Maybe<string>
        imageUrl?: Maybe<string>
        schemaType?: Maybe<string>
      }[]
    }): JsonLd => ({
      '@context': CONTEXT,
      '@type': 'CollectionPage',
      name: args.name,
      url: at(args.path),
      ...(args.description && { description: args.description }),
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: args.items.length,
        itemListElement: args.items.map((item, index) => {
          const url = at(item.path)
          return {
            '@type': 'ListItem',
            position: index + 1,
            url,
            item: {
              '@type': item.schemaType || 'Article',
              headline: item.headline,
              url,
              ...(item.datePublished && { datePublished: item.datePublished }),
              ...(item.imageUrl && { image: at(item.imageUrl) }),
            },
          }
        }),
      },
    }),

    /** Breadcrumbs with absolute `item` URLs, the documented form. */
    breadcrumb: (crumbs: { name: string; path: string }[]): JsonLd => ({
      '@context': CONTEXT,
      '@type': 'BreadcrumbList',
      itemListElement: crumbs.map((crumb, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: crumb.name,
        item: at(crumb.path),
      })),
    }),

    /** Answers as plain text: converting rich text is the caller's job. */
    faqPage: (items: { question: string; answer: string }[]): JsonLd => ({
      '@context': CONTEXT,
      '@type': 'FAQPage',
      mainEntity: items.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: { '@type': 'Answer', text: item.answer },
      })),
    }),

    /** A service a page offers, provided by the site's organization. */
    service: (args: {
      name: string
      path: string
      description?: Maybe<string>
      /** A country name, or any schema.org place object. */
      areaServed?: string | JsonLd
    }): JsonLd => ({
      '@context': CONTEXT,
      '@type': 'Service',
      name: args.name,
      ...(args.description && { description: args.description }),
      url: at(args.path),
      provider: { '@type': 'Organization', name: site.name, url: origin },
      ...(args.areaServed && {
        areaServed:
          typeof args.areaServed === 'string'
            ? { '@type': 'Country', name: args.areaServed }
            : args.areaServed,
      }),
    }),
  }
}

export type JsonLdGenerators = ReturnType<typeof createJsonLd>
