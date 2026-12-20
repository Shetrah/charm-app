# Product showroom implementation
Apply supabase/migrations/011_product_showroom.sql after the existing migrations before using showroom pages. It adds a separate RLS-protected content table and does not alter products, pricing, orders or reward functions. SQL has not been applied or live-tested here.

Existing storefront product names link to #/product?id=ID. The assistant is #/merchandiser. Admin > Product showroom edits validated JSON and draft/publication state. Only published records appear publicly. The JSON editor is an initial administrative interface, not the requested full tabbed media manager.

Content format: translations.en/sw/zh fields overview, benefits, usage, applications, safety, storage, ingredients, faq, seoTitle, seoDescription; media array of type image/video/youtube/guide with HTTPS url, title, optional variantId; purposes array; related array of product IDs; variantDetails keyed by variant ID with sku/fragrance/formulation/packaging and numeric volumeMl/weightGrams/packQuantity. Media array order controls display. Supply approved language content; absent translations are not invented.

Product pages show education accordions, variant metadata, unit pricing only when explicit approved volume/weight is provided, quantity totals, stock-limited cart additions, media, verified reviews and curated related items in stock. YouTube videos embed using youtube-nocookie; self-hosted videos preload none. Current image opens existing gallery.

Rules-based merchandiser filters published purposes, budget, fragrance and current stock/prices. No AI or fabricated benefits. Comparison currently shows live variants/prices/stock/descriptions for up to four products; full feature-difference highlighting remains outstanding. Product-page variant changes currently rerender the route rather than updating only the affected panel.

Remaining requested work: direct multi-media uploads/transcoding/captions/thumbnails, full tabbed admin editing, dynamic assistant question configuration, analytics instrumentation/dashboard, bundles/quantity pricing with transactional checkout enforcement, FAQ questions/moderation, comparison education/reward metrics, lifestyle imagery supplied/approved by merchant, Next/mobile parity and browser/device/live DB verification. No unverified performance or business claims are seeded.

## Editor, comparison and upload continuation
The initial JSON form is now replaced with language-aware tabs for education, variants, media, merchandising, SEO and text preview. Other language records survive edits. Media rows support adding links, ordering/removal and optional variant IDs. Pricing/inventory controls link to the existing catalog editor.

Comparisons now allow adding products and show approved benefits/applications/usage/safety, fragrance/formulation/packaging, and unit price when explicit volume/weight metadata exists. Missing approved text is labeled rather than invented.

Apply migration 012_showroom_media.sql for the public showroom-media bucket. Admin binary uploads support JPG/PNG/WebP/MP4/PDF up to 4 MB with MIME/magic checks and product existence/role checks. Uploaded files are public immediately, even before saving/publishing their record; draft media must not contain confidential material. Removing a row unlinks it but does not delete the storage object. Automatic compression, malware scanning, captions and orphan cleanup remain unimplemented. Larger media requires an approved external HTTPS URL.

Syntax checks passed. The 48-test suite passed before the upload endpoint addition; upload Storage behavior and editor browser behavior have not been integration-tested. Live migration and device verification remain pending. Analytics, bundles/quantity-discount transaction support, configurable assistant questions and full platform parity are still outstanding; this is not a completed full request.
