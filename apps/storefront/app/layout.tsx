import type { ReactNode } from 'react';
import './style.css';
export const metadata = { title: 'Sokogo | Marketplace', description: 'Explore products and available variants on Sokogo Marketplace.' };
export default function Layout({children}:{children:ReactNode}) { return <html lang="en"><body><header><a href="/">SOKOGO</a><span>Marketplace</span></header><main>{children}</main></body></html>; }
