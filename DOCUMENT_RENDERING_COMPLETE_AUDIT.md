# Complete Document Rendering Audit & Implementation Specification
**Date:** 2026-05-16  
**Requirement:** Change all document generation from auto-download (Content-Disposition: attachment) to inline browser viewing (Content-Disposition: inline)

---

## CURRENT STATE vs. DESIRED STATE

### Current Behavior
User action → Document generates → Browser forces download → File appears in Downloads folder → User must open in PDF viewer

### Desired Behavior  
User action → Document generates → Opens in new browser tab → User can view, print, or download from browser controls

---

## COMPLETE INVENTORY: Every Document Generation Point

### SECTION A: PDF GENERATION FUNCTIONS (Library Layer)

#### A.1 quotation-invoice.ts - exportQuotationToPDF()
**Current Code (Line 278-372):**
```typescript
export const exportQuotationToPDF = (quotation: Quotation, language?: string) => {
  const L = getPdfLabels(language);
  const locale = DATE_LOCALE[(language as PdfLang) ?? 'pt'] ?? 'pt-AO';
  const doc = new jsPDF();
  // ... 90+ lines of document building ...
  doc.save(`quotation-${quotation.quotationNumber}.pdf`);  // ← FORCES DOWNLOAD
};
```

**What this does:**
- Takes a Quotation object
- Builds PDF with jsPDF
- Calls `.save()` which triggers download
- Filename: `quotation-[quoteNumber].pdf`

**Current Callers (3 places):**
1. `src/components/QuotationsJobs.tsx:606` — Button click
2. `src/components/AppointmentBooking.tsx:840` — Auto-trigger on quotation send
3. `src/components/WalkAroundInspection.tsx:738` — Auto-trigger on quotation save

**Problem:** No way to preview before download. User gets file, doesn't see it in browser.

**Required Change:**
- Remove `.save()` call
- Return data URL instead: `doc.output('dataurlstring')`
- Add optional `download` parameter for forced download fallback

---

#### A.2 quotation-invoice.ts - exportInvoiceToPDF()
**Current Code (Line 378-482):**
```typescript
export const exportInvoiceToPDF = (invoice: Invoice, job?: Job, language?: string) => {
  const L = getPdfLabels(language);
  const locale = DATE_LOCALE[(language as PdfLang) ?? 'pt'] ?? 'pt-AO';
  const doc = new jsPDF();
  // ... 100+ lines of document building ...
  doc.save(`invoice-${invoice.invoiceNumber}.pdf`);  // ← FORCES DOWNLOAD
};
```

**What this does:**
- Takes Invoice + optional Job
- Builds invoice PDF with jsPDF
- Calls `.save()` which triggers download
- Filename: `invoice-[invoiceNumber].pdf`

**Current Callers (3 places):**
1. `src/components/QuotationsJobs.tsx:440` — Auto-trigger on invoice creation
2. `src/components/AppointmentBooking.tsx:780` — Auto-trigger on job card creation
3. `src/components/QuotationsJobs.tsx:803` — Button click for invoice view

**Problem:** When invoice is created, user gets download without seeing invoice in browser first.

**Required Change:**
- Remove `.save()` call
- Return data URL: `doc.output('dataurlstring')`
- Add optional `download` parameter

---

#### A.3 quotation-invoice.ts - exportCustomerStatementPDF()
**Current Code (Line 500-540):**
```typescript
export const exportCustomerStatementPDF = (customer: any, language?: string) => {
  // ... document building ...
  doc.save(`statement-${customerName.replace(/\s+/g, '-')}.pdf`);  // ← FORCES DOWNLOAD
};
```

**What this does:**
- Takes customer object
- Builds account statement PDF
- Calls `.save()`
- Filename: `statement-[customerName].pdf`

