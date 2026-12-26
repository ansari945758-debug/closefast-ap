"use strict";
/* CloseFast AP core logic — same rules as app.py, tested in Node and used in browser. */
const APPROVAL_THRESHOLD = 5000;
function fingerprint(inv){return [String(inv.vendor||"").trim().toLowerCase(),String(inv.invoice_number||"").trim().toLowerCase(),Number(inv.amount||0).toFixed(2)].join("|");}
function validate(inv, existing){
  const issues=[];
  if(!String(inv.vendor||"").trim()) issues.push("Missing vendor");
  if(!String(inv.invoice_number||"").trim()) issues.push("Missing invoice number");
  if(!(Number(inv.amount)>0)) issues.push("Missing or invalid amount");
  if(!inv.due_date) issues.push("Missing due date");
  const fp=fingerprint(inv);
  if((existing||[]).some(e=>fingerprint(e)===fp)) issues.push("Possible duplicate invoice");
  return issues;
}
function routeForApproval(inv,threshold){const t=Number(threshold)>0?Number(threshold):APPROVAL_THRESHOLD;return Number(inv.amount)>=t?"controller":"finance-manager";}
function processInvoice(inv, existing, threshold){
  const issues=validate(inv, existing);
  const duplicate=issues.includes("Possible duplicate invoice");
  const status=issues.length?"needs_review":"pending_approval";
  return {...inv, amount:Number(inv.amount)||0, issues, duplicate, status,
    approver: status==="pending_approval"?routeForApproval(inv,threshold):null,
    created_at: inv.created_at||new Date().toISOString()};
}
function approve(inv){ if(inv.status!=="pending_approval") throw new Error("Only pending_approval invoices can be approved"); return {...inv,status:"approved",approved_at:new Date().toISOString()}; }
function reject(inv){ return {...inv,status:"rejected",rejected_at:new Date().toISOString()}; }
function stats(list){
  const sum=s=>list.filter(i=>i.status===s).reduce((a,i)=>a+Number(i.amount||0),0);
  return {total:list.length,pending:list.filter(i=>i.status==="pending_approval").length,
    needsReview:list.filter(i=>i.status==="needs_review").length,
    approved:list.filter(i=>i.status==="approved").length,
    duplicates:list.filter(i=>i.duplicate).length,
    duplicateAmountBlocked:list.filter(i=>i.duplicate).reduce((a,i)=>a+Number(i.amount||0),0),
    pendingAmount:sum("pending_approval"), approvedAmount:sum("approved")};
}
function toCSV(list){
  const head="vendor,invoice_number,amount,due_date,status,approver,issues";
  const esc=v=>'"'+String(v??"").replace(/"/g,'""')+'"';
  return [head,...list.map(i=>[i.vendor,i.invoice_number,i.amount,i.due_date,i.status,i.approver||"",(i.issues||[]).join("; ")].map(esc).join(","))].join("\n");
}
const api={APPROVAL_THRESHOLD,fingerprint,validate,routeForApproval,processInvoice,approve,reject,stats,toCSV};
if(typeof module!=="undefined"&&module.exports) module.exports=api;
if(typeof window!=="undefined") window.CloseFast=api;

/* --- Final-tool additions: text extraction, CSV import, accounting export --- */
function extractFromText(text){
  const t=String(text||"");
  const pick=(re)=>{const m=t.match(re);return m?m[1].trim():"";};
  const vendor=pick(/(?:vendor|supplier|from|billed by)\s*[:\-]\s*(.+)/i);
  const invoice_number=pick(/(?:invoice\s*(?:no\.?|number|#)?|inv\.?)\s*[:#\-]?\s*([A-Za-z0-9][A-Za-z0-9\-\/]*)/i);
  const amtRaw=pick(/(?:amount due|total due|grand total|total|amount)\s*[:\-]?\s*\$?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i);
  const amount=amtRaw?Number(amtRaw.replace(/,/g,"")):"";
  let due_date=pick(/(?:due date|due)\s*[:\-]?\s*([0-9]{4}-[0-9]{2}-[0-9]{2})/i);
  if(!due_date){const m=t.match(/(?:due date|due)\s*[:\-]?\s*([A-Za-z]{3,9}\s+[0-9]{1,2},?\s+[0-9]{4})/i);
    if(m){const months={january:1,february:2,march:3,april:4,may:5,june:6,july:7,august:8,september:9,october:10,november:11,december:12,jan:1,feb:2,mar:3,apr:4,jun:6,jul:7,aug:8,sep:9,sept:9,oct:10,nov:11,dec:12};
      const p=m[1].replace(",","").split(/\s+/); const mo=months[p[0].toLowerCase()];
      if(mo) due_date=p[2]+"-"+String(mo).padStart(2,"0")+"-"+String(p[1]).padStart(2,"0");}}
  return {vendor,invoice_number,amount,due_date};
}
function parseCSV(text){
  const lines=String(text||"").trim().split(/\r?\n/).filter(Boolean);
  if(lines.length<2) return [];
  const split=line=>{const out=[];let cur="",q=false;
    for(let i=0;i<line.length;i++){const c=line[i];
      if(q&&c==='"'&&line[i+1]==='"'){cur+='"';i++;}
      else if(c==='"')q=!q;
      else if(c===","&&!q){out.push(cur.trim());cur="";}
      else cur+=c;}
    out.push(cur.trim());return out;};
  const head=split(lines[0]).map(h=>h.toLowerCase());
  const idx=n=>head.indexOf(n);
  return lines.slice(1).map(line=>{const c=split(line);
    return {vendor:c[idx("vendor")]||"",invoice_number:c[idx("invoice_number")]||c[idx("invoice")]||"",
      amount:Number(String(c[idx("amount")]||"").replace(/[$,]/g,""))||"",
      due_date:c[idx("due_date")]||c[idx("due")]||""};});
}
function accountingCSV(list,format){
  const approved=list.filter(i=>i.status==="approved");
  if(format==="xero"){
    const head="ContactName,InvoiceNumber,InvoiceDate,DueDate,Total,Description";
    return [head,...approved.map(i=>[i.vendor,i.invoice_number,"",i.due_date,i.amount,"CloseFast AP approved vendor invoice"].map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(","))].join("\n");
  }
  const head="Vendor,Invoice Number,Due Date,Amount,Memo";
  return [head,...approved.map(i=>[i.vendor,i.invoice_number,i.due_date,i.amount,"CloseFast AP approved"].map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(","))].join("\n");
}
function overdue(list,today){
  const now=today||new Date().toISOString().slice(0,10);
  return list.filter(i=>i.due_date&&i.due_date<now&&i.status!=="approved"&&i.status!=="rejected");
}
Object.assign(api,{extractFromText,parseCSV,accountingCSV,overdue});

/* --- License key system (client-side gate; backend verification is the paid phase) ---
   Key format: CFAP-PRO-202712-AB12CD34  (plan, expiry YYYYMM, checksum)
   Demo plan without a key: 5 invoices, no accounting export. */
const LICENSE_SALT="closefast-ap-v1";
function licenseChecksum(payload){
  let h=5381; const s=payload+"|"+LICENSE_SALT;
  for(let i=0;i<s.length;i++) h=((h<<5)+h+s.charCodeAt(i))>>>0;
  return h.toString(16).toUpperCase().padStart(8,"0");
}
function makeLicenseKey(plan,expiryYYYYMM,serial){
  const p=String(plan||"PRO").toUpperCase();
  const s=String(serial||Math.random().toString(36).slice(2,8)).toUpperCase();
  const payload=`CFAP-${p}-${expiryYYYYMM}-${s}`;
  return payload+"-"+licenseChecksum(payload);
}
function validateLicenseKey(key,todayYYYYMM){
  const k=String(key||"").trim().toUpperCase();
  const m=k.match(/^CFAP-(PRO|TEAM)-([0-9]{6})-([A-Z0-9]{4,10})-([0-9A-F]{8})$/);
  if(!m) return {valid:false,plan:"DEMO",reason:"Invalid license key format"};
  const payload=`CFAP-${m[1]}-${m[2]}-${m[3]}`;
  if(licenseChecksum(payload)!==m[4]) return {valid:false,plan:"DEMO",reason:"Invalid license key"};
  const today=todayYYYYMM||new Date().toISOString().slice(0,7).replace("-","");
  if(m[2]<today) return {valid:false,plan:"DEMO",reason:"License expired",expires:m[2]};
  return {valid:true,plan:m[1],expires:m[2]};
}
const DEMO_INVOICE_LIMIT=5;
function canAddInvoice(list,license){ return license&&license.valid ? true : list.length<DEMO_INVOICE_LIMIT; }
function canExport(license){ return !!(license&&license.valid); }
Object.assign(api,{makeLicenseKey,validateLicenseKey,canAddInvoice,canExport,DEMO_INVOICE_LIMIT});

/* Backup / restore (customer data safety, no server) */
function backupJSON(list){return JSON.stringify({tool:"CloseFast AP",version:1,exported_at:new Date().toISOString(),invoices:list},null,2);}
function restoreJSON(text){const d=JSON.parse(text);if(!d||!Array.isArray(d.invoices))throw new Error("Invalid CloseFast AP backup file");return d.invoices;}
Object.assign(api,{backupJSON,restoreJSON});

/* v3 value additions */
function sortByDueDate(list){return [...list].sort((a,b)=>String(a.due_date||"9999").localeCompare(String(b.due_date||"9999")));}
function summaryByStatus(list){const s={};for(const i of list){s[i.status]=s[i.status]||{count:0,amount:0};s[i.status].count++;s[i.status].amount+=Number(i.amount)||0;}return s;}
function formatMoney(amount,symbol){const n=Number(amount)||0;return (symbol||"$")+n.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});}
function deleteInvoice(list,index){return list.filter((_,i)=>i!==index);}
function editInvoice(list,index,changes,threshold){
  const others=list.filter((_,i)=>i!==index);
  const merged={...list[index],...changes};
  const checked=processInvoice(merged,others,threshold);
  const out=[...list]; out[index]={...checked,created_at:list[index].created_at||checked.created_at};
  return out;
}
Object.assign(api,{sortByDueDate,summaryByStatus,formatMoney,deleteInvoice,editInvoice});

/* v4 */
function vendorTotals(list){const v={};for(const i of list){const k=i.vendor||"(missing)";v[k]=v[k]||{count:0,amount:0,approved:0};v[k].count++;v[k].amount+=Number(i.amount)||0;if(i.status==="approved")v[k].approved+=Number(i.amount)||0;}return Object.entries(v).map(([vendor,x])=>({vendor,...x})).sort((a,b)=>b.amount-a.amount);}
function dueSoon(list,days,today){const t=today?new Date(today):new Date();const limit=new Date(t.getTime()+(days||7)*86400000);
 return list.filter(i=>i.status==="pending_approval"&&i.due_date&&new Date(i.due_date)>=t&&new Date(i.due_date)<=limit);}
function duplicateAmount(list){return list.filter(i=>(i.issues||[]).some(x=>/duplicate/i.test(x))).reduce((s,i)=>s+(Number(i.amount)||0),0);}
Object.assign(api,{vendorTotals,dueSoon,duplicateAmount});
