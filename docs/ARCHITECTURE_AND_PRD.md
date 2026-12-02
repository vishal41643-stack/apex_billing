# Commercial Restaurant Billing Software (ApexBilling)
## Master Product Requirements Document (PRD) & System Architecture Specification

**Product Type:** Dedicated Restaurant POS & Commercial Billing Software  
**Explicit Exclusions:** KOT, KDS, Kitchen Workflow, Table Management, Waiter Management, Recipe-Based Inventory, Suppliers, and Loyalty CRM.  
**Version:** 2.0.0-BILLING-CORE  
**Date:** November 2026  
**Status:** Architectural Review Pending  
**Target Environment:** Windows Desktop & Local Area Network (LAN) Client-Server  
**Architecture:** Modular Monolith (Node.js/Express, TypeScript, Prisma, PostgreSQL, React, Electron)

---

## 1. Executive Summary

### 1.1 Product Vision & Core Mission
**ApexBilling** is an enterprise-grade, commercial **Restaurant Billing Software** designed specifically for Windows desktop environments. Built for small and medium-sized restaurants, cafes, quick-service counters (QSR), bakeries, and food outlets, ApexBilling is laser-focused on core billing excellence: **rapid POS item selection, 100% accurate Indian GST calculation, multi-tender payment processing, dynamic UPI QR generation, robust thermal receipt printing, cashier shift accountability, and tamper-evident audit logging.**

Unlike bloated Restaurant Management Systems (RMS) that force complex kitchen workflows and micro-gram recipe tracking onto cashiers, ApexBilling prioritizes **cashier throughput, financial accuracy, and local network reliability**.

### 1.2 The Problem with Legacy Competitors (The MARG ERP Dilemma)
In India and emerging markets, thousands of food outlets rely on legacy systems like MARG ERP for billing and accounting. While MARG is fast with keyboard shortcuts, its underlying architecture relies on **Windows SMB shared folders (`\\Server\Marg` mapped to drive `Z:`)** with FoxPro/xBase flat database files (`.dbf`/`.cdx`). This results in:
1. **Rampant Index Corruption:** Any network drop or sudden power cut on a client terminal corrupts the shared database index, halting all billing across the outlet.
2. **File Locking Bottlenecks:** Multiple cashiers concurrently generating bills face Windows SMB file-lock timeouts.
3. **Severe Security Vulnerabilities:** Granting "Everyone: Full Control" on the Windows network share leaves the business vulnerable to ransomware if even one counter PC is compromised.

ApexBilling solves this permanently with a **True Local Client-Server Model**: a central counter machine runs an authoritative Express/TypeScript backend and a PostgreSQL ACID database. Client desktop terminals communicate exclusively via REST APIs and real-time WebSockets over the local LAN. **No database files are ever exposed over the network, guaranteeing zero index corruption.**

---

## 2. Competitor Research: MARG ERP Billing Deep Dive

### 2.1 Research Methodology
Insights are drawn from publicly accessible MARG Compusoft user documentation, official multi-user setup manuals, video training materials, and user support forums regarding MARG ERP 9+ (Restaurant/Retail Edition).

### 2.2 MARG ERP Billing Workflow Deconstruction
- **POS Interface & Hotkey Navigation:** MARG’s billing screen is heavily keyboard-centric (`F2` date, `F3` item selection, `Alt+B` billing menu, `Ctrl+A` save bill). Cashiers rarely touch a mouse. Items are loaded by item code or first letters.
- **GST Calculation & Tax Engine:** MARG excels in deep Indian tax compliance. It automatically computes intra-state (CGST + SGST) and inter-state (IGST) tax breakdowns, handles composition tax rules, and prints standard tax invoices with HSN/SAC codes.
- **Cashier Permissions & Supervisor Controls:** Restricts cashier permissions (e.g., cannot delete an invoice, cannot alter prices without supervisor password).
- **Payment Handling:** Accommodates split payments (Cash + Card + Credit). Primarily relies on manual entry of card/UPI reference numbers; dynamic QR code integration is limited or requires external add-on bridges.
- **Printing Capabilities:** Prints to both dot-matrix and thermal ESC/POS printers (40-column / 80-column) using raw printer codes.
- **Multi-Terminal LAN Setup:** Weakest area. Relies on mapped network drives (`Z:\Marg`) with open file sharing. MARG officially advises upgrading to Windows Terminal Server / Remote Desktop (RDP) to avoid index corruption, requiring costly Windows Server CALs.

