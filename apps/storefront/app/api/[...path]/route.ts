import { NextRequest, NextResponse } from 'next/server';
const allowed = /^(products(?:\/\d+\/reviews)?|auth\/(?:login|register|logout|resend-verification)|me|orders(?:\/\d+)?|loyalty(?:\/redeem)?|referrals|rewards\/claim)$/;
async function forward(request: NextRequest, context: {params: Promise<{path:string[]}>}) {
 const {path}=await context.params;const route=path.join('/');
 if(!allowed.test(route) && !/^admin\/(?:summary|orders(?:\/\d+(?:\/(?:confirm|refund))?)?|customers|products)$/.test(route))return NextResponse.json({error:'not_found'},{status:404});
 if(!['GET','HEAD'].includes(request.method)){
  const origin=request.headers.get('origin');
  if(request.headers.get('sec-fetch-site')==='cross-site'||(origin&&origin!==request.nextUrl.origin))return NextResponse.json({error:'forbidden'},{status:403});
 }
 const base=process.env.SOKOGO_LEGACY_ORIGIN || process.env.CHARM_LEGACY_ORIGIN;if(!base)return NextResponse.json({error:'service_unavailable'},{status:503});
 const target=new URL(`/api/${route}${request.nextUrl.search}`,base);
 const headers=new Headers({'origin':target.origin,'content-type':'application/json'});
 const cookie=request.headers.get('cookie');if(cookie)headers.set('cookie',cookie);
 try {
 const body=['GET','HEAD'].includes(request.method)?undefined:await request.text();
 if(body && body.length>100000)return NextResponse.json({error:'request_too_large'},{status:413});
 const options:RequestInit={method:request.method,headers,cache:'no-store',redirect:'manual',signal:AbortSignal.timeout(15000)};if(body!==undefined)options.body=body;
 const response=await fetch(target,options);const output=new NextResponse(await response.arrayBuffer(),{status:response.status,headers:{'content-type':'application/json','cache-control':'no-store'}});
 for(const value of response.headers.getSetCookie())output.headers.append('set-cookie',value);
 return output;
 }catch{return NextResponse.json({error:'service_unavailable'},{status:502});}
}
export {forward as GET,forward as POST,forward as PUT,forward as PATCH};
