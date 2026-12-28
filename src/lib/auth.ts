import { readJamStorage, writeJamStorage, removeJamStorage } from "@/lib/storage";
"use client";
const URL=import.meta.env.VITE_SUPABASE_URL||"";
const KEY=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY||"";
const STORE="jam-auth-v1";
export type JamSession={access_token:string;refresh_token:string;expires_at?:number;user:{id:string;email?:string}};
export function getSession():JamSession|null{if(typeof window==="undefined")return null;try{const s=JSON.parse(readJamStorage(STORE)||"null") as JamSession|null;if(!s)return null;if(s.expires_at&&s.expires_at<Date.now()/1000+30)return s;return s}catch{return null}}
export function saveSession(s:JamSession|null){if(typeof window==="undefined")return;if(s)writeJamStorage(STORE,JSON.stringify(s));else removeJamStorage(STORE);window.dispatchEvent(new Event("jam-auth-updated"))}
async function authRequest(path:string,body:unknown){if(!URL||!KEY)throw new Error("Account services are not configured yet.");const r=await fetch(URL+"/auth/v1/"+path,{method:"POST",headers:{"Content-Type":"application/json",apikey:KEY},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw new Error(d.msg||d.message||d.error_description||"Authentication failed.");return d}
export async function signUp(email:string,password:string,name:string){const d=await authRequest("signup",{email,password,data:{display_name:name}});if(d.access_token)saveSession({access_token:d.access_token,refresh_token:d.refresh_token,expires_at:d.expires_at,user:d.user});return d}
export async function signIn(email:string,password:string){const d=await authRequest("token?grant_type=password",{email,password});saveSession({access_token:d.access_token,refresh_token:d.refresh_token,expires_at:d.expires_at,user:d.user});return d}
export function signOut(){saveSession(null)}
export async function api(path:string,options:RequestInit={}){const s=await refreshSession();if(!s)throw new Error("Please sign in to continue.");const r=await fetch(URL+"/rest/v1/"+path,{...options,headers:{apikey:KEY,Authorization:"Bearer "+s.access_token,"Content-Type":"application/json",Prefer:"return=representation",...(options.headers||{})}});const d=await r.json().catch(()=>null);if(!r.ok)throw new Error(d?.message||"We couldn't load your account information.");return d}

export async function refreshSession():Promise<JamSession|null>{const s=getSession();if(!s)return null;if(!s.expires_at||s.expires_at>Date.now()/1000+60)return s;try{const d=await authRequest("token?grant_type=refresh_token",{refresh_token:s.refresh_token});const next:JamSession={access_token:d.access_token,refresh_token:d.refresh_token,expires_at:d.expires_at,user:d.user};saveSession(next);return next}catch{signOut();return null}}
