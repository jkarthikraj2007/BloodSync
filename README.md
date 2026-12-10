# BloodSync — Blood Bank Management System

A clean, modular Blood Bank Management System web application built for standard hospital and blood bank workflows (**WAD SEE 2026 — REVA University, Bangalore**).

---

## Project Team
- **J Karthik Raj** (`R25EJ045`)
- **Ishant Preshit Lanjewar** (`R25EJ044`)
- **M Sampriyan** (`R25EJ060`)
- **Chitrashree N** (`R25EJ026`)

---

## Tech Stack
- **Backend:** Node.js (v22.5+ / v24 built-in `node:sqlite`), Express.js
- **Database:** Local SQLite (`bloodsync.db`) with pre-loaded starter seed data
- **Frontend:** Vanilla HTML5, CSS3, and Modular ES JavaScript (no build step required)

---

## Folder Structure

```text
bloodsync/
├── server.js                    # Express server entry point & route mounting
├── package.json                 # Start & seed scripts
├── auth/                        # Login screen, role switching, demo accounts
├── dashboard/                   # 4 summary cards, stock bar chart, recent activity
├── inventory/                   # 8 blood-group cards, FIFO expiry table, bag intake/discard
├── requests/                    # Hospital requests, compatibility.js, FIFO blood issue
├── donors/                      # Donor registration, search/filter, 90-day cooldown, printable pass
├── camps/                       # Donation camps, donor drive sign-ups, camp unit logging
└── shared/                      # SQLite schema, seed data, validators, SVG icons, navbar & footer
```

---

## Quick Setup & Run Instructions (Viva / Demo)

### 1. Prerequisites
- **Node.js v22.5 or newer** (tested on Node v24.15.0, which includes `node:sqlite` out of the box)

### 2. Install Dependencies
```bash
cd bloodsync
npm install
```

### 3. (Optional) Reset & Re-Seed Starter Database
The server automatically seeds `bloodsync.db` on first startup. To reset all data back to a clean starter state before a demo:
```bash
npm run seed
```

### 4. Start the Application
```bash
npm start
```
Open **`http://localhost:3000`** in your browser.

---

## Demo Login Credentials

You can use the **1-Click Quick Demo Login** buttons on the login page or enter these credentials manually:

| Role | Name | Email | Password | Permissions |
| :--- | :--- | :--- | :--- | :--- |
| **Staff / Admin** | Dr. Ananya Rao | `staff@bloodsync.org` | `staff123` | Full access: add/discard bags, approve & issue requests FIFO, schedule camps, log collected units |
| **Hospital** | Columbia Asia Desk | `hospital@bloodsync.org` | `hosp123` | Submit new blood requests, track request status, inspect stock & compatibility |
| **Donor** | Rohan Kulkarni | `donor@bloodsync.org` | `donor123` | View donor directory, print donor pass, check 90-day cooldown, register for camps |

---

## Key Clinical & Business Rules Implemented
1. **FIFO Blood Dispatch:** When Staff approves a hospital request, `requests/requests.routes.js` picks non-expired `Available` bags sorted by `expiry_date ASC` inside an atomic SQLite transaction so the oldest usable bags are issued first.
2. **ABO / Rh Compatibility (`requests/compatibility.js`):** Checks exact match first and allows safe compatible fallbacks (such as `O-` universal RBC donor in emergencies) before allowing issuance.
3. **90-Day Donor Cooldown (`shared/validators.js`):** Automatically computes days since `last_donation_date` and blocks logging a new donation for a linked donor until 90 days have passed.
4. **Expired Unit Flagging (`inventory/inventory.routes.js`):** Bags past their expiry date are excluded from usable stock counts and flagged in red so staff can discard them cleanly.
5. **Audit Trail (`activity_logs`):** Every stock addition, discard, blood issue, donor registration, and camp collection writes a timestamped log entry visible on the Dashboard.