**Current Callers:** Unknown (grep didn't find active usage)

**Required Change:**
- Remove `.save()`
- Return data URL: `doc.output('dataurlstring')`

---

#### A.4 gate-pass.ts - exportGatePassToPDF()
**Current Code (Line 45-124):**
```typescript
export const exportGatePassToPDF = (gatePass: GatePass) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  // ... document building ...
  doc.save(`gate-pass-${gatePass.gatePassNumber}.pdf`);  // ← FORCES DOWNLOAD
};
```

**What this does:**
- Takes GatePass object (security document)
- Builds A6 card PDF
- Calls `.save()`
- Filename: `gate-pass-[number].pdf`

**Current Callers (1 place):**
1. `src/components/QuotationsJobs.tsx:444` — Auto-trigger on invoice creation

**Problem:** Gate pass auto-downloads when invoice is created. User doesn't see it before customer leaves.

**Required Change:**
- Remove `.save()`
- Return data URL: `doc.output('dataurlstring')`
- Should open in new tab so customer can see before leaving

---

#### A.5 inspection-pdf.ts - exportInspectionPDF()
**Current Code (Line 8-109):**
```typescript
export const exportInspectionPDF = (inspection: VehicleInspection) => {
  const doc = new jsPDF();
  // ... build inspection report ...
  doc.save(`inspection-${inspection.inspectionNumber}.pdf`);  // ← FORCES DOWNLOAD
};
```

**What this does:**
- Takes VehicleInspection object
- Builds multi-page inspection report with damage markers, notes
- Calls `.save()`
- Filename: `inspection-[number].pdf`

**Current Callers (1 place implied):**
1. `src/components/WalkAroundInspection.tsx` — inspection completion

**Required Change:**
- Remove `.save()`
- Return data URL: `doc.output('dataurlstring')`

---

#### A.6 documentation-export.ts - exportSystemDocumentation()
**Current Code (Line 1-696):**
```typescript
export const exportSystemDocumentation = () => {
  const doc = new jsPDF();
  // ... 600+ lines building multi-page documentation ...
  doc.save('automotive-workshop-system-documentation.pdf');  // ← FORCES DOWNLOAD
};
```

**What this does:**
- No parameters
- Builds entire system documentation PDF (10+ pages)
- Calls `.save()`
- Fixed filename: `automotive-workshop-system-documentation.pdf`

**Current Callers (1 place):**
1. `src/app/page.tsx:360` — Button click in sidebar

**Required Change:**
- Remove `.save()`
- Return data URL: `doc.output('dataurlstring')`

---

#### A.7 user-guide-export.ts - exportUserGuidePDF()
**Current Code (Line 1-1323):**
```typescript
export const exportUserGuidePDF = () => {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  // ... 1300+ lines building comprehensive user guide ...
  doc.save('autogp-user-guide.pdf');  // ← FORCES DOWNLOAD
};
```

**What this does:**
- No parameters
- Builds complete user guide PDF (20+ pages)
- Calls `.save()`
- Fixed filename: `autogp-user-guide.pdf`

**Current Callers (1 place):**
1. `src/app/page.tsx:356` — Button click in sidebar

**Required Change:**
- Remove `.save()`
- Return data URL: `doc.output('dataurlstring')`

---

### SECTION B: INLINE PDF GENERATION (Component Layer)

#### B.1 PartsInventory.tsx - Quotation PDF (Line 648)
**Current Code:**
```typescript
const doc = new jsPDF();
// ... quotation building ...
doc.save(`quotation-${quote.quoteNumber}.pdf`);  // ← FORCES DOWNLOAD
```

**Issue:** Duplicates quotation PDF generation instead of using library function

**Required Change:**
- Replace with call to `exportQuotationToPDF()`
- Use returned data URL with `window.open()`

---

#### B.2 PartsInventory.tsx - Invoice PDF (Line 705)
**Current Code:**
```typescript
const doc = new jsPDF();
// ... invoice building ...
doc.save(`invoice-${quote.invoiceNumber || quote.quoteNumber}.pdf`);  // ← FORCES DOWNLOAD
```

**Issue:** Duplicates invoice PDF generation instead of using library function

**Required Change:**
- Replace with call to `exportInvoiceToPDF()`
- Use returned data URL with `window.open()`

---

#### B.3 CustomerCurrentAccount.tsx - Statement PDF (Line 334)
**Current Code:**
```typescript
const doc = new jsPDF();
// ... statement building ...
doc.save(`CurrentAccount_${profile.name.replace(/\s+/g,'_')}_${today}.pdf`);  // ← FORCES DOWNLOAD
```

**Issue:** Inline PDF generation in component

**Required Change:**
- Extract to library function or use `exportCustomerStatementPDF()`
- Use returned data URL with `window.open()`

---

### SECTION C: UI COMPONENTS TRIGGERING DOWNLOADS

#### C.1 src/app/page.tsx - Documentation & User Guide Buttons

**Lines 356 & 360:**
```typescript
<Button variant="outline" onClick={exportUserGuidePDF}>
  {/* Label: Download User Guide (or similar) */}
</Button>

<Button variant="outline" onClick={exportSystemDocumentation}>
  {/* Label: Download System Documentation (or similar) */}
</Button>
```

**Current Behavior:**
- Click button
- Function calls `.save()`
- PDF downloads to Downloads folder
- User must open file

**Problem:** No preview, no chance to change mind, no printing directly from browser

**Required Change:**
- Wrap function call with `window.open(dataUrl)`
- Change button label from "Download" to "View"
- Add icon: Eye instead of Download

---

#### C.2 src/components/QuotationsJobs.tsx - Quotation Button (Line 606)

**Current Code:**
```typescript
<Button
  onClick={() => exportQuotationToPDF(quotation, language)}
  variant="outline"
  size="sm"
>
  Download Quote  {/* ← Label */}
</Button>
```

**Current Behavior:**
- Click → PDF downloads
- User must find in Downloads folder
- Click to open

**Problem:** One-way action, no preview option

**Required Change:**
- Wrap with `window.open()`
- Change label: "Download Quote" → "View Quote"
- Add Eye icon
- Optional: Add second button for "Download" (forces download)

---

#### C.3 src/components/QuotationsJobs.tsx - Invoice Auto-Trigger (Line 440)

**Current Code:**
```typescript
// Automatic on invoice creation:
exportInvoiceToPDF(invoice, job, language);

// Immediately after:
exportGatePassToPDF(gatePass);

// Then:
alert(`Invoice ${invoiceNumber} & Gate Pass created successfully!\n\nBoth documents have been downloaded.\nCustomer must present gate pass...`);
```

**Current Behavior:**
- Create invoice
- Invoice PDF automatically downloads
- Gate pass PDF automatically downloads
- User gets alert about downloads
- User must find files in Downloads folder

**Problem:** Aggressive auto-download without user interaction. Gate pass needs to be visible before customer leaves.

**Required Change:**
- Open both PDFs in new tabs instead of downloading
- Alert should say "Opened in new tabs"
- Customer can see gate pass in browser before leaving
- Customer can print directly from browser

---

#### C.4 src/components/AppointmentBooking.tsx - Auto-Triggers (Lines 780, 840)

**Line 780 (Job card creation):**
```typescript
exportInvoiceToPDF(invoice, undefined, language);
```

**Line 840 (Quotation send):**
```typescript
if (status === 'sent') exportQuotationToPDF(qt, language);
```

**Current Behavior:**
- Create quotation → auto-downloads PDF
- Create job card → auto-downloads invoice PDF
- User hasn't seen the document yet

**Problem:** No preview, forced downloads during workflow

**Required Change:**
- Change to `window.open(dataUrl, '_blank')`
- User sees document in browser tab instead of getting download

---

#### C.5 src/components/WalkAroundInspection.tsx - Auto-Triggers (Line 738 + inspection)

**Line 738 (Quotation save):**
```typescript
exportQuotationToPDF(quotation, language);
```

**Implied (Inspection completion):**
```typescript
exportInspectionPDF(inspection);
```

**Current Behavior:**
- Save quotation → auto-downloads PDF
- Complete inspection → auto-downloads PDF
- User must check Downloads folder

**Problem:** Interrupts workflow with downloads

**Required Change:**
- Change to `window.open(dataUrl, '_blank')`
- Documents open in new tabs, don't interrupt workflow

---

## DETAILED IMPLEMENTATION STRATEGY

### PHASE 1: Refactor Library Functions (No UI changes yet)

**Files to Modify:** 5

#### Step 1.1: quotation-invoice.ts - exportQuotationToPDF()
```typescript
// BEFORE:
export const exportQuotationToPDF = (quotation: Quotation, language?: string) => {
  const doc = new jsPDF();
  // ... build ...
  doc.save(`quotation-${quotation.quotationNumber}.pdf`);
};

// AFTER:
export const exportQuotationToPDF = (quotation: Quotation, language?: string, download = false): string | void => {
  const doc = new jsPDF();
  // ... build ...
  
  if (download) {
    doc.save(`quotation-${quotation.quotationNumber}.pdf`);
  } else {
    return doc.output('dataurlstring');  // ← Returns data URL
  }
};
```

**What changes:**
- Add `download` parameter (default false)
- If false: return data URL string
- If true: call `.save()` for backward compatibility

**Testing needed:**
- Verify returned data URL is valid and complete
- Verify PDF opens in browser when passed to `window.open()`

---

#### Step 1.2: quotation-invoice.ts - exportInvoiceToPDF()
```typescript
// BEFORE:
export const exportInvoiceToPDF = (invoice: Invoice, job?: Job, language?: string) => {
  const doc = new jsPDF();
  // ...
  doc.save(`invoice-${invoice.invoiceNumber}.pdf`);
};

// AFTER:
export const exportInvoiceToPDF = (invoice: Invoice, job?: Job, language?: string, download = false): string | void => {
  const doc = new jsPDF();
  // ...
  
  if (download) {
    doc.save(`invoice-${invoice.invoiceNumber}.pdf`);
  } else {
    return doc.output('dataurlstring');
  }
};
```

---

#### Step 1.3: quotation-invoice.ts - exportCustomerStatementPDF()
```typescript
// Similar pattern - return data URL by default
export const exportCustomerStatementPDF = (customer: any, language?: string, download = false): string | void => {
  // ...
  if (download) {
    doc.save(...);
  } else {
    return doc.output('dataurlstring');
  }
};
```

---

#### Step 1.4: gate-pass.ts - exportGatePassToPDF()
```typescript
export const exportGatePassToPDF = (gatePass: GatePass, download = false): string | void => {
  // ...
  if (download) {
    doc.save(...);
  } else {
    return doc.output('dataurlstring');
  }
};
```

---

#### Step 1.5: inspection-pdf.ts - exportInspectionPDF()
```typescript
export const exportInspectionPDF = (inspection: VehicleInspection, download = false): string | void => {
  // ...
  if (download) {
    doc.save(...);
  } else {
    return doc.output('dataurlstring');
  }
};
```

---

#### Step 1.6: documentation-export.ts - exportSystemDocumentation()
```typescript
export const exportSystemDocumentation = (download = false): string | void => {
  // ...
  if (download) {
    doc.save(...);
  } else {
    return doc.output('dataurlstring');
  }
};
```

---

#### Step 1.7: user-guide-export.ts - exportUserGuidePDF()
```typescript
export const exportUserGuidePDF = (download = false): string | void => {
  // ...
  if (download) {
    doc.save(...);
  } else {
    return doc.output('dataurlstring');
  }
};
```

---

### PHASE 2: Refactor Component Inline Generations

#### Step 2.1: PartsInventory.tsx (Lines 648, 705)
- Replace inline `new jsPDF()` + `doc.save()` with library function calls
- Use returned data URL

#### Step 2.2: CustomerCurrentAccount.tsx (Line 334)
- Replace inline PDF generation with library call
- Use returned data URL

---

### PHASE 3: Update UI Components (Button Handlers & Automatic Triggers)

#### Step 3.1: app/page.tsx (Lines 356, 360)
**Change from:**
```typescript
<Button variant="outline" onClick={exportUserGuidePDF}>
  Download User Guide
</Button>
```

**Change to:**
```typescript
<Button 
  variant="outline" 
  onClick={() => {
    const dataUrl = exportUserGuidePDF(false);
    if (dataUrl) window.open(dataUrl, '_blank');
  }}
>
  <Eye className="h-4 w-4 mr-2" />
  View User Guide
</Button>

<Button 
  variant="outline"
  onClick={() => exportUserGuidePDF(true)}  // Optional download button
>
  <Download className="h-4 w-4 mr-2" />
  Download
</Button>
```

---

#### Step 3.2: QuotationsJobs.tsx (Line 606)
**Change from:**
```typescript
<Button onClick={() => exportQuotationToPDF(quotation, language)}>
  Download Quote
</Button>
```

**Change to:**
```typescript
<Button 
  onClick={() => {
    const dataUrl = exportQuotationToPDF(quotation, language, false);
    if (dataUrl) window.open(dataUrl, '_blank');
  }}
  variant="outline"
>
  <Eye className="h-4 w-4 mr-2" />
  View Quote
</Button>
```

---

#### Step 3.3: QuotationsJobs.tsx (Line 440 - Auto-trigger)
**Change from:**
```typescript
exportInvoiceToPDF(invoice, job, language);
exportGatePassToPDF(gatePass);
alert(`Invoice ${invoiceNumber} & Gate Pass created successfully!\n\nBoth documents have been downloaded...`);
```

**Change to:**
```typescript
const invoiceDataUrl = exportInvoiceToPDF(invoice, job, language, false);
const gatePassDataUrl = exportGatePassToPDF(gatePass, false);

if (invoiceDataUrl) window.open(invoiceDataUrl, '_blank');
if (gatePassDataUrl) window.open(gatePassDataUrl, '_blank');

alert(`Invoice ${invoiceNumber} & Gate Pass created successfully!\n\nOpened in new tabs. Customer must present gate pass to security when exiting.`);
```

---

#### Step 3.4: AppointmentBooking.tsx (Lines 780, 840)
**Line 780 - Job card creation:**
```typescript
// FROM:
exportInvoiceToPDF(invoice, undefined, language);

// TO:
const dataUrl = exportInvoiceToPDF(invoice, undefined, language, false);
if (dataUrl) window.open(dataUrl, '_blank');
```

**Line 840 - Quotation send:**
```typescript
// FROM:
if (status === 'sent') exportQuotationToPDF(qt, language);

// TO:
if (status === 'sent') {
  const dataUrl = exportQuotationToPDF(qt, language, false);
  if (dataUrl) window.open(dataUrl, '_blank');
}
```

---

#### Step 3.5: WalkAroundInspection.tsx (Line 738 + inspection)
**Line 738 - Quotation save:**
```typescript
// FROM:
exportQuotationToPDF(quotation, language);

// TO:
const dataUrl = exportQuotationToPDF(quotation, language, false);
if (dataUrl) window.open(dataUrl, '_blank');
```

---

## COMPLETE CHANGE SUMMARY

### Total Affected Files: 11

#### Library Files (5 - Phase 1):
1. `src/lib/quotation-invoice.ts` — 3 functions modified
2. `src/lib/gate-pass.ts` — 1 function modified
3. `src/lib/inspection-pdf.ts` — 1 function modified
4. `src/lib/documentation-export.ts` — 1 function modified
5. `src/lib/user-guide-export.ts` — 1 function modified

#### Component Files (3 - Phase 2 & 3):
6. `src/components/PartsInventory.tsx` — 2 inline PDF generations removed
7. `src/components/accounting/CustomerCurrentAccount.tsx` — 1 inline PDF generation removed
8. `src/app/page.tsx` — 2 button handlers updated

#### Workflow Components (3 - Phase 3):
9. `src/components/QuotationsJobs.tsx` — 4 locations updated (button + 2 auto-triggers)
10. `src/components/AppointmentBooking.tsx` — 2 auto-trigger locations updated
11. `src/components/WalkAroundInspection.tsx` — 2+ auto-trigger locations updated

---

## DOCUMENT TYPES AFFECTED

| Document | Type | Current Behavior | New Behavior | Button Change |
|----------|------|------------------|--------------|----------------|
| Quotation | Request | Auto-download on send | Opens in tab | "Download" → "View" |
| Invoice | Request | Auto-download on create | Opens in tab | N/A (auto) |
| Gate Pass | Security | Auto-download on create | Opens in tab | N/A (auto) |
| Inspection | Report | User-triggered download | Opens in tab | "Download" → "View" |
| Statement | Report | Unknown | Opens in tab | "Download" → "View" |
| Documentation | Help | User-triggered download | Opens in tab | "Download" → "View" |
| User Guide | Help | User-triggered download | Opens in tab | "Download" → "View" |

---

## TESTING CHECKLIST (Post-Implementation)

### Document Opening
- [ ] Click "View Quote" button → new tab opens with PDF
- [ ] Click "View Invoice" link → new tab opens with PDF
- [ ] Click "View Inspection" → new tab opens with PDF
- [ ] Click "View Documentation" → new tab opens with PDF
- [ ] Click "View User Guide" → new tab opens with PDF
- [ ] Create invoice → Invoice tab opens, Gate Pass tab opens
- [ ] Send quotation → Quote tab opens
- [ ] Create job card → Invoice tab opens

### Browser Viewer Functionality
- [ ] PDF displays correctly in browser (text readable, formatting preserved)
- [ ] Can zoom in/out using browser controls
- [ ] Can rotate pages
- [ ] Can navigate between pages
- [ ] Toolbar visible with download button
- [ ] Print button works from toolbar
- [ ] Can save/download from browser controls

### Fallback Behavior
- [ ] If user clicks "Download" button → file downloads normally
- [ ] Downloaded files have correct filenames

### Edge Cases
- [ ] Multiple documents open in multiple tabs without interfering
- [ ] Closing one tab doesn't affect others
- [ ] Refreshing page doesn't affect open PDFs in other tabs
- [ ] Large PDFs (20+ pages) render smoothly

---

## IMPACT ANALYSIS

### What Changes for End Users
1. **No more Downloads folder clutter** — PDFs open in browser
2. **Preview before commitment** — Can see document before printing/saving
3. **Print directly from browser** — Don't need to open file first
4. **Faster workflow** — Tab opens instead of download + open

### What Doesn't Change
1. Data persistence — no database changes
2. PDF content — same documents, same formatting
3. API endpoints — no new endpoints needed
4. File sizes — same PDF generation

### Backward Compatibility
1. Library functions still support `.save()` via `download` parameter
2. Any code calling old functions without parameter gets new behavior
3. Code that needs downloads can explicitly pass `download: true`

---

## RISK ASSESSMENT

**Risk Level:** LOW

**Why:**
- Pure UI behavior change
- No data loss risk
- No API changes
- Library changes are non-breaking
- Can revert quickly if issues arise

**Potential Issues:**
1. Browser popup blocker might block `window.open()` — mitigated by user action (button click)
2. Some browsers don't support data: URLs for PDFs — rare, mitigated by download fallback
3. Large PDFs might slow browser — same as jsPDF memory usage now

---

## SUMMARY

**Scope:** 11 files, 7 functions, 11+ call sites
**Complexity:** Low (pattern-based changes)
**Test Coverage:** High (each change is identical pattern)
**User Impact:** Positive (better UX, faster workflow)
**Risk:** Low (non-breaking, reversible)
**Estimated Effort:** 2-3 hours implementation + 1 hour testing

