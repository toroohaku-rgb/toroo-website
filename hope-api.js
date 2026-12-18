// Public, restricted API key. Authorization is enforced by Supabase RLS.
export const SUPABASE_URL="https://iffjbtrccqpiyzqirhjj.supabase.co";
const KEY="sb_publishable_7u2sEP6uPCiWEIoSTvueBw_wqwUwZ3O";
export async function api(path,{method='GET',token='',body,headers={}}={}){
  const h={apikey:KEY,...headers};
  if(token) h.Authorization='Bearer '+token;
  let payload=body;
  if(body!==undefined && !(body instanceof Blob) && !(body instanceof FormData)){
    h['Content-Type']='application/json';payload=JSON.stringify(body);
  }
  const response=await fetch(SUPABASE_URL+path,{method,headers:h,body:payload,cache:'no-store'});
  const raw=await response.text();
  let data=null;try{data=raw?JSON.parse(raw):null}catch{data=raw}
  if(!response.ok){const error=new Error(data?.message||data?.msg||data?.error_description||'Үйлдэл амжилтгүй.');error.status=response.status;throw error}
  return data;
}
export function imageUrl(path){if(!/^[a-z0-9-]+\.(jpg|jpeg|png|webp)$/.test(path||''))return '';return SUPABASE_URL+'/storage/v1/object/public/hope-photos/'+encodeURIComponent(path)}
export function eq(value){return 'eq.'+encodeURIComponent(value)}
