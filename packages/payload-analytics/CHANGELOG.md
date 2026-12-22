# @be-partner-labs/payload-analytics

## 0.7.0

### Minor Changes

- a0fca4a: New package, browser entry: GA4 and Meta Pixel official snippets (the pixel without autoConfig), stopping them when consent is revoked, never loading on URLs with private parameters, one `track` dispatch for both tags that is a no-op for a tag that isn't loaded, and GA4's recommended non-ecommerce events with their Meta equivalent.