### 2.3 Key Lessons for ApexBilling
1. **Retain Keyboard Dominance:** Cashiers need keyboard shortcuts for every action (item lookup, quantity change, discount, payment tender selection, print).
2. **Eliminate Shared Folders:** Replace SMB sharing with local HTTP/WebSocket calls to PostgreSQL.
3. **Modernize Payment Flow:** Integrate instant dynamic UPI QR code generation right into the billing screen.
4. **Intuitive Modern UI:** Replace cryptic DOS-like screens with a clean, high-contrast Tailwind UI that is equally usable with a keyboard or a touchscreen.

---

## 3. Other Competitor Billing Comparison

| Billing Capability | MARG ERP | GOFRUGAL (ServeEasy) | Petpooja | SlickPOS | Lightspeed Restaurant | **ApexBilling (Our Solution)** |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **System Architecture** | Windows SMB File Share | Desktop Client-Server | Local Bridge + Cloud | Cloud-first (Web/Electron) | Cloud-first (iPad/Web) | **Local Client-Server (Node + PostgreSQL)** |
| **LAN Failure Resilience** | High Risk of Index Crash | Stable LAN | High (Local Bridge) | Offline Cache (Limited) | Offline Cache (Limited) | **100% Autonomous Local LAN Engine** |
| **Cashier Speed / Hotkeys**| Best-in-Class (CUI) | Moderate GUI | Moderate Touch | Good Touch | Excellent Touch | **Dual Mode: Keyboard Hotkeys + Fast Touch** |
| **Dynamic UPI QR on Bill** | Static QR / Manual Ref | Limited Add-on | Yes (Screen/Print) | Add-on | No (US-focused) | **Native Dynamic UPI Intent QR (Print & Screen)**|
| **Split & Partial Payments**| Supported | Supported | Supported | Basic | Advanced | **Full Decoupled Payment Allocation Ledger** |
| **Sequential Invoice Lock**| File Lock (Prone to crash)| SQL Sequence | Cloud Sequence | Cloud Sequence | Cloud Sequence | **ACID PostgreSQL Sequence (Zero Gaps)** |
| **Cashier Shift Reconciliation**| Basic Cash Book | Advanced Shifts | Shift Management | Basic Shift | Advanced Cash Drops | **Blind Cash Close + X/Z Reports + Variances** |
| **Supervisor PIN Overrides**| Password prompt | Role prompt | Manager PIN | Manager Passcode | Manager PIN | **Cryptographically Signed Audit Log** |
| **Hardware Receipt Engine** | Direct LPT/COM/USB | Windows Spooler | Raw ESC/POS Driver | Browser Print | Network Print | **Raw TCP Socket + USB ESC/POS + Failover** |

---

## 4. Final Functional Requirements (FRD)

