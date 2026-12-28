import { notFound } from "next/navigation";
import { getCatalog } from "@/lib/catalog";
import { ProductDetail } from "@/components/product-detail";

export async function generateStaticParams() {
  try { const data=await getCatalog(); return data.products.map((product)=>({slug:product.slug})); }
  catch { return []; }
}

export default async function ProductPage({params}:{params:Promise<{slug:string}>}) {
 const {slug}=await params;
 let product=null; let images:{url:string;alt:string}[]=[];
 try {
  const data=await getCatalog();
  product=data.products.find((item)=>item.slug===slug)||null;
  if(product) {
   const base=process.env.NEXT_PUBLIC_SUPABASE_URL;
   const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
   if(base&&key){
    const response=await fetch(`${base}/rest/v1/product_images?select=external_url,alt_text,is_primary,sort_order&product_id=eq.${product.id}&order=is_primary.desc,sort_order.asc`,{headers:{apikey:key,Authorization:`Bearer ${key}`},cache:"force-cache"});
    if(response.ok){const rows=await response.json() as {external_url:string|null;alt_text:string|null}[];images=rows.filter(row=>row.external_url).map(row=>({url:row.external_url as string,alt:row.alt_text||product!.name}));}
   }
  }
 } catch { product=null; }
 if(!product) notFound();
 return <ProductDetail product={product} images={images}/>;
}
