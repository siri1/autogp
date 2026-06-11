# Document Rendering Audit - AutoGP
**Date:** 2026-05-16  
**Scope:** All document generation and serving points in AutoGP

---

## Executive Summary

AutoGP has **7 PDF generation functions** and **5+ UI components** that trigger document downloads via jsPDF's `.save()` method. All documents currently use **forced download behavior** (equivalent to `Content-Disposition: attachment`).

**Audit Status:** ✅ Complete  
**Critical Finding:** No API routes with Content-Disposition headers found; all downloads are client-side via jsPDF.

---

## 1. PDF Generation Functions (Library Layer)

### 1.1 `src/lib/quotation-invoice.ts`

| Function | Current Behavior | Document Type | Line |
|----------|------------------|---------------|------|
| `exportQuotationToPDF(quotation, language?)` | Calls `doc.save()` | Quotation PDF | 372 |
| `exportInvoiceToPDF(invoice, job?, language?)` | Calls `doc.save()` | Invoice PDF | 482 |
| `exportCustomerStatementPDF(customer, period?)` | Calls `doc.save()` | Statement PDF | 540 |

**Current Implementation:**
```typescript
export const exportQuotationToPDF = (quotation: Quotation, language?: string) => {
  const doc = new jsPDF();
  // ... document generation ...
  doc.save(`quotation-${quotation.quotationNumber}.pdf`);  // ← Forces download
};
```

**Issues:**
- `.save()` immediately triggers download
- No option to preview in browser
- No way to send to printer without downloading first
- No fallback for inline viewing

---

### 1.2 `src/lib/gate-pass.ts`

| Function | Current Behavior | Document Type | Line |
|----------|------------------|---------------|------|
| `exportGatePassToPDF(gatePass)` | Calls `doc.save()` | Gate Pass (security doc) | 124 |

**Current Implementation:**
```typescript
export const exportGatePassToPDF = (gatePass: GatePass) => {
  const doc = new jsPDF();
  // ... document generation ...
  doc.save(`gate-pass-${gatePass.gatePassNumber}.pdf`);
};
```

---

### 1.3 `src/lib/inspection-pdf.ts`

| Function | Current Behavior | Document Type | Line |
|----------|------------------|---------------|------|
| `exportInspectionPDF(inspection)` | Calls `doc.save()` | Vehicle Inspection Report | 109 |

**Current Implementation:**
```typescript
export const exportInspectionPDF = (inspection: VehicleInspection) => {
  const doc = new jsPDF();
  // ... document generation ...
  doc.save(`inspection-${inspection.inspectionNumber}.pdf`);
};
```

---

### 1.4 `src/lib/documentation-export.ts`

| Function | Current Behavior | Document Type | Line |
|----------|------------------|---------------|------|
| `exportSystemDocumentation()` | Calls `doc.save()` | System Documentation | 696 |

**Current Implementation:**
```typescript
export const exportSystemDocumentation = () => {
  const doc = new jsPDF();
  // ... document generation ...
  doc.save('automotive-workshop-system-documentation.pdf');
};
```

---

### 1.5 `src/lib/user-guide-export.ts`

| Function | Current Behavior | Document Type | Line |
|----------|------------------|---------------|------|
| `exportUserGuidePDF()` | Calls `doc.save()` | User Guide | 1323 |

**Current Implementation:**
```typescript
export const exportUserGuidePDF = () => {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  // ... document generation ...
  doc.save('autogp-user-guide.pdf');
};
```

---

## 2. Inline PDF Generation in Components

### 2.1 `src/components/PartsInventory.tsx`

**Locations:**
- Line 648: Quote PDF generation
- Line 705: Invoice PDF generation

**Current Behavior:**
```typescript
doc.save(`quotation-${quote.quoteNumber}.pdf`);     // Line 648
doc.save(`invoice-${quote.invoiceNumber || quote.quoteNumber}.pdf`);  // Line 705
```

**Issue:** Direct `.save()` calls without using exported functions.

---

### 2.2 `src/components/accounting/CustomerCurrentAccount.tsx`

**Location:** Line 334

**Current Behavior:**
```typescript
doc.save(`CurrentAccount_${profile.name.replace(/\s+/g,'_')}_${today}.pdf`);
```

**Issue:** Direct inline PDF generation with immediate download.

---

## 3. UI Components Triggering Downloads

### 3.1 `src/app/page.tsx`

**Buttons:**

| Line | Button Label | Function Called | Document |
|------|--------------|-----------------|----------|
| 356 | (not visible) | `exportUserGuidePDF()` | User Guide |
| 360 | (not visible) | `exportSystemDocumentation()` | Documentation |

**Current Implementation:**
```typescript
<Button variant="outline" onClick={exportUserGuidePDF}>
  {/* Label content */}
</Button>

<Button variant="outline" onClick={exportSystemDocumentation}>
  {/* Label content */}
</Button>
```