```
FR-1: Authentication & User Management
  FR-1.1: Multi-role authentication: Admin, Manager, Cashier.
  FR-1.2: Argon2id password hashing with secure salt generation.
  FR-1.3: Terminal hardware registration binding terminal UUIDs to active branches.
  FR-1.4: Session tracking, failed login lockout (5 attempts), and login audit trails.

FR-2: Executive Billing Dashboard
  FR-2.1: Real-time metrics: Today's Total Gross Sales, Net Sales, Total Tax Collected.
  FR-2.2: Payment breakdown: Cash vs. UPI vs. Card totals with transaction counts.
  FR-2.3: Operational metrics: Total Invoices Issued, Cancelled Bills, Refund Amounts, Active Cashiers.

FR-3: Menu & Item Pricing Management
  FR-3.1: Hierarchical structure: Categories -> Menu Items -> Item Variants (e.g., Small, Medium, Large).
  FR-3.2: Item pricing configuration with default applicable GST tax slab (e.g., 0%, 5%, 12%, 18%).
  FR-3.3: Item search by name, shortcode, or barcode; quick category filtering.
  FR-3.4: Item availability toggle (Instantly enable/disable items without deleting them).

FR-4: High-Speed POS & Billing Interface
  FR-4.1: Unified single-screen layout: category selector, quick-search, active cart, and payment bar.
  FR-4.2: Full keyboard hotkey support (F1: Help, F2: Search, F3: Hold, F4: Resume, F8: Discount, F10: Settle).
  FR-4.3: Order Type classification tags: DINE_IN, TAKEAWAY, DELIVERY (Metadata labels for receipt/tax reporting).
  FR-4.4: Cart management: adjust quantity, price modification (manager-restricted), item-level notes.
  FR-4.5: Hold and Resume bills: park incomplete customer carts to serve the next customer in queue.

FR-5: GST & Invoice Engine
  FR-5.1: Configurable Indian GST: Regular Scheme (CGST+SGST for intra-state, IGST for inter-state) and Composition Scheme.
  FR-5.2: Item-wise HSN/SAC codes and tax calculation down to 4 decimal places with standard 2-decimal rounding.
  FR-5.3: Optional Service Charge calculation and configurable mathematical rounding (nearest Rupee).
  FR-5.4: Sequential, gap-less invoice numbering per branch and financial year (e.g., APX/26-27/0001).
  FR-5.5: Immutable invoice snapshots: Historical bills retain item names, rates, and taxes as of invoice time.

FR-6: Payment Engine & Reconciliation
  FR-6.1: Multi-tender split payment: Combine Cash, UPI, and Card on a single invoice.
  FR-6.2: Dynamic UPI QR code generation encoding exact payable amount and invoice reference.
  FR-6.3: Partial payments and customer balance tracking.
  FR-6.4: Full and partial refunds linked to original payment transactions with mandatory reason codes.
  FR-6.5: Offline manual UPI/EDC reference entry with supervisor verification.

FR-7: Customer Billing Records
  FR-7.1: Lightweight customer profile indexed by 10-digit mobile number.
  FR-7.2: Fast customer auto-complete during POS billing.
  FR-7.3: Customer billing history showing past invoices and payment statuses.

FR-8: Receipt & Document Printing
  FR-8.1: Driver-free raw ESC/POS thermal printing over direct TCP sockets (Port 9100) and USB spoolers.
  FR-8.2: Support for 80mm (3-inch) and 58mm (2-inch) thermal paper formats.
  FR-8.3: A4 full-page invoice PDF generation for corporate / B2B billing.
  FR-8.4: RJ11 Cash drawer trigger kick upon cash payment finalization.
  FR-8.5: Reprint bill tracking (watermarked "DUPLICATE COPY" with reprint counter and audit entry).

FR-9: Cash Register & Shift Management
  FR-9.1: Mandatory shift opening with cash float declaration.
  FR-9.2: Mid-shift cash movement logging (Cash-In / Pay-In and Cash-Out / Pay-Out) with reason codes.
  FR-9.3: Blind shift closing: cashier enters physical cash count without seeing system expected cash.
  FR-9.4: Shift reconciliation report (X-Report for mid-shift check, Z-Report for final shift closure).

FR-10: Supervisor Overrides & Audit System
  FR-10.1: Supervisor PIN override required for: line-item void, bill discount > threshold, bill cancel, refund.
  FR-10.2: Append-only immutable audit log: actor_id, terminal_id, action, resource, before/after state, reason.

FR-11: Sales & Tax Reports
  FR-11.1: Daily, weekly, monthly, and custom date-range sales reports.
  FR-11.2: Item-wise and category-wise sales volume and revenue breakdown.
  FR-11.3: Payment method reconciliation (Cash, UPI, Card collection vs. system expectations).
  FR-11.4: Cashier-wise collection summary and discount audit report.
  FR-11.5: GSTR-1-ready tax summary (B2B, B2C Large, B2C Small, HSN Summary) exportable to CSV/Excel.

FR-12: Multi-Computer LAN Sync & Central Server
  FR-12.1: Authoritative central server architecture with automatic mDNS network service discovery.
  FR-12.2: Real-time Socket.IO broadcasts for menu price updates and invoice locks across counter terminals.
  FR-12.3: Reconnection logic with zero data loss or duplicate invoice generation during LAN drops.

FR-13: Database Backup, Restoration & Health
  FR-13.1: Automated daily scheduled PostgreSQL database backups (`pg_dump`).
  FR-13.2: One-click manual backup and verified restoration wizard from Admin settings.

FR-14: Commercial Deployment & Licensing
  FR-14.1: Windows desktop installer (.exe/.msi) bundling Electron and background service configuration.
  FR-14.2: First-launch onboarding wizard (Restaurant name, GSTIN, branch setup, counter terminal naming).
  FR-14.3: Software license key activation and graceful offline license validation.
```

---

## 5. Non-Functional Requirements (NFR)

1. **Sub-second Response Times:**
   - Cashier menu search: $\le 30\text{ ms}$ across 2,000 items.
   - Invoice calculation & creation: $\le 200\text{ ms}$.
   - Thermal receipt printing trigger: $\le 400\text{ ms}$ upon payment confirmation.
2. **Local Network Survivability:**
   - 100% of billing, payments, shifts, printing, and reports must function seamlessly when external internet is down, provided the local LAN and server PC are running.
3. **Financial Precision:**
   - Strict use of PostgreSQL `NUMERIC(14, 4)` for all prices, tax calculations, discounts, and payments.
   - Zero rounding errors:
     $$\text{Line Tax} = \text{round}\left( (\text{Qty} \times \text{Rate} - \text{Discount}) \times \frac{\text{Tax Rate}}{100}, 2 \right)$$
