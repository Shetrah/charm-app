import * as SecureStore from 'expo-secure-store';
import type {CartLine} from '@sokogo/contracts';
import {validCartLine} from '@sokogo/contracts';
export async function readCart():Promise<CartLine[]>{try{const value=JSON.parse(await SecureStore.getItemAsync('charm_cart')||'[]');return Array.isArray(value)?value.filter(validCartLine):[];}catch{return [];}}
export async function writeCart(lines:CartLine[]){await SecureStore.setItemAsync('charm_cart',JSON.stringify(lines));}
export async function addToCart(id:number){const cart=await readCart();const found=cart.find(c=>c.variantId===id);if(found)found.qty=Math.min(50,found.qty+1);else cart.push({variantId:id,qty:1});await writeCart(cart);}
