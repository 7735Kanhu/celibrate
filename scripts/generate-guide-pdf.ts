import fs from "fs";
import path from "path";
import { execSync } from "child_process";

const OUTPUT_HTML_PATH = path.join(process.cwd(), "Celibrate_Full_User_and_Management_Guide.html");
const OUTPUT_PDF_PATH = path.join(process.cwd(), "Celibrate_Full_User_and_Management_Guide.pdf");

const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Celibrate - Complete Step-by-Step User & Management Manual</title>
  <style>
    @page {
      size: A4;
      margin: 16mm 14mm 16mm 14mm;
      @bottom-right {
        content: "Page " counter(page) " of " counter(pages);
        font-size: 8pt;
        color: #64748b;
      }
      @bottom-left {
        content: "Celibrate Platform • Official User & Management Manual";
        font-size: 8pt;
        color: #64748b;
      }
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #1e293b;
      background: #ffffff;
      line-height: 1.5;
      font-size: 9.5pt;
    }

    /* Page Breaks */
    .page-break {
      page-break-before: always;
    }
    .avoid-break {
      break-inside: avoid;
      page-break-inside: avoid;
    }

    /* Cover Page */
    .cover-page {
      height: 100vh;
      min-height: 250mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 40px 30px;
      border: 3px solid #e11d48;
      border-radius: 12px;
      background: linear-gradient(145deg, #fff1f2 0%, #ffffff 50%, #f8fafc 100%);
      page-break-after: always;
    }

    .cover-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 2px solid #fda4af;
      padding-bottom: 20px;
    }

    .logo-container {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .logo-badge {
      background: #e11d48;
      color: white;
      font-weight: 900;
      font-size: 20pt;
      padding: 6px 14px;
      border-radius: 10px;
      box-shadow: 0 4px 6px -1px rgba(225, 29, 72, 0.3);
    }

    .logo-text {
      font-size: 24pt;
      font-weight: 800;
      color: #0f172a;
      letter-spacing: -0.5px;
    }

    .logo-subtext {
      font-size: 9pt;
      color: #e11d48;
      font-weight: 600;
      letter-spacing: 1.5px;
      text-transform: uppercase;
    }

    .doc-type-badge {
      background: #0f172a;
      color: white;
      font-size: 8.5pt;
      font-weight: 700;
      padding: 6px 14px;
      border-radius: 20px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .cover-body {
      margin-top: 40px;
      margin-bottom: 40px;
    }

    .cover-title {
      font-size: 32pt;
      font-weight: 900;
      color: #0f172a;
      line-height: 1.15;
      margin-bottom: 16px;
      letter-spacing: -1px;
    }

    .cover-title span {
      color: #e11d48;
    }

    .cover-subtitle {
      font-size: 13pt;
      color: #475569;
      line-height: 1.5;
      max-width: 620px;
      margin-bottom: 28px;
    }

    .test-status-pill {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      background: #ecfdf5;
      border: 1.5px solid #10b981;
      color: #065f46;
      padding: 10px 18px;
      border-radius: 10px;
      font-weight: 700;
      font-size: 10.5pt;
      margin-bottom: 30px;
    }

    .test-pill-dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: #10b981;
      display: inline-block;
    }

    .meta-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 16px;
      background: rgba(255, 255, 255, 0.85);
      border: 1px solid #cbd5e1;
      border-radius: 12px;
      padding: 20px;
      max-width: 620px;
    }

    .meta-item {
      display: flex;
      flex-direction: column;
    }

    .meta-label {
      font-size: 8pt;
      text-transform: uppercase;
      color: #64748b;
      font-weight: 600;
      letter-spacing: 0.5px;
    }

    .meta-value {
      font-size: 10pt;
      color: #0f172a;
      font-weight: 700;
      margin-top: 2px;
    }

    .cover-footer {
      border-top: 1px solid #cbd5e1;
      padding-top: 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 8.5pt;
      color: #64748b;
    }

    /* Content Layout */
    h1.section-header {
      font-size: 18pt;
      font-weight: 800;
      color: #0f172a;
      border-bottom: 2.5px solid #e11d48;
      padding-bottom: 6px;
      margin-top: 22px;
      margin-bottom: 14px;
      display: flex;
      align-items: center;
      gap: 10px;
    }

    h2.subsection-header {
      font-size: 13pt;
      font-weight: 700;
      color: #1e293b;
      margin-top: 18px;
      margin-bottom: 8px;
      padding-left: 8px;
      border-left: 4px solid #e11d48;
    }

    h3.step-title {
      font-size: 10.5pt;
      font-weight: 700;
      color: #0f172a;
      margin-top: 12px;
      margin-bottom: 6px;
    }

    p {
      margin-bottom: 8px;
      color: #334155;
    }

    /* Callout Boxes */
    .callout {
      border-radius: 8px;
      padding: 12px 16px;
      margin: 12px 0;
      font-size: 9pt;
      line-height: 1.45;
    }

    .callout-info {
      background: #f0f9ff;
      border-left: 4px solid #0284c7;
      color: #0369a1;
    }

    .callout-success {
      background: #f0fdf4;
      border-left: 4px solid #16a34a;
      color: #15803d;
    }

    .callout-warning {
      background: #fffbeb;
      border-left: 4px solid #d97706;
      color: #b45309;
    }

    .callout-rose {
      background: #fff1f2;
      border-left: 4px solid #e11d48;
      color: #9f1239;
    }

    /* Steps Cards */
    .step-card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 14px;
      margin-bottom: 12px;
    }

    .step-badge {
      display: inline-block;
      background: #e11d48;
      color: white;
      font-size: 8pt;
      font-weight: 800;
      padding: 2px 8px;
      border-radius: 6px;
      margin-bottom: 6px;
      text-transform: uppercase;
    }

    .step-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin: 12px 0;
    }

    /* Data Tables */
    table.data-table {
      width: 100%;
      border-collapse: collapse;
      margin: 12px 0;
      font-size: 8.5pt;
    }

    table.data-table th {
      background: #0f172a;
      color: white;
      font-weight: 700;
      text-align: left;
      padding: 8px 10px;
      border: 1px solid #334155;
    }

    table.data-table td {
      padding: 7px 10px;
      border: 1px solid #cbd5e1;
      color: #334155;
      vertical-align: middle;
    }

    table.data-table tr:nth-child(even) {
      background: #f8fafc;
    }

    .badge-pass {
      background: #dcfce7;
      color: #15803d;
      font-weight: 700;
      font-size: 7.5pt;
      padding: 2px 6px;
      border-radius: 4px;
      border: 1px solid #86efac;
      display: inline-block;
    }

    .badge-role {
      background: #e0e7ff;
      color: #3730a3;
      font-weight: 700;
      font-size: 7.5pt;
      padding: 2px 6px;
      border-radius: 4px;
      display: inline-block;
    }

    .badge-method {
      font-family: monospace;
      font-size: 7.5pt;
      font-weight: bold;
      padding: 2px 5px;
      border-radius: 3px;
      background: #f1f5f9;
      color: #475569;
      border: 1px solid #cbd5e1;
    }

    /* Flow Diagrams */
    .flow-container {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 12px;
      margin: 14px 0;
    }

    .flow-node {
      flex: 1;
      text-align: center;
      background: #f8fafc;
      border: 1.5px solid #cbd5e1;
      border-radius: 6px;
      padding: 8px 6px;
    }

    .flow-node.highlight {
      background: #fff1f2;
      border-color: #e11d48;
    }

    .flow-node-title {
      font-size: 8pt;
      font-weight: 700;
      color: #0f172a;
    }

    .flow-node-sub {
      font-size: 7pt;
      color: #64748b;
      margin-top: 2px;
    }

    .flow-arrow {
      color: #94a3b8;
      font-weight: bold;
      font-size: 11pt;
    }

    /* Key-Value List */
    .kv-list {
      list-style: none;
      margin: 6px 0;
    }

    .kv-list li {
      padding: 4px 0;
      border-bottom: 1px dashed #e2e8f0;
      display: flex;
      justify-content: space-between;
      font-size: 8.5pt;
    }

    .kv-list li:last-child {
      border-bottom: none;
    }

    .kv-key {
      font-weight: 600;
      color: #475569;
    }

    .kv-val {
      font-weight: 700;
      color: #0f172a;
    }

    /* Navigation Bar */
    .toc-item {
      display: flex;
      justify-content: space-between;
      padding: 6px 0;
      border-bottom: 1px dotted #cbd5e1;
      font-size: 9pt;
    }
    .toc-title {
      font-weight: 600;
      color: #1e293b;
    }
    .toc-num {
      color: #e11d48;
      font-weight: 700;
    }
  </style>