4. **Security & Electron Sandbox:**
   - Context isolation enabled, Node integration disabled in renderer, secure preload IPC bridge with strict message whitelisting.
   - Passwords hashed with **Argon2id**.
5. **Data Protection & Concurrency:**
   - Pessimistic/Optimistic database transactions ensuring two cashiers never get assigned the same sequential invoice number.
   - Immutable audit logs; no hard deletions of financial records.

---

## 6. User Roles and Permissions Matrix

| Module / Operation | Permission Key | Admin (Owner) | Manager (Supervisor) | Cashier (Operator) |
| :--- | :--- | :---: | :---: | :---: |
| **Menu Management** | `menu:view` | ✅ | ✅ | ✅ |
| | `menu:edit_prices` | ✅ | ✅ | ❌ |
| | `menu:toggle_availability` | ✅ | ✅ | ✅ |
| **POS & Billing** | `pos:create_invoice` | ✅ | ✅ | ✅ |
| | `pos:hold_resume` | ✅ | ✅ | ✅ |
| | `pos:apply_discount` | ✅ (Unlimited) | ✅ (Up to 25%) | ❌ (Supervisor PIN) |
| | `pos:cancel_invoice` | ✅ | ✅ | ❌ (Supervisor PIN) |
| | `pos:price_override` | ✅ | ✅ | ❌ (Supervisor PIN) |
| **Payments & Refunds** | `payment:collect` | ✅ | ✅ | ✅ |
| | `payment:refund` | ✅ | ✅ | ❌ (Supervisor PIN) |
| **Printing** | `print:receipt` | ✅ | ✅ | ✅ |
| | `print:reprint_duplicate`| ✅ | ✅ | ✅ (Audited) |
| **Cash Register & Shifts**| `shift:open_close` | ✅ | ✅ | ✅ (Own Shift) |
| | `shift:petty_cash` | ✅ | ✅ | ✅ (Audited) |
| | `shift:view_expected_cash`| ✅ | ✅ | ❌ (Blind Close) |
| **Reports & Audits** | `reports:daily_sales` | ✅ | ✅ | ✅ (Own Summary) |
| | `reports:gst_financials` | ✅ | ✅ | ❌ |
| | `reports:audit_logs` | ✅ | ❌ | ❌ |
| **System & Setup** | `settings:system_config` | ✅ | ❌ | ❌ |
| | `backup:create_restore` | ✅ | ❌ | ❌ |

---

## 7. Complete Billing Software Module List

1. **Authentication & Session Module:** User login/logout, password management, Argon2id hashing, terminal registration.
2. **Dashboard Module:** Real-time billing metrics, daily revenue, payment mode breakdowns, active cashier status.
3. **Menu & Pricing Module:** Categories, items, variants, tax rates, search index, item enable/disable toggles.
4. **POS & Billing Engine:** Cart operations, keyboard shortcuts, order types (Dine-in, Takeaway, Delivery labels), hold/resume bills.
5. **GST & Invoicing Module:** Indian GST tax calculations, sequential number series generation, HSN summary, round-offs.
6. **Payment Engine:** Multi-tender split settlement, dynamic UPI QR generator, card reference tracking, partial payments, refunds.
7. **Customer Records Module:** Mobile-indexed profiles, fast checkout auto-fill, customer billing history.
8. **Receipt & Printing Engine:** Direct raw ESC/POS thermal printing (80mm/58mm), A4 PDF generation, cash drawer kick, reprint controls.
9. **Cash Register & Shift Module:** Cash float declaration, petty cash pay-in/out, blind closing, X/Z report reconciliation.
10. **Supervisor Override & Audit Module:** Manager PIN verification modal, cryptographic action tokens, tamper-evident audit logs.
11. **Reports & Analytics Module:** Daily sales, payment reconciliation, cashier productivity, GSTR-1 ready export.
12. **Multi-Computer LAN Sync Module:** Express REST APIs, Socket.IO real-time event pipeline, automatic terminal discovery.
13. **Backup & Recovery Module:** Automated scheduled PostgreSQL backups, manual one-click backup/restore utility.
14. **Licensing & Onboarding Module:** First-launch configuration wizard, hardware-bound license activation.

---

## 8. Main Billing Workflows

