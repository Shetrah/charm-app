import type { ReactNode } from 'react';
import './style.css';
export const metadata = { title: 'Charm | Everyday care', description: 'Explore Charm products and available variants.' };
export default function Layout({children}:{children:ReactNode}) { return <html lang="en"><body><header><a href="/">CHARM</a><span>Everyday care</span></header><main>{children}</main></body></html>; }