---

### 3.2 `src/components/QuotationsJobs.tsx`

**Button Triggers:**

| Line | Action | Function | Document |
|------|--------|----------|----------|
| 606 | Click "..." menu | `exportQuotationToPDF(quotation, language)` | Quotation |
| 440 | Invoice creation | `exportInvoiceToPDF(invoice, job, language)` | Invoice |
| 444 | Invoice creation | `exportGatePassToPDF(gatePass)` | Gate Pass |
| 803 | Invoice view action | `exportInvoiceToPDF(invoice, job, language)` | Invoice |

**Current Implementation:**
```typescript
<Button
  onClick={() => exportQuotationToPDF(quotation, language)}
  variant="outline"
  size="sm"
>
  Download Quote
</Button>

// Automatic on invoice creation:
exportInvoiceToPDF(invoice, job, language);
exportGatePassToPDF(gatePass);
```

---

### 3.3 `src/components/AppointmentBooking.tsx`

**Automatic Exports:**

| Line | Trigger | Function | Document |
|------|---------|----------|----------|
| 780 | Job card creation | `exportInvoiceToPDF(invoice, undefined, language)` | Invoice |
| 840 | Quotation sent | `exportQuotationToPDF(qt, language)` | Quotation |

**Current Implementation:**
```typescript
// In job card creation handler:
exportInvoiceToPDF(invoice, undefined, language);

// In quotation submission:
if (status === 'sent') exportQuotationToPDF(qt, language);
```

**Issue:** Automatic downloads happen without user interaction.

---

### 3.4 `src/components/WalkAroundInspection.tsx`

**Automatic Exports:**

| Line | Trigger | Function | Document |
|------|---------|----------|----------|
| 738 | Quotation creation | `exportQuotationToPDF(quotation, language)` | Quotation |
| (implicit) | Inspection completion | `exportInspectionPDF(inspection)` | Inspection Report |

**Current Implementation:**
```typescript
exportQuotationToPDF(quotation, language);  // Automatic on quotation save

// Elsewhere in component:
const handlePrintInspection = () => {
  exportInspectionPDF(inspection);  // Automatic download
};
```

---

## 4. Document Types Summary

### All Document Types Currently Generated:

| Document Type | Function | Count | Auto-Download | User Triggered |
|---|---|---|---|---|
| Quotation | `exportQuotationToPDF()` | 3+ calls | 2 | 2 |
| Invoice | `exportInvoiceToPDF()` | 3+ calls | 1 | 2 |
| Gate Pass | `exportGatePassToPDF()` | 1 call | 1 | 0 |
| Inspection Report | `exportInspectionPDF()` | 1 call | 0 | 1 |
| Customer Statement | `exportCustomerStatementPDF()` | 1 call | 0 | 1 |
| System Documentation | `exportSystemDocumentation()` | 1 call | 0 | 1 |
| User Guide | `exportUserGuidePDF()` | 1 call | 0 | 1 |

**Total Document Generation Points:** 11  
**Automatic Downloads:** 4  
**User-Triggered Downloads:** 7

---

## 5. No API Routes with Content-Disposition Headers Found

**Search Result:** ❌ No files found  
**Pattern Searched:** `Content-Disposition` headers in API routes

**Conclusion:** All document serving is **client-side only** via jsPDF. No server-side PDF generation or serving exists.

---

## 6. Implementation Plan Summary

### Phase 1: Refactor PDF Generation Functions
**Affected Files:** 5
- [ ] `src/lib/quotation-invoice.ts` — 3 functions
- [ ] `src/lib/gate-pass.ts` — 1 function
- [ ] `src/lib/inspection-pdf.ts` — 1 function
- [ ] `src/lib/documentation-export.ts` — 1 function
- [ ] `src/lib/user-guide-export.ts` — 1 function

**Changes:**
- Replace `doc.save()` with `doc.output('dataurlstring')` or similar
- Return data URL or blob instead of auto-saving
- Add `download` parameter to control behavior

### Phase 2: Update UI Components to Use window.open()
**Affected Files:** 5
- [ ] `src/app/page.tsx` — 2 buttons
- [ ] `src/components/QuotationsJobs.tsx` — 4 buttons + 2 auto-triggers
- [ ] `src/components/AppointmentBooking.tsx` — 2 auto-triggers
- [ ] `src/components/WalkAroundInspection.tsx` — 2 auto-triggers
- [ ] `src/components/PartsInventory.tsx` — 2 inline doc.save() calls
- [ ] `src/components/accounting/CustomerCurrentAccount.tsx` — 1 inline doc.save() call

**Changes:**
- Convert direct function calls to `window.open(dataUrl)`
- Add optional `?download=true` query parameter support
- Update button labels from "Download" to "View"
- Update auto-download triggers to use inline viewer first