```
                           CASHIER BILLING WORKFLOW
                           
    [Cashier Login & Open Shift] ---> [Declare Opening Cash Float (e.g. ₹2,000)]
                                                  |
                                                  v
                                      [POS Screen Ready (Hotkeys / Touch)]
                                                  |
                    +-----------------------------+-----------------------------+
                    |                                                           |
          [Dine-In Billing]                     [Takeaway / QSR Billing]    [Delivery Label]
                    |                                                           |
                    +-----------------------------+-----------------------------+
                                                  |
                                                  v
                                     [Select Items / Search / Barcode]
                                     [Add Variants, Notes & Discounts]
                                                  |
                                                  v
                                         [Click / Press "Settle" (F10)]
                                                  |
                                                  v
                                        [Choose Payment Tender]
                                                  |
                   +------------------------------+------------------------------+
                   |                                                             |
             [Cash Payment]                                             [Dynamic UPI QR]
                   |                                                             |
       [Enter Tendered Amount]                                       [Customer Scans Screen/Print]
       [Display Exact Change]                                        [Cashier Confirms UTR / Ref]
                   |                                                             |
                   +------------------------------+------------------------------+
                                                  |
                                                  v
                                    [Execute Database Transaction]
                                     * Save Invoice with Unique Number
                                     * Insert Payment & Allocation Record
                                     * Update Cash Shift Balance
                                     * Mark Invoice as PAID
                                                  |
                                                  v
                                   [Thermal Printer Direct ESC/POS]
                                     * Print 80mm/58mm Tax Invoice
                                     * Kick Open Cash Drawer (if Cash)
```

---

## 9. MVP vs. Future Features (MoSCoW)

### Must Have (MVP - v1.0)
- Single-installer Windows Desktop application (Server & Client modes).
- Full keyboard shortcut POS billing + responsive touch UI.
- Indian GST Engine (CGST/SGST/IGST, regular & composition schemes, round-off, sequential numbering).
- Multi-tender payments: Cash, dynamic UPI QR code generator, Card (manual reference), and split payments.
- ESC/POS thermal receipt printing (80mm & 58mm) over network TCP and USB, with cash drawer kick.
- Customer lookup by phone number.
- Cash register shift management with opening float, blind close, and Z-Reports.
- Supervisor PIN overrides for discounts, voids, and cancellations with audit logs.
- Daily sales and payment reconciliation reports (screen + PDF/CSV export).
- Multi-computer LAN client-server support with PostgreSQL.
- Automated daily database backup and manual restore tool.

### Should Have (v1.1)
- A4 full-page invoice PDF generation for corporate / catering clients.
- Automated customer invoice dispatch via WhatsApp Web / SMS API integration.
- Direct hardware integration with Pine Labs / Paytm POS EDC card machines via local serial/TCP connection.
- GSTR-1 JSON direct export for tax filing.

### Could Have (v1.2)
- Cloud telemetry dashboard: read-only web view for restaurant owners to check sales remotely from a smartphone.
- Barcode scanner rapid item addition for retail/bakery counters.

### Won't Have (Strictly Excluded)
- Kitchen Order Tickets (KOT) or Kitchen Display Systems (KDS).
- Table layout visual maps, waiter assignment, or seat tracking.
- Recipe-based inventory, raw-material deduction, or purchase orders.
- Customer loyalty point schemes or marketing campaign engines.

---

## 10. Recommended System Architecture

