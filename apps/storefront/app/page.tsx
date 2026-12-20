import Shop from './shop';
import type { Catalog } from '@charm/contracts';
import { variantImage } from '@charm/contracts';
export const dynamic = 'force-dynamic';
export default async function CatalogPage() {
 const origin = process.env.CHARM_LEGACY_ORIGIN;
 if (!origin) return <section><h1>Catalog connection required</h1><p>Configure CHARM_LEGACY_ORIGIN on this server to connect to the existing Charm API.</p></section>;
 let catalog: Catalog;
 try {
  const response = await fetch(new URL('/api/products?lang=en',origin),{cache:'no-store',signal:AbortSignal.timeout(10000)});
  if (!response.ok) throw new Error('catalog_unavailable');
  catalog = await response.json() as Catalog;
  if (!Array.isArray(catalog.products)) throw new Error('invalid_catalog');
 } catch { return <section><h1>Products are temporarily unavailable</h1><p>Please try again shortly.</p><a href="/">Try again</a></section>; }
 return <Shop catalog={catalog}/>;
}
