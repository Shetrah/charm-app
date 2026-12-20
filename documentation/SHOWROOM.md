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

## Focused editor and resumable drafts
Apply migration 013_showroom_editor_drafts.sql before using the editor. Save draft & close stores unfinished content separately per product/admin, along with language and selected tab. It does not overwrite published content. Reopening restores that draft; successful explicit save removes it. Closing fails visibly and leaves the editor open if persistence fails. Uploaded files must finish before closing. Other browser navigation or abrupt shutdown is not automatically saved.

The editor hides the catalog list/sidebar during editing and provides a customer-style variant preview with images, price, stock and approved text. Preview is non-purchasing and does not publish. Live DB and browser verification pending; no draft migration was applied automatically.

## Product → group → purchasable option
Set Variant group on each existing purchasable variant in Admin > Product showroom > Variants. Example: group a contains existing SKUs a1/a2/a3; group b contains b1/b2/b3. Group names are explicit merchant content, not inferred from product claims. Customer pages display group buttons then option cards with image, price and stock. Selecting an option updates its media/education and preserves its existing variant ID in cart/checkout. Legacy ungrouped options remain under Available options. There is no new schema or automatic stock backfill. Variant-group names are currently administrator-entered single-language strings; general interface labels are localized.

## Products & Prices worksheet
Apply migration 014_product_price_sheet.sql before using the worksheet. It adds canonical group_name to variants, backfills existing published showroom group labels and provides an atomic admin-checked price-sheet RPC. Existing IDs/history remain intact. Open Products & Prices > Product groups & price sheet. Expand a product and edit group, English size/option label, KES price, stock and exact option image URL. Add rows for new purchasable sizes; existing rows retain IDs. Other existing translations remain unchanged. New rows start with the entered label in all languages and can subsequently be translated. This is an in-app spreadsheet-style table, not an XLSX import/export workflow. No schema was applied remotely.

Catalog prices and option-tile prices are hidden. Product-page prices, totals and cart action become available after an explicit exact-option selection. Variant groups are resolved from canonical product records first. Each selected leaf retains its media, inventory ID and approved showroom education. Live database worksheet concurrency and browser verification remain outstanding.

## Compact Products & Prices editor
Apply migration 015_product_fragrance_editor.sql after 014. Product cards now collapse into a compact library; open one at a time to edit fragrance and size names alongside stock/price and per-size image upload. The existing atomic product save RPC now persists group_name and English size labels; other translations remain unchanged. The new-size form accepts an explicit fragrance. Names are not inferred from images. Existing unclassified rows require the administrator to enter the real fragrance before the storefront can show correctly named groups.

## Dispatch selection snapshots
Apply migration 016_order_selection_snapshots.sql after 015. New order lines retain product name translations, fragrance, size labels (existing trigger fields), exact option image URL and immutable option reference. Existing order lines are not backfilled with guessed historical data; their current catalog fallback may differ from original purchases. Cart display uses the selected variant image only, never a different generic bottle. Admin orders display per-option dispatch cards. Snapshot URLs do not protect against deletion of the underlying Storage object; media retention must preserve assets referenced by orders. Live SQL trigger/concurrency tests pending.