```
+---------------------------------------------------------------------------------------------------+
|                                 APEXBILLING DESKTOP CLIENT (ELECTRON)                             |
|                                                                                                   |
|  +---------------------------------------------------------------------------------------------+  |
|  |                             RENDERER PROCESS (REACT 19 + TAILWIND)                          |  |
|  |                                                                                             |  |
|  |   [POS Billing Screen]    [Shift Register]    [Reports & Invoices]    [Menu Config Admin]   |  |
|  |                                                                                             |  |
|  |   +--------------------------+  +---------------------------+  +--------------------------+ |  |
|  |   |  Zustand POS Cart Store  |  | TanStack Query Cache      |  | React Hook Form + Zod    | |  |
|  |   +--------------------------+  +---------------------------+  +--------------------------+ |  |
|  +----------------------------------------------+----------------------------------------------+  |
|                                                 | ContextBridge IPC                               |
|  +----------------------------------------------v----------------------------------------------+  |
|  |                                    SECURE PRELOAD SCRIPT                                    |  |
|  |   (Context Isolation: ON, Node Integration: OFF, Whitelisted IPC APIs: print, drawer, scale)|  |
|  +----------------------------------------------+----------------------------------------------+  |
+-------------------------------------------------|-------------------------------------------------+
                                                  | Local LAN (HTTP REST + Socket.IO)
+-------------------------------------------------v-------------------------------------------------+
|                                 CENTRAL RESTAURANT SERVER DAEMON                                  |
|                                                                                                   |
|  +---------------------------------------------------------------------------------------------+  |
|  |                              EXPRESS.JS HTTP & WEBSOCKET ENGINE                             |  |
|  |                                                                                             |  |
|  |   +--------------------+  +----------------------+  +--------------------+  +------------+  |  |
|  |   | Helmet / CORS / Rate| | Auth & RBAC (Argon2id|  | Zod Request Valid- | | Socket.IO  |  |  |
|  |   | Context Middleware |  | & JWT Verification)  |  | ation Middleware   | | Dispatcher |  |  |
|  |   +--------------------+  +----------------------+  +--------------------+  +------------+  |  |
|  +----------------------------------------------+----------------------------------------------+  |
|                                                 | Service Layer Invocations                       |
|  +----------------------------------------------v----------------------------------------------+  |
|  |                                   CORE BILLING SERVICES                                     |  |
|  |                                                                                             |  |
|  |   [Billing Service]       [Payment Service]       [Invoice Service]       [Shift Service]   |  |
|  |   [Menu Service]          [Printing Service]      [Report Service]        [Audit Service]   |  |
|  +----------------------------------------------+----------------------------------------------+  |
|                                                 | Prisma Client (ACID Transactions)               |
|  +----------------------------------------------v----------------------------------------------+  |
|  |                                 POSTGRESQL 16 DATABASE                                      |  |
|  |   * Strict NUMERIC Precision    * Sequential Invoice Locks    * Immutable Snapshots         |  |
|  +---------------------------------------------------------------------------------------------+  |
+---------------------------------------------------------------------------------------------------+
```

---

## 11. Multi-Computer LAN Architecture

```
                          LOCAL AREA NETWORK (LAN) DEPLOYMENT
                          
                                   [ROUTER / LAN SWITCH]
                             (Subnet: 192.168.1.0/24, DHCP/Static)
                                            |
         +----------------------------------+----------------------------------+
         |                                                                     |
         v                                                                     v
+-------------------------------+                               +-------------------------------+
| SERVER PC (Main Counter)      |                               | CLIENT PC (Secondary Counter) |
| 192.168.1.100                 |                               | 192.168.1.101                 |
|                               |                               |                               |
| * PostgreSQL 16 Database      |                               | * Electron Billing Client     |
| * Node.js / Express Backend   |                               | * Fast Cashier Interface      |
| * Socket.IO LAN Server        |                               | * Connects to 192.168.1.100   |
| * Electron Billing Client     |                               | * USB Thermal Printer 2       |
| * USB Thermal Printer 1       |                               +-------------------------------+
| * RJ11 Cash Drawer 1          |
+-------------------------------+
         |
         +----------------------------------+
         |                                  |
         v                                  v
+-------------------------------+  +-------------------------------+
| NETWORK THERMAL PRINTER 1     |  | NETWORK THERMAL PRINTER 2     |
| (Counter 1 Receipt)           |  | (Counter 2 Receipt)           |
| 192.168.1.150:9100            |  | 192.168.1.151:9100            |
| ESC/POS Raw Socket            |  | ESC/POS Raw Socket            |
+-------------------------------+  +-------------------------------+
```

### Network Failure Scenarios & Mitigations
1. **Internet Available, LAN Available:** Full normal operation.
2. **Internet Unavailable, LAN Available:** **100% Core Operation Continues.** All billing, cash/card/manual UPI payments, shift reports, and printing operate with zero degradation.
3. **Internet & LAN Unavailable (Network Switch Failure):** The Server PC (Counter 1) continues billing without disruption because its backend and database run locally. Client PC (Counter 2) pauses and displays a reconnection screen.
4. **Central Server Unavailable:** Client terminals show a clear "Server Unreachable" notice with automatic reconnect attempts every 3 seconds.
5. **Database Unavailable:** Backend returns HTTP 503 with friendly UI notification; no duplicate or corrupted invoices can be created.

---

## 12. Authentication and Security Architecture

### 12.1 Password Security Evaluation
- **Evaluation:** Argon2id is selected over bcrypt because it provides configurable memory-hardness ($64\text{ MB}$ RAM cost), effectively defeating GPU/ASIC brute-force cracking attempts.
- **Parameters:** Memory cost: $65,536\text{ KiB}$, Time cost: $3\text{ iterations}$, Parallelism: $4$.

### 12.2 Token & Session Strategy
- **Access Tokens:** Short-lived JWTs (15 minutes) carrying `userId`, `role`, and permissions.
- **Refresh Tokens:** High-entropy 256-bit random tokens (7 days). Stored in the database strictly as **SHA-256 hashes**.
- **Terminal Binding:** Each client registers its unique hardware MAC/UUID. Unregistered devices on the Wi-Fi cannot access the billing API.
- **Supervisor Overrides:** High-risk actions (discounts > 10%, bill cancellation, refunds) trigger a manager PIN modal that generates an audited supervisor approval token.

