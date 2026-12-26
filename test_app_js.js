const assert=require("assert");
const C=require("./app.js");
let n=0; const t=(name,fn)=>{fn();n++;console.log("ok -",name);};
const base={vendor:"Acme Supplies",invoice_number:"INV-100",amount:1200,due_date:"2027-01-15"};
t("valid invoice pending approval",()=>{const r=C.processInvoice(base,[]);assert.equal(r.status,"pending_approval");assert.equal(r.approver,"finance-manager");});
t("missing vendor needs review",()=>{const r=C.processInvoice({...base,vendor:""},[]);assert.equal(r.status,"needs_review");assert.ok(r.issues.includes("Missing vendor"));});
t("missing amount needs review",()=>{const r=C.processInvoice({...base,amount:0},[]);assert.equal(r.status,"needs_review");});
t("duplicate detected case-insensitive",()=>{const r=C.processInvoice({...base,vendor:"ACME SUPPLIES"},[base]);assert.equal(r.duplicate,true);assert.equal(r.status,"needs_review");});
t("4999.99 routes finance-manager",()=>assert.equal(C.routeForApproval({amount:4999.99}),"finance-manager"));
t("5000 routes controller",()=>assert.equal(C.routeForApproval({amount:5000}),"controller"));
t("approve sets approved",()=>{const r=C.approve(C.processInvoice(base,[]));assert.equal(r.status,"approved");});
t("approve blocked for needs_review",()=>assert.throws(()=>C.approve(C.processInvoice({...base,vendor:""},[]))));
t("reject sets rejected",()=>assert.equal(C.reject(C.processInvoice(base,[])).status,"rejected"));
t("stats duplicate amount blocked",()=>{const list=[C.processInvoice(base,[]),C.processInvoice(base,[base])];const s=C.stats(list);assert.equal(s.duplicates,1);assert.equal(s.duplicateAmountBlocked,1200);});
t("csv export escapes quotes",()=>{const csv=C.toCSV([C.processInvoice({...base,vendor:'A "B" Co'},[])]);assert.ok(csv.includes('"A ""B"" Co"'));});
console.log(`\n${n} tests passed`);

t("extract invoice from text",()=>{const r=C.extractFromText("Vendor: Acme Supplies\nInvoice No: INV-2481\nAmount Due: $4,160.00\nDue Date: 2027-01-18");assert.equal(r.vendor,"Acme Supplies");assert.equal(r.invoice_number,"INV-2481");assert.equal(r.amount,4160);assert.equal(r.due_date,"2027-01-18");});
t("extract due date words",()=>{const r=C.extractFromText("Supplier: CloudHost\nInvoice: CH-991\nTotal: 12480\nDue: January 25, 2027");assert.equal(r.due_date,"2027-01-25");});
t("parse CSV import",()=>{const rows=C.parseCSV('vendor,invoice_number,amount,due_date\n"Acme, Inc",INV-1,"$1,200.50",2027-01-15');assert.equal(rows.length,1);assert.equal(rows[0].vendor,"Acme, Inc");assert.equal(rows[0].amount,1200.5);});
t("quickbooks export only approved",()=>{const a=C.approve(C.processInvoice(base,[]));const csv=C.accountingCSV([a,C.processInvoice({...base,invoice_number:"INV-2"},[])],"quickbooks");assert.ok(csv.includes("INV-100"));assert.ok(!csv.includes("INV-2"));});
t("xero export header",()=>{const a=C.approve(C.processInvoice(base,[]));assert.ok(C.accountingCSV([a],"xero").startsWith("ContactName,InvoiceNumber"));});
t("overdue detection",()=>{const r=C.processInvoice({...base,due_date:"2020-01-01"},[]);assert.equal(C.overdue([r],"2026-12-26").length,1);});
console.log("extra tests passed, total now",n);

t("license key valid PRO",()=>{const k=C.makeLicenseKey("PRO","202712");const r=C.validateLicenseKey(k,"202612");assert.equal(r.valid,true);assert.equal(r.plan,"PRO");});
t("license key expired rejected",()=>{const k=C.makeLicenseKey("PRO","202601");assert.equal(C.validateLicenseKey(k,"202612").valid,false);});
t("license key tampered rejected",()=>{const k=C.makeLicenseKey("PRO","202712").replace("PRO","TEAM");assert.equal(C.validateLicenseKey(k,"202612").valid,false);});
t("license key garbage rejected",()=>assert.equal(C.validateLicenseKey("hello","202612").valid,false));
t("demo limit 5 invoices",()=>{assert.equal(C.canAddInvoice([1,2,3,4],{valid:false}),true);assert.equal(C.canAddInvoice([1,2,3,4,5],{valid:false}),false);assert.equal(C.canAddInvoice([1,2,3,4,5],{valid:true}),true);});
t("export only with license",()=>{assert.equal(C.canExport({valid:false}),false);assert.equal(C.canExport({valid:true}),true);});
console.log("license tests passed, total now",n);

t("backup restore roundtrip",()=>{const list=[C.processInvoice(base,[])];const back=C.restoreJSON(C.backupJSON(list));assert.equal(back.length,1);assert.equal(back[0].invoice_number,"INV-100");});
t("restore invalid file rejected",()=>assert.throws(()=>C.restoreJSON('{"x":1}')));
console.log("backup tests passed, total now",n);

t("custom threshold routing",()=>assert.equal(C.routeForApproval({amount:3000},2500),"controller"));
t("default threshold still 5000",()=>assert.equal(C.routeForApproval({amount:3000}),"finance-manager"));
t("sort by due date",()=>{const s=C.sortByDueDate([{due_date:"2026-02-01"},{due_date:"2026-01-01"}]);assert.equal(s[0].due_date,"2026-01-01");});
t("summary by status",()=>{const s=C.summaryByStatus([{status:"approved",amount:100},{status:"approved",amount:50}]);assert.equal(s.approved.amount,150);});
t("format money",()=>assert.equal(C.formatMoney(1234.5,"£"),"£1,234.50"));
t("delete invoice",()=>assert.equal(C.deleteInvoice([1,2,3],1).length,2));
t("edit invoice rechecks duplicate",()=>{const a=C.processInvoice(base,[]);const b=C.processInvoice({...base,invoice_number:"INV-200"},[a]);
  const out=C.editInvoice([a,b],1,{invoice_number:"INV-100"});assert.equal(out[1].status,"needs_review");});
console.log("v3 tests passed, total now",n);

t("vendor totals sorted",()=>{const v=C.vendorTotals([{vendor:"A",amount:10,status:"approved"},{vendor:"B",amount:50,status:"pending_approval"}]);assert.equal(v[0].vendor,"B");});
t("due soon 7 days",()=>{const l=[{status:"pending_approval",due_date:"2026-01-05"},{status:"pending_approval",due_date:"2026-02-01"}];assert.equal(C.dueSoon(l,7,"2026-01-01").length,1);});
t("duplicate amount blocked",()=>assert.equal(C.duplicateAmount([{amount:100,issues:["Possible duplicate invoice"]},{amount:50,issues:[]}]),100));
console.log("v4 tests passed, total now",n);