### Phase 3: Update Labels & Icons
**Changes:**
- "Download Quote" → "View Quote" (with Eye icon)
- "Download Invoice" → "View Invoice" (with Eye icon)
- Add secondary "Download" option (with Download icon) for forced downloads
- Update Gate Pass, Inspection, and Documentation labels similarly

---

## Files to Modify (In Order)

### Step 1: Library Functions (No UI changes yet)
1. `src/lib/quotation-invoice.ts`
2. `src/lib/gate-pass.ts`
3. `src/lib/inspection-pdf.ts`
4. `src/lib/documentation-export.ts`
5. `src/lib/user-guide-export.ts`

### Step 2: Component Inline Generations
6. `src/components/PartsInventory.tsx` (refactor to use library functions)
7. `src/components/accounting/CustomerCurrentAccount.tsx` (refactor to use library functions)

### Step 3: UI Components (Update button handlers)
8. `src/app/page.tsx`
9. `src/components/QuotationsJobs.tsx`
10. `src/components/AppointmentBooking.tsx`
11. `src/components/WalkAroundInspection.tsx`

---

## Implementation Patterns

### Pattern 1: Convert `.save()` to data URL

**Before:**
```typescript
export const exportQuotationToPDF = (quotation: Quotation) => {
  const doc = new jsPDF();
  // ... build document ...
  doc.save(`quotation-${quotation.quotationNumber}.pdf`);
};
```

**After:**
```typescript
export const exportQuotationToPDF = (quotation: Quotation, download = false) => {
  const doc = new jsPDF();
  // ... build document ...
  
  if (download) {
    doc.save(`quotation-${quotation.quotationNumber}.pdf`);
  } else {
    return doc.output('dataurlstring');
  }
};
```

### Pattern 2: Update button handlers

**Before:**
```typescript
<Button onClick={() => exportQuotationToPDF(quotation)}>
  Download Quote
</Button>
```

**After:**
```typescript
<Button onClick={() => {
  const dataUrl = exportQuotationToPDF(quotation, false);
  window.open(dataUrl, '_blank');
}}>
  <Eye className="h-4 w-4 mr-2" />
  View Quote
</Button>
```

### Pattern 3: Add download option

```typescript
<div className="flex gap-2">
  <Button onClick={() => {
    const dataUrl = exportQuotationToPDF(quotation, false);
    window.open(dataUrl, '_blank');
  }} variant="outline">
    <Eye className="h-4 w-4 mr-2" />
    View
  </Button>
  
  <Button onClick={() => exportQuotationToPDF(quotation, true)} variant="outline">
    <Download className="h-4 w-4 mr-2" />
    Download
  </Button>
</div>
```

---

## Verification Checklist

After implementation, verify:

- [ ] Quotations open in new tab when "View Quote" clicked
- [ ] Quotations download when "Download" clicked
- [ ] Invoices open in new tab when "View Invoice" clicked
- [ ] Invoices download when "Download" clicked
- [ ] Gate passes open in new tab
- [ ] Inspection reports open in new tab
- [ ] Customer statements open in new tab
- [ ] System documentation opens in new tab
- [ ] User guide opens in new tab
- [ ] Auto-triggered documents (on creation) open in new tab, not forced download
- [ ] All PDF files render correctly in browser (text readable, formatting preserved)
- [ ] Print functionality works from browser viewer
- [ ] Browser-native PDF viewer controls available (zoom, rotate, etc.)

---

## Technical Notes

1. **jsPDF methods available:**
   - `doc.save(filename)` — Triggers download (current behavior)
   - `doc.output('dataurlstring')` — Returns data URL for inline viewing
   - `doc.output('blob')` — Returns Blob object
   - `doc.output('arraybuffer')` — Returns ArrayBuffer

2. **window.open() with data URLs:**
   - `window.open(dataUrl, '_blank')` opens PDF in new tab
   - Modern browsers render PDFs inline with native viewer
   - User can print, download, or save from browser controls

3. **No server changes required:**
   - All PDFs are generated client-side
   - No Content-Disposition headers to modify
   - No API routes to create or update

4. **Browser compatibility:**
   - Chrome, Firefox, Safari, Edge all support data: URLs for PDFs
   - PDF.js (embedded in all modern browsers) handles rendering
   - No additional libraries needed

---

## Summary Table

| Aspect | Current | Target |
|--------|---------|--------|
| Default Behavior | Auto-download | Inline view in browser |
| User Control | No preview before download | Full preview, then print/download |
| Button Labels | "Download Quote" | "View Quote" |
| Documents Affected | 7 types | 7 types |
| Components to Update | 4 main | 4 main |
| API Changes | None | None |
| Library Changes | Required | Required |
| UI Changes | Required | Required |