---

## 13. Payment Architecture

```
   [Cashier Clicks "Settle Bill"] ---> [Backend Generates Invoice Snapshot]
                                                    |
                   +--------------------------------+--------------------------------+
                   |                                                                 |
           [Cash Settlement]                                                [Dynamic UPI Payment]
                   |                                                                 |
       [Input Cash Tendered]                                            [Backend Generates Dynamic UPI]
       [Calculate Exact Change]                                        (upi://pay?pa=...&am=...&tr=...)
                   |                                                                 |
                   |                                                    [Display Dynamic QR on Screen]
                   |                                                                 |
                   |                                                 +---------------+---------------+
                   |                                                 |                               |
                   |                                       [Automated Gateway]             [Manual UPI Match]
                   |                                     (Razorpay/Cashfree Webhook)    (Cashier Confirms Txn Ref)
                   |                                                 |                               |
                   +-------------------------------------------------+-------------------------------+
                                                     |
                                                     v
                                       [Execute Payment Transaction]
                                        * Insert Payment Record
                                        * Insert Payment Allocation
                                        * Update Invoice Status -> PAID
                                        * Kick Cash Drawer (if Cash)
                                        * Dispatch Print Receipt Job
```

### Payment Gateway Provider Evaluation
- **Selected Online Webhook Gateway:** **Razorpay / Cashfree**. Both support clean dynamic UPI intent generation and robust webhook signature verification.
- **Offline / Local Fallback:** When internet is down, the system uses **Manual UPI Verification**: the dynamic QR code encodes the merchant VPA and exact bill amount. The customer pays on their smartphone, and the cashier verifies the transaction on the customer's phone and inputs the last 4 digits of the UTR into ApexBilling.

---

## 14. Database Domain Map (8 Dedicated Domains)

Unlike an RMS with 17+ domains, ApexBilling isolates **8 clean, robust billing domains**:

1. **Organization & Access Domain:**
   - `Restaurant`, `Branch`, `User`, `Role`, `Permission`, `RolePermission`, `UserRole`, `Terminal`, `Session`.
2. **Menu & Pricing Domain:**
   - `MenuCategory`, `MenuItem`, `ItemVariant`, `TaxConfiguration`.
3. **Customer Domain:**
   - `Customer`, `CustomerBillingAddress`.
4. **Billing & Invoicing Domain:**
   - `Invoice`, `InvoiceLineItem`, `InvoiceTaxBreakdown`, `InvoiceSequenceNumber`, `HeldBill`.
5. **Payment & Settlement Domain:**
   - `Payment`, `InvoicePaymentAllocation`, `RefundRecord`, `PaymentGatewayEvent`.
6. **Cash Register & Shift Domain:**
   - `CashShift`, `CashMovement` (Pay-in/Pay-out), `ShiftReconciliationReport`.
7. **Audit & Overrides Domain:**
   - `AuditLog`, `SupervisorOverrideRecord`.
8. **System Settings & Idempotency Domain:**
   - `SystemSetting`, `BranchSetting`, `IdempotencyRecord`, `BackupLog`.

---

## 15. Initial Conceptual Entity-Relationship Diagram

```mermaid
erDiagram
    RESTAURANT ||--|{ BRANCH : owns
    BRANCH ||--|{ TERMINAL : registers
    BRANCH ||--|{ USER : employs
    USER ||--|{ ROLE : assigned
    ROLE ||--|{ ROLE_PERMISSION : contains
    PERMISSION ||--|{ ROLE_PERMISSION : grants
    
    BRANCH ||--|{ MENU_CATEGORY : organizes
    MENU_CATEGORY ||--|{ MENU_ITEM : contains
    MENU_ITEM ||--|{ ITEM_VARIANT : offers
    TAX_CONFIGURATION ||--|{ MENU_ITEM : applies_to
    
    BRANCH ||--|{ CUSTOMER : records
    CUSTOMER ||--o{ INVOICE : billed_to
    
    BRANCH ||--|{ INVOICE : generates
    USER ||--|{ INVOICE : creates
    TERMINAL ||--|{ INVOICE : punches
    INVOICE ||--|{ INVOICE_LINE_ITEM : includes
    INVOICE ||--|{ INVOICE_TAX_BREAKDOWN : details
    
    INVOICE ||--|{ INVOICE_PAYMENT_ALLOCATION : settles_with
    PAYMENT ||--|{ INVOICE_PAYMENT_ALLOCATION : allocates_to
    BRANCH ||--|{ PAYMENT : receives
    USER ||--|{ PAYMENT : accepts
    
    PAYMENT ||--o{ REFUND_RECORD : refunds
    
    BRANCH ||--|{ CASH_SHIFT : operates
    USER ||--|{ CASH_SHIFT : conducts
    CASH_SHIFT ||--|{ CASH_MOVEMENT : logs
    CASH_SHIFT ||--o{ INVOICE : associates
    
    BRANCH ||--|{ AUDIT_LOG : tracks
    USER ||--|{ AUDIT_LOG : executes
```