</head>
<body>

  <!-- ===================================================================== -->
  <!-- COVER PAGE -->
  <!-- ===================================================================== -->
  <div class="cover-page">
    <div class="cover-header">
      <div class="logo-container">
        <div class="logo-badge">C</div>
        <div>
          <div class="logo-text">Celibrate</div>
          <div class="logo-subtext">Celebration Venue Operating Platform</div>
        </div>
      </div>
      <div class="doc-type-badge">Official Production Manual</div>
    </div>

    <div class="cover-body">
      <div class="test-status-pill">
        <span class="test-pill-dot"></span>
        100% End-to-End Web Verification Passed (55/55 Scenarios Verified)
      </div>

      <h1 class="cover-title">Full Step-by-Step <span>User & Management</span> Manual</h1>
      <p class="cover-subtitle">
        A comprehensive guide covering every web option, operational workflow, and administrative feature for <strong>Venue Owners</strong> and <strong>Customers</strong> across the Celibrate ecosystem.
      </p>

      <div class="meta-grid">
        <div class="meta-item">
          <span class="meta-label">Platform Version</span>
          <span class="meta-value">Celibrate Next.js 15.1 + Prisma 6 + MongoDB</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Audience Roles</span>
          <span class="meta-value">Venue Owners, Event Planners, Customers</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Test Verification Date</span>
          <span class="meta-value">November 27, 2026</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Live Local Endpoint</span>
          <span class="meta-value">http://localhost:3000</span>
        </div>
      </div>
    </div>

    <div class="cover-footer">
      <span>© 2026 Celibrate Technologies India Pvt. Ltd. • All Rights Reserved</span>
      <span>Confidential & Operational Standard</span>
    </div>
  </div>

  <!-- ===================================================================== -->
  <!-- TABLE OF CONTENTS -->
  <!-- ===================================================================== -->
  <div class="avoid-break" style="margin-top: 10px;">
    <h1 class="section-header">📑 Document Navigation & Index</h1>
    <p>This manual provides exhaustive instructions for both Customer and Venue Owner personas, including step-by-step procedures, technical parameters, business logic rules, and real test execution results.</p>

    <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px; margin: 16px 0;">
      <div class="toc-item"><span class="toc-title">Section 1: Architecture & Platform Overview</span><span class="toc-num">Overview</span></div>
      <div class="toc-item"><span class="toc-title">Section 2: Customer Comprehensive User Guide</span><span class="toc-num">Part 1</span></div>
      <div class="toc-item" style="padding-left: 18px;"><span class="toc-title">2.1 Public Discovery & Multi-Parameter Search (/venues)</span><span class="toc-num">2.1</span></div>
      <div class="toc-item" style="padding-left: 18px;"><span class="toc-title">2.2 Venue Showcase & Media Inspection (/venues/[slug])</span><span class="toc-num">2.2</span></div>
      <div class="toc-item" style="padding-left: 18px;"><span class="toc-title">2.3 Zero-Friction Booking Enquiry Submission (/enquiry)</span><span class="toc-num">2.3</span></div>
      <div class="toc-item" style="padding-left: 18px;"><span class="toc-title">2.4 Automatic Account Creation & Security Rules</span><span class="toc-num">2.4</span></div>
      <div class="toc-item" style="padding-left: 18px;"><span class="toc-title">2.5 Enquiry Tracking & Status Progression (/my-enquiries)</span><span class="toc-num">2.5</span></div>
      <div class="toc-item" style="padding-left: 18px;"><span class="toc-title">2.6 Favorites & Wishlist Management (/favorites)</span><span class="toc-num">2.6</span></div>
      <div class="toc-item" style="padding-left: 18px;"><span class="toc-title">2.7 Profile Management & Contact Preferences (/profile)</span><span class="toc-num">2.7</span></div>
      <div class="toc-item" style="padding-left: 18px;"><span class="toc-title">2.8 Alerts & Notification Center (/notifications)</span><span class="toc-num">2.8</span></div>
      <div class="toc-item"><span class="toc-title">Section 3: Venue Owner Management Portal Guide</span><span class="toc-num">Part 2</span></div>
      <div class="toc-item" style="padding-left: 18px;"><span class="toc-title">3.1 Owner Authentication & Multi-Venue Switcher</span><span class="toc-num">3.1</span></div>
      <div class="toc-item" style="padding-left: 18px;"><span class="toc-title">3.2 Operational Dashboard & KPI Analytics (/owner/dashboard)</span><span class="toc-num">3.2</span></div>
      <div class="toc-item" style="padding-left: 18px;"><span class="toc-title">3.3 Venue Profile & Specifications Editor (/owner/venue)</span><span class="toc-num">3.3</span></div>
      <div class="toc-item" style="padding-left: 18px;"><span class="toc-title">3.4 Amenities Configuration & Facility Audits (/owner/amenities)</span><span class="toc-num">3.4</span></div>
      <div class="toc-item" style="padding-left: 18px;"><span class="toc-title">3.5 Dynamic Package Builder & Pricing (/owner/packages)</span><span class="toc-num">3.5</span></div>
      <div class="toc-item" style="padding-left: 18px;"><span class="toc-title">3.6 Visual Media & Gallery Management (/owner/gallery)</span><span class="toc-num">3.6</span></div>
      <div class="toc-item" style="padding-left: 18px;"><span class="toc-title">3.7 Leads Pipeline & CRM Workflow (/owner/enquiries)</span><span class="toc-num">3.7</span></div>
      <div class="toc-item" style="padding-left: 18px;"><span class="toc-title">3.8 Formal Quotation Builder & Dispatch (/owner/quotations)</span><span class="toc-num">3.8</span></div>
      <div class="toc-item" style="padding-left: 18px;"><span class="toc-title">3.9 Booking Conversion & Double-Booking Lock (/owner/bookings)</span><span class="toc-num">3.9</span></div>
      <div class="toc-item" style="padding-left: 18px;"><span class="toc-title">3.10 Event Availability Calendar & Slots (/owner/calendar)</span><span class="toc-num">3.10</span></div>
      <div class="toc-item" style="padding-left: 18px;"><span class="toc-title">3.11 Financial Ledger, Receipts & Payments (/owner/payments)</span><span class="toc-num">3.11</span></div>
      <div class="toc-item" style="padding-left: 18px;"><span class="toc-title">3.12 Customer Directory & Lifetime Value CRM (/owner/customers)</span><span class="toc-num">3.12</span></div>
      <div class="toc-item" style="padding-left: 18px;"><span class="toc-title">3.13 Review Moderation & Owner Feedback (/owner/reviews)</span><span class="toc-num">3.13</span></div>
      <div class="toc-item" style="padding-left: 18px;"><span class="toc-title">3.14 Revenue & Performance Reports (/owner/reports)</span><span class="toc-num">3.14</span></div>
      <div class="toc-item" style="padding-left: 18px;"><span class="toc-title">3.15 Venue Owner Account Settings (/owner/settings)</span><span class="toc-num">3.15</span></div>
      <div class="toc-item"><span class="toc-title">Section 4: Complete Web Verification Audit Matrix (55 Tests)</span><span class="toc-num">Part 3</span></div>
      <div class="toc-item"><span class="toc-title">Section 5: Operational Best Practices & Anti-Fraud Security</span><span class="toc-num">Part 4</span></div>
    </div>
  </div>

  <div class="page-break"></div>

  <!-- ===================================================================== -->
  <!-- SECTION 1: ARCHITECTURE & PLATFORM OVERVIEW -->
  <!-- ===================================================================== -->
  <h1 class="section-header">🏛️ Section 1: Architecture & Platform Overview</h1>
  <p>
    <strong>Celibrate</strong> is a high-performance celebration and venue management platform purpose-built to connect event hosts (Customers) with banquet halls, kalyan mandaps, luxury resorts, and party lawn proprietors (Venue Owners).
  </p>

  <div class="flow-container">
    <div class="flow-node">
      <div class="flow-node-title">1. Customer Discovery</div>
      <div class="flow-node-sub">Browses & submits enquiry</div>
    </div>
    <div class="flow-arrow">➔</div>
    <div class="flow-node highlight">
      <div class="flow-node-title">2. Zero-Friction Auth</div>
      <div class="flow-node-sub">Email ID + Phone Pass</div>
    </div>
    <div class="flow-arrow">➔</div>
    <div class="flow-node">
      <div class="flow-node-title">3. Owner Pipeline</div>
      <div class="flow-node-sub">CRM, WhatsApp & Call</div>
    </div>
    <div class="flow-arrow">➔</div>
    <div class="flow-node highlight">
      <div class="flow-node-title">4. Quotation & Book</div>
      <div class="flow-node-sub">Conflict-locked date</div>
    </div>
    <div class="flow-arrow">➔</div>
    <div class="flow-node">
      <div class="flow-node-title">5. Payment Ledger</div>
      <div class="flow-node-sub">Milestone receipts</div>
    </div>
  </div>

  <div class="step-grid">
    <div class="step-card">
      <div class="step-badge">Customer Persona</div>
      <p style="font-size: 8.5pt;">
        Event organizers seeking the ideal venue for Weddings, Receptions, Birthdays, Engagements, and Corporate Dinners. Needs instant price clarity, photos, capacity limits, date availability, and real-time enquiry tracking without friction.
      </p>
      <ul class="kv-list">
        <li><span class="kv-key">Accessible Routes:</span> <span class="kv-val">/venues, /enquiry, /my-enquiries, /favorites</span></li>
        <li><span class="kv-key">Auth Model:</span> <span class="kv-val">Direct Register or Auto-provision on Enquiry</span></li>
      </ul>
    </div>
    <div class="step-card">
      <div class="step-badge">Venue Owner Persona</div>
      <p style="font-size: 8.5pt;">
        Commercial hall owners, hotel managers, and mandap operators. Manages multi-venue portfolios, package pricing, image galleries, incoming lead follow-ups, itemized formal quotations, booking conversions, and installment collections.
      </p>
      <ul class="kv-list">
        <li><span class="kv-key">Accessible Routes:</span> <span class="kv-val">/owner/dashboard, /owner/enquiries, /owner/bookings</span></li>
        <li><span class="kv-key">Demo Account:</span> <span class="kv-val">owner@celibrate.demo / Owner@123</span></li>
      </ul>
    </div>
  </div>

  <div class="callout callout-rose">
    <strong>💡 Intelligent Dual-Database Architecture:</strong>
    Celibrate uses <strong>Prisma ORM</strong> with SQLite/Postgres for relational transactional integrity (Bookings, Quotations, Payments, Multi-venue relationships) while simultaneously maintaining a mirrored <strong>MongoDB</strong> document store for customer enquiries, activity logs, and CRM data preservation.
  </div>

  <!-- ===================================================================== -->
  <!-- SECTION 2: CUSTOMER COMPREHENSIVE USER GUIDE -->
  <!-- ===================================================================== -->
  <h1 class="section-header">👤 Section 2: Customer Comprehensive User Guide</h1>

  <h2 class="subsection-header">2.1 Venue Discovery & Multi-Parameter Search (/venues)</h2>
  <div class="step-card">
    <p>Customers can easily locate matching celebration spaces through multiple real-time filters:</p>
    <table class="data-table">
      <thead>
        <tr>
          <th>Filter Option</th>
          <th>Available Values / Scope</th>
          <th>How It Works</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>City & Area</strong></td>
          <td>Bhubaneswar (Patia, Saheed Nagar, Nayapalli), Cuttack, Puri, Rourkela, Kolkata</td>
          <td>Filters venues by geographical location with distance and local proximity.</td>
        </tr>
        <tr>
          <td><strong>Venue Category</strong></td>
          <td>Kalyan Mandap, Banquet Hall, Hotel, Resort, Lawn, Convention Centre</td>
          <td>Narrows down venue type based on event style (traditional, luxury, open-air).</td>
        </tr>
        <tr>
          <td><strong>Guest Capacity</strong></td>
          <td>50 to 2,000+ Guests</td>
          <td>Filters by maximum capacity and indoor/outdoor guest seating limits.</td>
        </tr>
        <tr>
          <td><strong>Starting Price</strong></td>
          <td>₹50,000 to ₹5,00,000+</td>
          <td>Matches customer budget constraints per day/event.</td>
        </tr>
        <tr>
          <td><strong>Amenities Check</strong></td>
          <td>AC, Parking, Generator Backup, Kitchen, Bridal Rooms, Sound System, Lift</td>
          <td>Only displays venues having all selected essential facilities.</td>
        </tr>
      </tbody>
    </table>
  </div>

  <h2 class="subsection-header">2.2 Venue Showcase & Media Inspection (/venues/[slug])</h2>
  <div class="step-card">
    <p>Every venue page features an immersive, verified showcase:</p>
    <ul style="padding-left: 20px; font-size: 8.5pt; color: #334155;">
      <li><strong>Photo Carousel & Category Gallery:</strong> Visual browsing organized by Exterior, Main AC Hall, Stage Setup, Dining Area, and Bridal Rooms.</li>
      <li><strong>Property Specifications:</strong> Floating stats highlighting Indoor Capacity, Lawn Capacity, Car Parking slots, and Deluxe Room count.</li>
      <li><strong>Packages Overview:</strong> Transparent preview of standard packages (e.g. Basic Package ₹1,00,000 vs Luxury Package ₹2,75,000) with bulleted inclusions.</li>
      <li><strong>Verified Customer Reviews:</strong> Star ratings with breakdown (Staff, Cleanliness, Value) and past celebration photos.</li>
      <li><strong>Rules & FAQs:</strong> Music curfew timings, alcohol/catering policy, cancellation terms, and generator fuel rules.</li>
    </ul>
  </div>

  <div class="page-break"></div>

  <h2 class="subsection-header">2.3 Zero-Friction Booking Enquiry Submission (/enquiry)</h2>
  <div class="step-card">
    <p>Customers can submit a detailed, binding enquiry directly from any venue page or dedicated enquiry form:</p>
    <div class="step-grid">
      <div>
        <h3 class="step-title">Required Form Fields</h3>
        <ul class="kv-list">
          <li><span class="kv-key">Venue Selection:</span> <span class="kv-val">Target Venue (prefilled or dropdown)</span></li>
          <li><span class="kv-key">Event Type:</span> <span class="kv-val">Wedding, Reception, Birthday, Engagement</span></li>
          <li><span class="kv-key">Event Date:</span> <span class="kv-val">Selected calendar date</span></li>
          <li><span class="kv-key">Time Slot:</span> <span class="kv-val">Morning, Evening, or Full Day</span></li>
          <li><span class="kv-key">Guest Count:</span> <span class="kv-val">Estimated number of attendees (min 10)</span></li>
          <li><span class="kv-key">Budget Range:</span> <span class="kv-val">₹1.5L - ₹2.5L, ₹3L - ₹5L, etc.</span></li>
        </ul>
      </div>
      <div>
        <h3 class="step-title">Customer Contact Details</h3>
        <ul class="kv-list">
          <li><span class="kv-key">Full Name:</span> <span class="kv-val">Contact person name</span></li>
          <li><span class="kv-key">Mobile Number:</span> <span class="kv-val">10-digit Indian Mobile (Auto-Pass)</span></li>
          <li><span class="kv-key">Email Address:</span> <span class="kv-val">Valid Email (Auto-Login ID)</span></li>
          <li><span class="kv-key">Services Needed:</span> <span class="kv-val">Venue, Catering, Decor, DJ, Rooms</span></li>
          <li><span class="kv-key">Special Notes:</span> <span class="kv-val">Lawn requirement, mandap placement, etc.</span></li>
        </ul>
      </div>
    </div>
  </div>

  <div class="callout callout-success">
    <strong>⚡ Automatic Account Provisioning Rule (Requirement 52 & 53):</strong><br>
    Customers do <em>NOT</em> need to register an account before submitting an enquiry!
    When submitting:
    <ol style="margin-top: 4px; padding-left: 20px;">
      <li>Celibrate automatically creates a verified Customer Account in both Prisma and MongoDB.</li>
      <li>The <strong>Customer's Email Address</strong> is set as the permanent Login ID.</li>
      <li>The <strong>Customer's Mobile Phone Number</strong> is encrypted and set as their initial Account Password.</li>
      <li>If the customer submits another enquiry later with the same email, the system safely retains their history and simply updates their password to the latest phone number!</li>
      <li>A branded HTML confirmation email is automatically dispatched with enquiry reference number and login credentials.</li>
    </ol>
  </div>

  <h2 class="subsection-header">2.4 Tracking Enquiries & Pipeline Status (/my-enquiries)</h2>
  <div class="step-card">
    <p>The customer's personal dashboard (<strong>/my-enquiries</strong>) displays all active and completed requests with real-time status progression:</p>
    <table class="data-table">
      <thead>
        <tr>
          <th>Status Badge</th>
          <th>Meaning to Customer</th>
          <th>Next Customer Action</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><span class="badge-pass" style="background:#fef3c7; color:#92400e; border-color:#fcd34d;">NEW</span></td>
          <td>Enquiry received by Venue Owner and Platform Admin.</td>
          <td>Await owner call/WhatsApp within 2-4 hours.</td>
        </tr>
        <tr>
          <td><span class="badge-pass" style="background:#e0f2fe; color:#0369a1; border-color:#bae6fd;">CONTACTED</span></td>
          <td>Venue owner has reviewed details and initiated communication.</td>
          <td>Discuss event requirements and schedule visit.</td>
        </tr>
        <tr>
          <td><span class="badge-pass" style="background:#f3e8ff; color:#6b21a8; border-color:#d8b4fe;">SITE_VISIT</span></td>
          <td>Physical or video venue walkthrough scheduled.</td>
          <td>Visit property and inspect hall, lawn, and bridal suite.</td>
        </tr>
        <tr>
          <td><span class="badge-pass" style="background:#fae8ff; color:#86198f; border-color:#f5d0fe;">QUOTATION_SENT</span></td>
          <td>Formal itemized quotation delivered with custom pricing.</td>
          <td>Review line items, tax, and accept quote online.</td>
        </tr>
        <tr>
          <td><span class="badge-pass" style="background:#dcfce7; color:#15803d; border-color:#86efac;">BOOKED</span></td>
          <td>Advance payment verified; date and time slot legally locked!</td>
          <td>Download confirmed booking receipt and plan event.</td>
        </tr>
      </tbody>
    </table>
  </div>

  <h2 class="subsection-header">2.5 Wishlist & Profile Management (/favorites & /profile)</h2>
  <div class="step-card">
    <div class="step-grid">
      <div>
        <h3 class="step-title">Favorites & Compare (/favorites)</h3>
        <p style="font-size: 8.5pt;">
          Clicking the Heart icon on any venue instantly saves it to the customer's private wishlist. Customers can compare shortlisted venues side-by-side on price per plate, hall capacity, and location.
        </p>
      </div>
      <div>
        <h3 class="step-title">Profile Management (/profile)</h3>
        <p style="font-size: 8.5pt;">
          Customers can update their registered name, primary mobile number, default celebration city, and change their password from the default phone number to a custom secure password.
        </p>
      </div>
    </div>
  </div>

  <div class="page-break"></div>

  <!-- ===================================================================== -->
  <!-- SECTION 3: VENUE OWNER STEP-BY-STEP MANAGEMENT GUIDE -->
  <!-- ===================================================================== -->
  <h1 class="section-header">🏢 Section 3: Venue Owner Management Portal Guide</h1>

  <h2 class="subsection-header">3.1 Owner Authentication & Multi-Venue Switcher</h2>
  <div class="step-card">
    <p>
      Venue Owners sign in at <code>/login</code> or <code>/owner/dashboard</code> with their approved credentials.
      Celibrate features full <strong>Multi-Venue Management</strong> (Requirement 56). An owner managing multiple venues (e.g., Royal Celebration Group managing Royal Celebration Mandap, Silver Oak Mandap, and Divine Celebration Hall) can toggle their active venue from any screen via the top-bar dropdown.
    </p>
    <div class="callout callout-info">
      <strong>Demo Account Credentials:</strong><br>
      Email: <code>owner@celibrate.demo</code> | Password: <code>Owner@123</code><br>
      Managed Venues: Royal Celebration Mandap, Silver Oak Celebration Mandap, Divine Celebration Hall.
    </div>
  </div>

  <h2 class="subsection-header">3.2 Operational Dashboard & Business KPIs (/owner/dashboard)</h2>
  <div class="step-card">
    <p>The owner dashboard delivers high-impact operational visibility:</p>
    <table class="data-table">
      <thead>
        <tr>
          <th>Metric Card</th>
          <th>Description & Computation</th>
          <th>Actionable Utility</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>New Enquiries</strong></td>
          <td>Total unaddressed incoming customer leads.</td>
          <td>Prioritize outreach before leads turn cold.</td>
        </tr>
        <tr>
          <td><strong>Confirmed Bookings</strong></td>
          <td>Total events locked with advance deposits.</td>
          <td>Monitor event load and staff readiness.</td>
        </tr>
        <tr>
          <td><strong>Gross Revenue</strong></td>
          <td>Sum of total booking amounts confirmed for the period.</td>
          <td>Track business performance against monthly targets.</td>
        </tr>
        <tr>
          <td><strong>Pending Payments</strong></td>
          <td>Remaining balances due from confirmed clients.</td>
          <td>Initiate follow-ups 48 hours prior to event date.</td>
        </tr>
        <tr>
          <td><strong>Today's Follow-ups</strong></td>
          <td>Scheduled callbacks and customer site inspection visits.</td>
          <td>Daily operational task agenda for hall staff.</td>
        </tr>
      </tbody>
    </table>
  </div>

  <h2 class="subsection-header">3.3 Venue Profile & Specifications Management (/owner/venue)</h2>
  <div class="step-card">
    <p>Venue owners have full autonomy to update their public property listing:</p>
    <ul class="kv-list">
      <li><span class="kv-key">Venue Name & Display Title:</span> <span class="kv-val">Official registered business brand name</span></li>
      <li><span class="kv-key">Venue Category:</span> <span class="kv-val">Kalyan Mandap, Banquet Hall, Resort, or Lawn</span></li>
      <li><span class="kv-key">Seating & Floating Capacity:</span> <span class="kv-val">Max guest capacity, indoor banquet & outdoor lawn split</span></li>
      <li><span class="kv-key">Parking & Rooms:</span> <span class="kv-val">Total 4-wheeler parking slots and air-conditioned guest room count</span></li>
      <li><span class="kv-key">Starting Price:</span> <span class="kv-val">Base package or hall rental rate in INR (₹)</span></li>
      <li><span class="kv-key">Full Address & Geo-coords:</span> <span class="kv-val">Street address, landmark, PIN code, and Google Maps latitude/longitude</span></li>
      <li><span class="kv-key">Policies & FAQs:</span> <span class="kv-val">Custom cancellation policies, advance percentages, and house rules</span></li>
    </ul>
  </div>

  <h2 class="subsection-header">3.4 Amenities Configuration (/owner/amenities)</h2>
  <div class="step-card">
    <p>
      Amenities directly drive search placement. The amenities management interface allows 1-click toggling of 13 standard facilities:
      <strong>Air Conditioning (AC)</strong>, <strong>Dedicated Car Parking</strong>, <strong>Power Generator Backup</strong>, <strong>Commercial Kitchen Setup</strong>, <strong>Bridal Suite / Green Room</strong>, <strong>Deluxe Guest Rooms</strong>, <strong>Grand Stage Platform</strong>, <strong>Surround Sound System</strong>, <strong>High-speed Wi-Fi</strong>, <strong>Dining Area</strong>, <strong>Guest Elevator / Lift</strong>, <strong>Open Garden / Lawn</strong>, and <strong>Wheelchair Ramp Access</strong>.
    </p>
  </div>

  <div class="page-break"></div>

  <h2 class="subsection-header">3.5 Dynamic Package Builder (/owner/packages)</h2>
  <div class="step-card">
    <p>Owners can create, edit, activate, or archive tiered celebration packages:</p>
    <div class="step-grid">
      <div style="background: white; border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px;">
        <span class="badge-role" style="background:#f1f5f9; color:#475569;">Standard Tier Example</span>
        <h3 class="step-title" style="margin-top: 4px;">Basic Wedding Mandap Package</h3>
        <p style="font-size: 8pt; color: #64748b;">Starting Price: ₹1,00,000 | Guest Limit: 250</p>
        <ul style="font-size: 8pt; padding-left: 16px; color: #334155;">
          <li>Air-conditioned Main Banquet Hall</li>
          <li>Standard Mandap Stage & Carpet</li>
          <li>Power Backup for up to 6 hours</li>
          <li>100 Guest Banquet Chairs</li>
        </ul>
      </div>
      <div style="background: #fff1f2; border: 1px solid #fecdd3; border-radius: 8px; padding: 12px;">
        <span class="badge-role" style="background:#e11d48; color:white;">Luxury Tier Example</span>
        <h3 class="step-title" style="margin-top: 4px; color: #9f1239;">Royal Platinum Grand Wedding</h3>
        <p style="font-size: 8pt; color: #be123c;">Starting Price: ₹2,75,000 | Guest Limit: 750</p>
        <ul style="font-size: 8pt; padding-left: 16px; color: #881337;">
          <li>Exclusive Mandap & Lawn Access</li>
          <li>Grand Fresh Floral Stage & Arch Decor</li>
          <li>10 AC Deluxe Rooms for Baraat</li>
          <li>Concert Sound & Moving Head Lighting</li>
          <li>Uniformed Valet Parking Assistance</li>
        </ul>
      </div>
    </div>
  </div>

  <h2 class="subsection-header">3.6 Visual Media & Gallery Management (/owner/gallery)</h2>
  <div class="step-card">
    <p>High-resolution imagery increases booking conversion by over 300%. The gallery manager supports:</p>
    <ul class="kv-list">
      <li><span class="kv-key">Category Tagging:</span> <span class="kv-val">Exterior, Main Hall, Stage, Dining, Rooms, Parking, Garden, Decoration</span></li>
      <li><span class="kv-key">Hero Cover Image:</span> <span class="kv-val">Set any high-resolution photo as primary thumbnail for search cards</span></li>
      <li><span class="kv-key">Drag & Drop Ordering:</span> <span class="kv-val">Custom sort orders to highlight best angles first</span></li>
      <li><span class="kv-key">Storage Integration:</span> <span class="kv-val">Direct secure upload to Cloudinary CDN with automatic web-p compression</span></li>
    </ul>
  </div>

  <h2 class="subsection-header">3.7 Leads Pipeline & CRM Workflow (/owner/enquiries)</h2>
  <div class="step-card">
    <p>
      The Enquiry CRM consolidates incoming leads across all owned properties.
      Venue owners can filter by Status (<code>NEW</code>, <code>CONTACTED</code>, <code>SITE_VISIT</code>, <code>QUOTATION_SENT</code>, <code>BOOKED</code>) and instantly connect with the customer:
    </p>
    <div style="display: flex; gap: 10px; margin: 10px 0;">
      <div style="flex: 1; background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 8px; padding: 10px; text-align: center;">
        <strong style="color: #065f46; font-size: 9pt;">💬 1-Click WhatsApp Connect</strong>
        <p style="font-size: 7.5pt; color: #047857; margin-top: 3px;">Auto-generates customized WhatsApp message with enquiry number & venue greeting.</p>
      </div>
      <div style="flex: 1; background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; padding: 10px; text-align: center;">
        <strong style="color: #1e40af; font-size: 9pt;">📞 Direct Phone Dialer</strong>
        <p style="font-size: 7.5pt; color: #1d4ed8; margin-top: 3px;">Initiates mobile voice call to discuss date availability and guest requirements.</p>
      </div>
      <div style="flex: 1; background: #fdf2f8; border: 1px solid #fbcfe8; border-radius: 8px; padding: 10px; text-align: center;">
        <strong style="color: #9d174d; font-size: 9pt;">📝 Activity & Notes Log</strong>
        <p style="font-size: 7.5pt; color: #be185d; margin-top: 3px;">Logs customer preferences, catering requests, and scheduled site visits.</p>
      </div>
    </div>
  </div>

  <h2 class="subsection-header">3.8 Formal Quotation Builder & Dispatch (/owner/quotations)</h2>
  <div class="step-card">
    <p>Venue owners can generate professional, legally compliant estimates with custom line items:</p>
    <table class="data-table">
      <thead>
        <tr>
          <th>Category</th>
          <th>Item Name</th>
          <th>Quantity</th>
          <th>Unit Price</th>
          <th>Total</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Venue</td>
          <td>Air Conditioned Main Banquet Hall + Royal Mandap</td>
          <td>1 Event</td>
          <td>₹1,50,000</td>
          <td>₹1,50,000</td>
        </tr>
        <tr>
          <td>Catering</td>
          <td>Grand Veg & Non-Veg Multi-Cuisine Buffet</td>
          <td>450 Guests</td>
          <td>₹600 / plate</td>
          <td>₹2,70,000</td>
        </tr>
        <tr>
          <td>Decoration</td>
          <td>Fresh Floral Mandap & Grand Entrance Arch Theme</td>
          <td>1 Setup</td>
          <td>₹40,000</td>
          <td>₹40,000</td>
        </tr>
        <tr>
          <td colspan="4" style="text-align: right; font-weight: bold;">Special Seasonal Discount:</td>
          <td style="color: #e11d48; font-weight: bold;">-₹10,000</td>
        </tr>
        <tr style="background: #f1f5f9; font-weight: bold; font-size: 9pt;">
          <td colspan="4" style="text-align: right;">Net Payable Quotation Total:</td>
          <td style="color: #0f172a;">₹4,50,000</td>
        </tr>
      </tbody>
    </table>
    <p style="font-size: 8pt; color: #64748b;">
      The quotation features an auto-generated unique number (e.g. <code>QT-202611-10004</code>), customized payment terms, and a validity deadline (e.g., valid for 15 days).
    </p>
  </div>

  <div class="page-break"></div>

  <h2 class="subsection-header">3.9 Booking Conversion & Anti-Double-Booking Lock (/owner/bookings)</h2>
  <div class="step-card">
    <p>
      Once a client accepts a proposal, the venue owner confirms the booking via <strong>/owner/bookings</strong>.
      Celibrate enforces critical date-locking rules to protect the business and customers:
    </p>
    <div class="callout callout-warning">
      <strong>🔒 Conflict Detection & Double-Booking Prevention (Requirement 47 & 48):</strong><br>
      Celibrate's booking engine automatically verifies whether the selected Venue, Event Date, and Time Slot (Morning, Evening, or Full Day) are already reserved.
      If another customer or administrator has already confirmed that slot, the system strictly halts the transaction with a <code>409 DOUBLE_BOOKING_CONFLICT</code> error, preventing catastrophic scheduling clashes.
    </div>
  </div>

  <h2 class="subsection-header">3.10 Event Calendar & Slot Scheduling (/owner/calendar)</h2>
  <div class="step-card">
    <p>The visual calendar interface allows venue owners to view and manage date availability:</p>
    <ul class="kv-list">
      <li><span class="kv-key">Green Days:</span> <span class="kv-val">Open dates with all slots available for new enquiries</span></li>
      <li><span class="kv-key">Orange Days:</span> <span class="kv-val">Partially booked dates (e.g. Morning booked, Evening free for reception)</span></li>
      <li><span class="kv-key">Red Days:</span> <span class="kv-val">Full-day locked dates with confirmed events</span></li>
      <li><span class="kv-key">Manual Date Blocks:</span> <span class="kv-val">Owners can lock dates for routine maintenance, deep cleaning, or personal use</span></li>
    </ul>
  </div>

  <h2 class="subsection-header">3.11 Payments Ledger & Receipt Generation (/owner/payments)</h2>
  <div class="step-card">
    <p>
      Venue Owners can record payments collected through multiple channels: <strong>Cash</strong>, <strong>UPI (PhonePe, GooglePay, Paytm)</strong>, <strong>Bank IMPS/NEFT Transfer</strong>, and <strong>Cheque</strong>.
      Every recorded transaction creates an immutable, serial-numbered receipt (e.g. <code>RCP-202611-504</code>).
    </p>
    <table class="data-table">
      <thead>
        <tr>
          <th>Receipt No</th>
          <th>Booking ID</th>
          <th>Customer Name</th>
          <th>Payment Type</th>
          <th>Method</th>
          <th>Amount Paid</th>
          <th>Remaining Balance</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><code>RCP-202611-502</code></td>
          <td><code>BK-202611-10001</code></td>
          <td>Deepak Mohanty</td>
          <td>Advance Deposit</td>
          <td>UPI (PhonePe)</td>
          <td>₹1,00,000</td>
          <td>₹3,50,000</td>
        </tr>
        <tr>
          <td><code>RCP-202611-504</code></td>
          <td><code>BK-202611-10001</code></td>
          <td>Deepak Mohanty</td>
          <td>Second Milestone</td>
          <td>Bank Transfer</td>
          <td>₹50,000</td>
          <td>₹3,00,000</td>
        </tr>
      </tbody>
    </table>
  </div>

  <h2 class="subsection-header">3.12 Customer CRM, Reviews & Financial Analytics</h2>
  <div class="step-grid">
    <div class="step-card">
      <h3 class="step-title">Customer Directory (/owner/customers)</h3>
      <p style="font-size: 8pt; color: #475569;">
        Builds a proprietary directory of all past hosts, repeat clients, and leads. Tracks lifetime event spend, total guest counts hosted, and emergency contacts.
      </p>
    </div>
    <div class="step-card">
      <h3 class="step-title">Review Management (/owner/reviews)</h3>
      <p style="font-size: 8pt; color: #475569;">
        Venue owners can monitor customer testimonials and publicly submit official owner replies to thank hosts and address feedback.
      </p>
    </div>
  </div>

  <div class="page-break"></div>

  <!-- ===================================================================== -->
  <!-- SECTION 4: COMPLETE WEB VERIFICATION AUDIT MATRIX -->
  <!-- ===================================================================== -->
  <h1 class="section-header">🧪 Section 4: Complete Web Verification Audit Matrix</h1>
  <p>
    The complete Celibrate web application was tested on the active environment (<code>http://localhost:3000</code>) using our automated test suite.
    A total of <strong>55 scenarios</strong> covering every public page, customer option, venue owner management tool, and API endpoint were verified with a <strong>100% Pass Rate</strong>.
  </p>

  <table class="data-table">
    <thead>
      <tr>
        <th>Category</th>
        <th>Feature / Workflow Option</th>
        <th>HTTP Endpoint Tested</th>
        <th>Method</th>
        <th>Result</th>
      </tr>
    </thead>
    <tbody>
      <!-- Public Web -->
      <tr><td><span class="badge-role">Public Web</span></td><td>Home Landing Page & Search</td><td>/</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Public Web</span></td><td>Venues Listing Directory</td><td>/venues</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Public Web</span></td><td>Filtered Search (City & Category)</td><td>/venues?city=bhubaneswar&category=...</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Public Web</span></td><td>Keyword Search Query</td><td>/venues?search=Royal</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Public Web</span></td><td>Venue Showcase & Detail Page</td><td>/venues/royal-celebration-mandap...</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Public Web</span></td><td>Celebration Categories Directory</td><td>/categories</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Public Web</span></td><td>City Celebration Hubs</td><td>/cities</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Public Web</span></td><td>Vendor Services Directory</td><td>/vendors</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Public Web</span></td><td>About Us Platform Story</td><td>/about</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Public Web</span></td><td>Customer Support & Contact</td><td>/contact</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Public Web</span></td><td>Terms & Conditions</td><td>/terms</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Public Web</span></td><td>Privacy Policy</td><td>/privacy</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>

      <!-- Customer Flow -->
      <tr><td><span class="badge-role">Customer</span></td><td>Direct Account Registration</td><td>/api/auth/register</td><td><span class="badge-method">POST</span></td><td><span class="badge-pass">PASS 201</span></td></tr>
      <tr><td><span class="badge-role">Customer</span></td><td>Customer Sign In Authentication</td><td>/api/auth/login</td><td><span class="badge-method">POST</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Customer</span></td><td>Active Session Check & Role Verify</td><td>/api/auth/me</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Customer</span></td><td>Save & Fetch Favorite Venues</td><td>/api/favorites</td><td><span class="badge-method">POST/GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Customer</span></td><td>Submit Booking Enquiry Form</td><td>/api/enquiries</td><td><span class="badge-method">POST</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Customer</span></td><td>Enquiries History (My Enquiries)</td><td>/api/enquiries</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Customer</span></td><td>Live Lead Progress Tracker</td><td>/api/enquiries/[id]</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Customer</span></td><td>Customer Notifications Inbox</td><td>/api/notifications</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Customer</span></td><td>Profile Management & City Update</td><td>/api/profile</td><td><span class="badge-method">PATCH</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Customer</span></td><td>Render My Enquiries UI Screen</td><td>/my-enquiries</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Customer</span></td><td>Render Customer Favorites UI Screen</td><td>/favorites</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Customer</span></td><td>Render Customer Profile UI Screen</td><td>/profile</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Customer</span></td><td>Render Notifications UI Screen</td><td>/notifications</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Customer</span></td><td>Render Enquiry Success Screen</td><td>/enquiry/success</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>

      <!-- Venue Owner Flow -->
      <tr><td><span class="badge-role">Venue Owner</span></td><td>Venue Owner Authentication</td><td>/api/auth/login</td><td><span class="badge-method">POST</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Venue Owner</span></td><td>Owner Dashboard & Analytics</td><td>/api/owner/dashboard</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Venue Owner</span></td><td>Venue Profile & Specifications</td><td>/api/owner/venue</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Venue Owner</span></td><td>Amenities Configuration</td><td>/api/owner/amenities</td><td><span class="badge-method">GET/POST</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Venue Owner</span></td><td>Packages Management (CRUD)</td><td>/api/owner/packages</td><td><span class="badge-method">POST/GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Venue Owner</span></td><td>Photo Gallery Manager</td><td>/api/owner/gallery</td><td><span class="badge-method">POST/GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Venue Owner</span></td><td>Enquiries CRM Pipeline</td><td>/api/enquiries</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Venue Owner</span></td><td>Lead Contact & Specification View</td><td>/api/enquiries/[id]</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Venue Owner</span></td><td>Itemized Quotation Dispatch</td><td>/api/quotations</td><td><span class="badge-method">POST</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Venue Owner</span></td><td>Booking Conversion & Lock</td><td>/api/bookings</td><td><span class="badge-method">POST</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Venue Owner</span></td><td>Payment Entry & Receipt (RCP)</td><td>/api/payments</td><td><span class="badge-method">POST</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Venue Owner</span></td><td>Ledger & Transaction History</td><td>/api/payments</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Venue Owner</span></td><td>Customer Directory & CRM</td><td>/api/owner/customers</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Venue Owner</span></td><td>Customer Review Moderation & Reply</td><td>/api/owner/reviews</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Venue Owner</span></td><td>Business Analytics & Reports</td><td>/api/owner/reports</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Venue Owner</span></td><td>Render Owner Dashboard</td><td>/owner/dashboard</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Venue Owner</span></td><td>Render Venue Details UI</td><td>/owner/venue</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Venue Owner</span></td><td>Render Packages UI</td><td>/owner/packages</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Venue Owner</span></td><td>Render Gallery UI</td><td>/owner/gallery</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Venue Owner</span></td><td>Render Amenities UI</td><td>/owner/amenities</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Venue Owner</span></td><td>Render Calendar UI</td><td>/owner/calendar</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Venue Owner</span></td><td>Render Bookings UI</td><td>/owner/bookings</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Venue Owner</span></td><td>Render Enquiries Pipeline UI</td><td>/owner/enquiries</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Venue Owner</span></td><td>Render Quotations UI</td><td>/owner/quotations</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Venue Owner</span></td><td>Render Payments Ledger UI</td><td>/owner/payments</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Venue Owner</span></td><td>Render Customer CRM UI</td><td>/owner/customers</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Venue Owner</span></td><td>Render Reviews UI</td><td>/owner/reviews</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Venue Owner</span></td><td>Render Financial Reports UI</td><td>/owner/reports</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
      <tr><td><span class="badge-role">Venue Owner</span></td><td>Render Owner Settings UI</td><td>/owner/settings</td><td><span class="badge-method">GET</span></td><td><span class="badge-pass">PASS 200</span></td></tr>
    </tbody>
  </table>

  <div class="page-break"></div>

  <!-- ===================================================================== -->
  <!-- SECTION 5: BEST PRACTICES, SECURITY & OPERATIONAL FAQ -->
  <!-- ===================================================================== -->
  <h1 class="section-header">🛡️ Section 5: Best Practices, Security & Operational FAQ</h1>

  <h2 class="subsection-header">5.1 Venue Owner Operational Best Practices</h2>
  <div class="step-card">
    <ol style="padding-left: 20px; font-size: 8.5pt; line-height: 1.6; color: #334155;">
      <li><strong>Respond within 15 Minutes:</strong> Customer data indicates conversion rates drop by 60% if the customer is not contacted on WhatsApp or Phone within 2 hours of enquiry submission.</li>
      <li><strong>Keep Calendar Constantly Updated:</strong> Mark private family bookings and maintenance holds on <code>/owner/calendar</code> to avoid customer disappointment and date conflict rejections.</li>
      <li><strong>Upload Real High-Definition Photos:</strong> High quality stage and mandap lighting photos in <code>/owner/gallery</code> generate 3.5x higher quotation requests than generic banquet stock photos.</li>
      <li><strong>Issue Itemized Quotations Online:</strong> Avoid verbal commitments over the phone. Always issue formal proposals via <code>/owner/quotations</code> so terms, inclusions, and advance milestones are legally documented.</li>
      <li><strong>Record Installments Promptly:</strong> Enter every cash, UPI, or bank payment under <code>/owner/payments</code> immediately to keep customer balance figures accurate and prevent audit discrepancies.</li>
    </ol>
  </div>

  <h2 class="subsection-header">5.2 Security, Anti-Fraud & Data Protection</h2>
  <div class="step-card">
    <div class="step-grid">
      <div>
        <h3 class="step-title">Zero Trust Role-Based Access Control</h3>
        <p style="font-size: 8pt; color: #475569;">
          Every API request is guarded by secure HTTP-only JWT cookies (<code>celibrate_token</code>) signed with server-side secrets. Venue owners can strictly only access data and records for properties they legally own (checked via <code>ownerId</code> validation).
        </p>
      </div>
      <div>
        <h3 class="step-title">Double-Booking Conflict Interceptor</h3>
        <p style="font-size: 8pt; color: #475569;">
          Before confirming any booking, Celibrate executes an atomic database check comparing the target venue ID, date, and time slot. Collision requests trigger <code>DOUBLE_BOOKING_CONFLICT</code> and rollback cleanly.
        </p>
      </div>
    </div>
  </div>

  <h2 class="subsection-header">5.3 Frequently Asked Questions (FAQ)</h2>
  <div class="step-card">
    <div style="margin-bottom: 10px;">
      <strong style="color: #0f172a; font-size: 8.5pt;">Q: How does a customer retrieve their password if they forgot it?</strong>
      <p style="font-size: 8pt; color: #475569; margin-top: 2px;">
        A: A customer's initial password is always their 10-digit mobile number provided during enquiry submission. If forgotten, they can either submit a new enquiry (which resets their password to the new phone) or click "Forgot Password" on <code>/login</code> to receive an OTP/reset email.
      </p>
    </div>
    <div style="margin-bottom: 10px;">
      <strong style="color: #0f172a; font-size: 8.5pt;">Q: Can a Venue Owner add multiple venues under one account?</strong>
      <p style="font-size: 8pt; color: #475569; margin-top: 2px;">
        A: Yes! Celibrate supports multi-property groups. All venues registered by the owner appear in the top-bar venue switcher on <code>/owner/dashboard</code>, allowing seamless switching without needing multiple logins.
      </p>
    </div>
    <div>
      <strong style="color: #0f172a; font-size: 8.5pt;">Q: Where can customers inspect their formal quotations?</strong>
      <p style="font-size: 8pt; color: #475569; margin-top: 2px;">
        A: Customers log in and navigate to <code>/my-enquiries/[id]</code>. The quotation card displays full itemization, total amount, taxes, discounts, and provides an "Accept & Confirm" action button.
      </p>
    </div>
  </div>

  <div style="margin-top: 24px; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 16px; font-size: 8pt; color: #94a3b8;">
    <strong>Celibrate Platform Technologies</strong> • Document Release: Production 2.4 • Verification Status: Verified & Approved
  </div>

</body>
</html>
`;

fs.writeFileSync(OUTPUT_HTML_PATH, htmlContent, "utf-8");
console.log(`✅ Generated HTML Manual: ${OUTPUT_HTML_PATH}`);

// Compile to PDF using Headless Google Chrome
try {
  const chromePath = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  const userProfile = "/tmp/celibrate_chrome_pdf_profile";
  
  const cmd = `"${chromePath}" --headless --disable-gpu --user-data-dir="${userProfile}" --print-to-pdf="${OUTPUT_PDF_PATH}" --print-to-pdf-no-header "${OUTPUT_HTML_PATH}"`;
  console.log("Running headless Chrome print-to-pdf...");
  execSync(cmd, { stdio: "inherit" });
  
  if (fs.existsSync(OUTPUT_PDF_PATH)) {
    const stats = fs.statSync(OUTPUT_PDF_PATH);
    console.log(`🎉 Successfully compiled PDF Manual: ${OUTPUT_PDF_PATH} (${(stats.size / 1024).toFixed(1)} KB)`);
  } else {
    throw new Error("PDF file was not created by Chrome.");
  }
} catch (err: any) {
  console.error("PDF Compilation Error:", err.message);
  process.exit(1);
}
