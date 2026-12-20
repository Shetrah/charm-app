import {createClient} from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
const url=process.env.EXPO_PUBLIC_SUPABASE_URL;
const key=process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
export const auth=url&&key?createClient(url,key,{auth:{storage:{getItem:SecureStore.getItemAsync,setItem:SecureStore.setItemAsync,removeItem:SecureStore.deleteItemAsync},autoRefreshToken:true,persistSession:true,detectSessionInUrl:false}}):null;
export async function api(path:string,method='GET',body?:unknown){const origin=process.env.EXPO_PUBLIC_API_ORIGIN;if(!origin)throw new Error('Configure EXPO_PUBLIC_API_ORIGIN');const session=auth?(await auth.auth.getSession()).data.session:null;const r=await fetch(`${origin}/api/${path}`,{method,headers:{'Content-Type':'application/json',...(session?{Authorization:`Bearer ${session.access_token}`}:{})},...(body?{body:JSON.stringify(body)}:{})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Request failed');return d;}
