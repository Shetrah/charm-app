export type Language = 'en' | 'sw' | 'zh';
export interface Variant { id: number; label: string; priceKes: number; priceNowKes: number; stock: number; imageUrl: string; }
export interface Product { id: number; slug: string; name: string; description: string; category: string; imageUrl: string; promoPct: number; purchaseCount?: number; variants: Variant[]; }
export interface Catalog { products: Product[]; settings: { deliveryFeeKes: number }; demo: boolean; }
export interface CartLine { variantId: number; qty: number; }
export interface OrderRequest { lines: CartLine[]; delivery: string; requestKey: string; voucherId?: number; }
// Client display values are never accepted as authoritative checkout prices.
export function variantImage(product: Product, variant: Variant): string { return variant.imageUrl || product.imageUrl; }
export function validCartLine(value: unknown): value is CartLine {
 if (!value || typeof value !== 'object') return false;
 const line = value as Record<string, unknown>;
 return Number.isSafeInteger(line.variantId) && Number(line.variantId)>0 && Number.isInteger(line.qty) && Number(line.qty)>0 && Number(line.qty)<=50;
}