---

## 16. Technical Risks & Engineering Challenges

| Risk / Failure Mode | Severity | Probability | Impact Description | Engineering Mitigation Strategy |
| :--- | :---: | :---: | :--- | :--- |
| **1. Duplicate Invoice Numbering on LAN** | CRITICAL | MEDIUM | Two cashiers finalize bills at the same second, resulting in duplicate invoice numbers. | Enforce database-level sequential locking (`SELECT FOR UPDATE` on `InvoiceSequenceNumber`) inside an ACID transaction. |
| **2. Sudden Server Power Outage** | HIGH | HIGH | Inverter failure causes server PC crash mid-bill. | PostgreSQL Write-Ahead Logging (WAL) guarantees zero database corruption. Transactions rollback cleanly; uncommitted carts can be restored from client cache. |
| **3. Thermal Printer Disconnect / Paper Jam** | HIGH | MEDIUM | Cashier settles bill, but printer is out of paper. | Print failure does **not** roll back the financial invoice. The UI displays a persistent "Print Failed - Click to Retry" banner with duplicate reprint controls. |
| **4. 1-Paisa GST Rounding Discrepancies** | HIGH | LOW | Sum of line taxes differs from invoice aggregate tax by ₹0.01, failing GST tax audits. | Enforce standard tax formula: calculate tax per line item at 4 decimal places, round to 2 decimals, and sum up. Store all values as `NUMERIC(14, 4)`. |
| **5. Rogue Wi-Fi Device Access** | MEDIUM | MEDIUM | Unauthorized customer laptop on restaurant Wi-Fi attempts to call billing APIs. | Enforce terminal registration tokens and strict IP/MAC whitelisting in Express middleware. |

---

## 17. Incremental Development Roadmap

```
[Phase 1: Research, PRD & Architecture Sign-Off (Current Task)]
       |
       v
[Phase 2: Database Design & Prisma Schema (Constraints, Indexes, Migrations)]
       |
       v
[Phase 3: Project Foundation (Electron Forge, Express, TypeScript, PostgreSQL)]
       |
       v
[Phase 4: Authentication, RBAC, Terminal Binding & Audit System]
       |
       v
[Phase 5: Menu Catalog & Pricing Management]
       |
       v
[Phase 6: High-Speed POS Billing Screen & Cart Engine (Keyboard Hotkeys)]
       |
       v
[Phase 7: GST Calculation Engine & Sequential Invoicing]
       |
       v
[Phase 8: Multi-Tender Payments & Dynamic UPI QR Integration]
       |
       v
[Phase 9: ESC/POS Thermal Printing & Document Generation]
       |
       v
[Phase 10: Cash Register Shifts, Blind Closing & Z-Reports]
       |
       v
[Phase 11: Multi-Computer LAN Sync, Discovery & Reconnection]
       |
       v
[Phase 12: Automated Testing, Hardening, Windows Installer & Pilot Packaging]
```

---

## 18. Comprehensive Testing Strategy

### Testing Pyramid:
1. **Unit Tests (Vitest):**
   - Precise GST calculation (CGST/SGST/IGST, rounding, discount applications).
   - Dynamic UPI intent string formatting.
   - Shift balance mathematical formula verification.
2. **Integration Tests (Supertest + PostgreSQL):**
   - Concurrent invoice generation across multiple terminal sessions (verifying zero duplicate numbers).
   - Split payment allocation ledger balances.
   - Supervisor PIN override validation.
   - Blind shift closing discrepancy computations.
3. **End-to-End System Tests (Playwright):**
   - Complete cashier flow: Login $\to$ Open Shift $\to$ Add Items via Hotkeys $\to$ Apply Discount $\to$ Settle with Cash/UPI $\to$ Verify Receipt Output $\to$ Close Shift.
4. **LAN Concurrency & Stress Tests (k6):**
   - Simulating 20 concurrent cashier terminals hitting the billing API simultaneously to verify sub-50ms latency and zero transaction deadlocks.
