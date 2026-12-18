import nodemailer from "nodemailer";
import path from "path";
import fs from "fs";

const PRODUCTION_APP_URL = "https://www.venuza.co.in";

function getAppBaseUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_APP_URL || "").trim().replace(/\/+$/, "");
  if (
    !raw ||
    raw.includes("localhost") ||
    raw.includes("127.0.0.1") ||
    raw.includes("celibrates.vercel.app")
  ) {
    return PRODUCTION_APP_URL;
  }
  return raw;
}

function getVenuzaLogoAttachments() {
  const logoPath = path.join(process.cwd(), "public", "images", "venuza-icon.png");
  if (fs.existsSync(logoPath)) {
    return [
      {
        filename: "venuza-logo.png",
        path: logoPath,
        cid: "venuza-logo",
      },
    ];
  }
  return [];
}

export interface SendEnquiryEmailParams {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  enquiryNumber: string;
  venueName: string;
  eventType: string;
  eventDate: string | Date;
  guestCount: number;
  preferredTime?: string;
  budget?: string;
  services?: string[];
  message?: string | null;
  isNewAccount: boolean;
}

/**
 * Configure Nodemailer transport using environment variables.
 */
function createTransporter() {
  const host = process.env.SMTP_HOST || "smtp.gmail.com";
  const port = parseInt(process.env.SMTP_PORT || "587", 10);
  const secure = process.env.SMTP_SECURE === "true" || port === 465;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });
}

/**
 * Send enquiry confirmation and auto-generated login credentials to the customer.
 */
export async function sendEnquiryConfirmationEmail(params: SendEnquiryEmailParams) {
  const {
    customerName,
    customerEmail,
    customerPhone,
    enquiryNumber,
    venueName,
    eventType,
    eventDate,
    guestCount,
    preferredTime = "Evening",
    budget = "Not Specified",
    services = ["Venue"],
    message,
    isNewAccount,
  } = params;

  const appUrl = getAppBaseUrl();
  const loginUrl = `${appUrl}/login`;
  const formattedDate = new Date(eventDate).toLocaleDateString("en-IN", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const fromEmail =
    process.env.SMTP_FROM ||
    (process.env.SMTP_USER ? `"Venuza Support" <${process.env.SMTP_USER}>` : `"Venuza Support" <noreply@venuza.in>`);
  const subject = `🎉 Enquiry Confirmed (${enquiryNumber}) & Your Venuza Account Access`;

  const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Enquiry Details & Account Access</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 20px; }
    .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0, 0, 0, 0.06); border: 1px solid #e2e8f0; }
    .header { background: linear-gradient(135deg, #e11d48 0%, #be123c 100%); color: #ffffff; padding: 32px 24px; text-align: center; }
    .header h1 { margin: 0 0 8px 0; font-size: 26px; font-weight: 800; letter-spacing: -0.5px; }
    .header p { margin: 0; font-size: 14px; opacity: 0.9; }
    .content { padding: 32px 24px; }
    .greeting { font-size: 18px; font-weight: 600; margin-bottom: 16px; }
    .intro { font-size: 15px; line-height: 1.6; color: #475569; margin-bottom: 24px; }
    
    .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; margin-bottom: 24px; }
    .card-title { font-size: 16px; font-weight: 700; color: #0f172a; margin: 0 0 16px 0; display: flex; align-items: center; gap: 8px; }
    
    .table-details { width: 100%; border-collapse: collapse; }
    .table-details td { padding: 8px 0; font-size: 14px; border-bottom: 1px dashed #e2e8f0; }
    .table-details td.label { font-weight: 600; color: #64748b; width: 40%; }
    .table-details td.val { font-weight: 600; color: #0f172a; }
    
    .creds-box { background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%); border: 2px solid #f59e0b; border-radius: 14px; padding: 24px; margin-bottom: 24px; }
    .creds-title { font-size: 17px; font-weight: 800; color: #92400e; margin: 0 0 8px 0; }
    .creds-note { font-size: 13.5px; color: #78350f; margin-bottom: 16px; line-height: 1.5; }
    .cred-row { background: #ffffff; border: 1px solid #fcd34d; border-radius: 8px; padding: 12px 16px; margin-bottom: 10px; display: flex; justify-content: space-between; align-items: center; }
    .cred-label { font-size: 13px; font-weight: 600; color: #6b7280; }
    .cred-value { font-size: 15px; font-weight: 800; color: #b45309; font-family: monospace; }
    
    .btn-container { text-align: center; margin: 28px 0; }
    .btn-login { display: inline-block; background: #e11d48; color: #ffffff !important; text-decoration: none; font-size: 15px; font-weight: 700; padding: 14px 32px; border-radius: 10px; box-shadow: 0 4px 12px rgba(225, 29, 72, 0.3); }
    
    .instructions-list { font-size: 14px; color: #475569; padding-left: 20px; line-height: 1.6; margin-bottom: 24px; }
    .instructions-list li { margin-bottom: 6px; }
    
    .footer { background: #f1f5f9; padding: 20px 24px; text-align: center; font-size: 13px; color: #64748b; border-top: 1px solid #e2e8f0; }
    .footer a { color: #e11d48; text-decoration: none; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <img src="cid:venuza-logo" alt="Venuza" width="60" height="60" style="display: block; margin: 0 auto 12px auto; width: 60px; height: 60px; object-fit: contain; border-radius: 14px; background: #FDF9F0; padding: 6px;" />
      <h1>VENUZA</h1>
      <p>Discover. Celebrate. Cherish.</p>
    </div>
    
    <div class="content">
      <div class="greeting">Dear ${customerName},</div>
      <p class="intro">
        Thank you for submitting your enquiry for <strong>${venueName}</strong>! Our venue coordinator will review your celebration plan and contact you shortly.
      </p>

      <!-- Enquiry Details Card -->
      <div class="card">
        <h3 class="card-title">📋 Your Enquiry Details</h3>
        <table class="table-details">
          <tr>
            <td class="label">Enquiry Reference</td>
            <td class="val" style="color: #e11d48; font-weight: 800;">${enquiryNumber}</td>
          </tr>
          <tr>
            <td class="label">Venue Name</td>
            <td class="val">${venueName}</td>
          </tr>
          <tr>
            <td class="label">Event Type</td>
            <td class="val">${eventType}</td>
          </tr>
          <tr>
            <td class="label">Event Date</td>
            <td class="val">${formattedDate}</td>
          </tr>
          <tr>
            <td class="label">Guest Count</td>
            <td class="val">${guestCount} Guests</td>
          </tr>
          <tr>
            <td class="label">Preferred Time</td>
            <td class="val">${preferredTime}</td>
          </tr>
          <tr>
            <td class="label">Estimated Budget</td>
            <td class="val">${budget}</td>
          </tr>
          <tr>
            <td class="label">Requested Services</td>
            <td class="val">${services.join(", ")}</td>
          </tr>
          ${
            message
              ? `<tr><td class="label">Special Note</td><td class="val">${message}</td></tr>`
              : ""
          }
        </table>
      </div>

      <!-- Auto Account Credentials & Login Instructions -->
      <div class="creds-box">
        <h3 class="creds-title">🔐 Your Auto-Generated Account & Login Credentials</h3>
        <p class="creds-note">
          ${
            isNewAccount
              ? "We have automatically created your Venuza Customer Account so you can track your enquiry, review official quotations, schedule site visits, and manage bookings anytime."
              : "An account with this email was already registered. As requested, your password has been securely updated to your phone number for convenient access."
          }
        </p>

        <div class="cred-row">
          <span class="cred-label">Login ID / Email:</span>
          <span class="cred-value">${customerEmail}</span>
        </div>
        <div class="cred-row">
          <span class="cred-label">Password:</span>
          <span class="cred-value">${customerPhone}</span>
        </div>
        
        <p style="font-size: 12px; color: #92400e; margin: 8px 0 0 0;">
          💡 <em>Your password is set to your phone number: <strong>${customerPhone}</strong>. You can change your password anytime in your Profile settings after logging in.</em>
        </p>
      </div>

      <!-- Login CTA Button -->
      <div class="btn-container">
        <a href="${loginUrl}" class="btn-login" target="_blank">Log In to Track Your Enquiry →</a>
      </div>

      <!-- Quick Instructions -->
      <h4 style="font-size: 14px; font-weight: 700; color: #0f172a; margin-bottom: 8px;">How to use your account:</h4>
      <ol class="instructions-list">
        <li>Click the button above or visit <a href="${loginUrl}">${loginUrl}</a>.</li>
        <li>Enter your <strong>Email</strong> (<code>${customerEmail}</code>) and <strong>Password</strong> (<code>${customerPhone}</code>).</li>
        <li>View live quotation status, download PDF estimates, and communicate directly with venue managers.</li>
        <li>Schedule free site visits and lock your celebration dates securely.</li>
      </ol>

      <p style="font-size: 13px; color: #64748b; line-height: 1.5;">
        If you have any questions or need immediate assistance, please call our 24x7 customer support helpline at <strong>+91 98765 43210</strong> or reply to this email.
      </p>
    </div>

    <div class="footer">
      <p style="margin: 0 0 6px 0;">© ${new Date().getFullYear()} <a href="${appUrl}" target="_blank">Venuza</a>. All rights reserved.</p>
      <p style="margin: 0;">Explore venues anytime at <a href="${appUrl}" target="_blank">${appUrl}</a></p>
    </div>
  </div>
</body>
</html>
  `.trim();

  const textContent = `
Dear ${customerName},

Thank you for submitting your enquiry for ${venueName}!

========================================
ENQUIRY DETAILS:
========================================
Enquiry Number: ${enquiryNumber}
Venue: ${venueName}
Event: ${eventType}
Date: ${formattedDate}
Guests: ${guestCount}
Time: ${preferredTime}
Budget: ${budget}
Services: ${services.join(", ")}
${message ? `Notes: ${message}\n` : ""}

========================================
YOUR VENUZA LOGIN CREDENTIALS:
========================================
${
  isNewAccount
    ? "Your account has been auto-created so you can track your enquiry and manage bookings."
    : "Your account password has been updated to your phone number as requested."
}

Login URL: ${loginUrl}
Email / Login ID: ${customerEmail}
Password: ${customerPhone} (Your phone number)

Instructions:
1. Visit ${loginUrl}
2. Sign in with your Email and Phone Number
3. View your enquiry status and quotations under 'My Enquiries'
4. You can change your password anytime in Profile Settings.

For support, call +91 98765 43210 or reply to this email.

Best regards,
Venuza Team
  `.trim();

  try {
    const transporter = createTransporter();

    if (transporter) {
      const info = await transporter.sendMail({
        from: fromEmail,
        to: customerEmail,
        subject,
        text: textContent,
        html: htmlContent,
        attachments: getVenuzaLogoAttachments(),
      });

      console.log(`[Mail] Email sent successfully to ${customerEmail}. Message ID: ${info.messageId}`);
      return { success: true, messageId: info.messageId };
    } else {
      // SMTP is not configured in environment variables.
      // Print detailed notification preview so developers can see credentials & instructions.
      console.log(`
=================================================================================
📧 [VENUZA EMAIL SERVICE - SIMULATED PREVIEW]
---------------------------------------------------------------------------------
To: ${customerEmail}
Subject: ${subject}
Enquiry ID: ${enquiryNumber}
Venue: ${venueName}

[ACCOUNT CREDENTIALS AUTO-GENERATED/UPDATED]:
Login URL: ${loginUrl}
Login ID / Email: ${customerEmail}
Password: ${customerPhone} (Phone number)
Account Status: ${isNewAccount ? "Newly Created" : "Password Updated (Phone number)"}

ℹ️ Note: To send real emails, please set SMTP_USER and SMTP_PASS in your .env.local
=================================================================================
      `);

      return {
        success: true,
        preview: true,
        message: "Email simulated (SMTP not configured in environment variables)",
      };
    }
  } catch (error: any) {
    console.error("[Mail] Failed to send email:", error.message);
    return { success: false, error: error.message };
  }
}

export interface SendAdminEnquiryEmailParams {
  adminEmail?: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  enquiryNumber: string;
  venueName: string;
  eventType: string;
  eventDate: string | Date;
  guestCount: number;
  preferredTime?: string;
  budget?: string;
  services?: string[];
  message?: string | null;
}

/**
 * Send instant new-enquiry notification email to the Platform Admin.
 */
export async function sendAdminEnquiryNotificationEmail(params: SendAdminEnquiryEmailParams) {
  const {
    adminEmail,
    customerName,
    customerEmail,
    customerPhone,
    enquiryNumber,
    venueName,
    eventType,
    eventDate,
    guestCount,
    preferredTime = "Evening",
    budget = "Not Specified",
    services = ["Venue"],
    message,
  } = params;

  const recipientEmail =
    adminEmail || process.env.ADMIN_EMAIL || process.env.SMTP_USER;

  if (!recipientEmail) {
    console.warn("[Mail] Admin notification skipped: no ADMIN_EMAIL or SMTP_USER configured.");
    return { success: false, error: "No admin recipient email configured" };
  }

  const appUrl = getAppBaseUrl();
  const adminEnquiryUrl = `${appUrl}/admin/enquiries?search=${encodeURIComponent(enquiryNumber)}`;
  const formattedDate = new Date(eventDate).toLocaleDateString("en-IN", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const fromEmail =
    process.env.SMTP_FROM ||
    (process.env.SMTP_USER ? `"Venuza Alerts" <${process.env.SMTP_USER}>` : `"Venuza Alerts" <noreply@venuza.in>`);
  const subject = `🔔 New Venue Enquiry (${enquiryNumber}) — ${venueName}`;

  const cleanPhone = customerPhone.replace(/\D/g, "");
  const whatsappUrl = `https://wa.me/${cleanPhone.length === 10 ? "91" + cleanPhone : cleanPhone}`;

  const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>New Customer Enquiry Alert</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 20px; }
    .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0, 0, 0, 0.06); border: 1px solid #e2e8f0; }
    .header { background: linear-gradient(135deg, #58123F 0%, #9d174d 100%); color: #ffffff; padding: 28px 24px; text-align: center; }
    .header h1 { margin: 0 0 6px 0; font-size: 24px; font-weight: 800; }
    .header p { margin: 0; font-size: 13px; opacity: 0.9; }
    .content { padding: 28px 24px; }
    .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px; margin-bottom: 20px; }
    .card-title { font-size: 15px; font-weight: 700; color: #0f172a; margin: 0 0 12px 0; }
    .table-details { width: 100%; border-collapse: collapse; }
    .table-details td { padding: 7px 0; font-size: 14px; border-bottom: 1px dashed #e2e8f0; }
    .table-details td.label { font-weight: 600; color: #64748b; width: 38%; }
    .table-details td.val { font-weight: 600; color: #0f172a; }
    .btn-container { text-align: center; margin: 24px 0 8px 0; }
    .btn-admin { display: inline-block; background: #e11d48; color: #ffffff !important; text-decoration: none; font-size: 14px; font-weight: 700; padding: 12px 26px; border-radius: 10px; margin: 4px; }
    .btn-wa { display: inline-block; background: #10b981; color: #ffffff !important; text-decoration: none; font-size: 14px; font-weight: 700; padding: 12px 22px; border-radius: 10px; margin: 4px; }
    .footer { background: #f1f5f9; padding: 16px 24px; text-align: center; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <img src="cid:venuza-logo" alt="Venuza" width="56" height="56" style="display: block; margin: 0 auto 10px auto; width: 56px; height: 56px; object-fit: contain; border-radius: 14px; background: #FDF9F0; padding: 6px;" />
      <h1>VENUZA ADMIN ALERT</h1>
      <p>New Customer Venue Enquiry Received</p>
    </div>
    <div class="content">
      <div class="card">
        <h3 class="card-title">👤 Customer Contact Details</h3>
        <table class="table-details">
          <tr><td class="label">Customer Name</td><td class="val">${customerName}</td></tr>
          <tr><td class="label">Phone Number</td><td class="val"><a href="tel:${customerPhone}">${customerPhone}</a></td></tr>
          <tr><td class="label">Email Address</td><td class="val"><a href="mailto:${customerEmail}">${customerEmail}</a></td></tr>
        </table>
      </div>
      <div class="card">
        <h3 class="card-title">🏛️ Enquiry Summary</h3>
        <table class="table-details">
          <tr><td class="label">Enquiry Ref</td><td class="val" style="color: #e11d48;">${enquiryNumber}</td></tr>
          <tr><td class="label">Venue</td><td class="val">${venueName}</td></tr>
          <tr><td class="label">Event Type</td><td class="val">${eventType}</td></tr>
          <tr><td class="label">Event Date</td><td class="val">${formattedDate}</td></tr>
          <tr><td class="label">Preferred Time</td><td class="val">${preferredTime}</td></tr>
          <tr><td class="label">Guest Count</td><td class="val">${guestCount} Guests</td></tr>
          <tr><td class="label">Budget</td><td class="val">${budget}</td></tr>
          <tr><td class="label">Services</td><td class="val">${services.join(", ")}</td></tr>
          ${message ? `<tr><td class="label">Customer Note</td><td class="val">${message}</td></tr>` : ""}
        </table>
      </div>
      <div class="btn-container">
        <a href="${adminEnquiryUrl}" class="btn-admin" target="_blank">Open in Admin Console →</a>
        <a href="${whatsappUrl}" class="btn-wa" target="_blank">WhatsApp Customer</a>
      </div>
    </div>
    <div class="footer">
      © ${new Date().getFullYear()} Venuza Platform Administration
    </div>
  </div>
</body>
</html>
  `.trim();

  const textContent = `
NEW CUSTOMER ENQUIRY ALERT — ${enquiryNumber}

Customer: ${customerName}
Phone: ${customerPhone}
Email: ${customerEmail}

Venue: ${venueName}
Event: ${eventType} on ${formattedDate} (${preferredTime})
Guests: ${guestCount}
Budget: ${budget}
Services: ${services.join(", ")}
${message ? `Note: ${message}\n` : ""}
Manage in Admin Console: ${adminEnquiryUrl}
  `.trim();

  try {
    const transporter = createTransporter();

    if (transporter) {
      const info = await transporter.sendMail({
        from: fromEmail,
        to: recipientEmail,
        replyTo: customerEmail,
        subject,
        text: textContent,
        html: htmlContent,
        attachments: getVenuzaLogoAttachments(),
      });

      console.log(`[Mail] Admin alert sent successfully to ${recipientEmail}. Message ID: ${info.messageId}`);
      return { success: true, messageId: info.messageId, to: recipientEmail };
    } else {
      console.log(`
=================================================================================
📧 [VENUZA ADMIN EMAIL SERVICE - SIMULATED PREVIEW]
---------------------------------------------------------------------------------
To Admin: ${recipientEmail}
Subject: ${subject}
Customer: ${customerName} (${customerPhone} | ${customerEmail})
Venue: ${venueName} | Event: ${eventType} on ${formattedDate}
Admin URL: ${adminEnquiryUrl}
=================================================================================
      `);
      return {
        success: true,
        preview: true,
        to: recipientEmail,
        message: "Admin email simulated (SMTP not configured)",
      };
    }
  } catch (error: any) {
    console.error("[Mail] Failed to send admin alert email:", error.message);
    return { success: false, error: error.message };
  }
}

export interface SendVenueOwnerWelcomeEmailParams {
  ownerName: string;
  businessName: string;
  ownerEmail: string;
  phone: string;
  city: string;
  address: string;
  venueName: string;
  venueType: string;
}

/**
 * Send a branded welcome email when a new Venue Owner registers on Venuza.
 */
export async function sendVenueOwnerWelcomeEmail(params: SendVenueOwnerWelcomeEmailParams) {
  const {
    ownerName,
    businessName,
    ownerEmail,
    phone,
    city,
    address,
    venueName,
    venueType,
  } = params;

  const appUrl = getAppBaseUrl();
  const loginUrl = `${appUrl}/login`;

  const fromEmail =
    process.env.SMTP_FROM ||
    (process.env.SMTP_USER
      ? `"Venuza Partner Support" <${process.env.SMTP_USER}>`
      : `"Venuza Partner Support" <noreply@venuza.in>`);

  const subject = `✨ Welcome to Venuza, ${ownerName}! Your Partner Account & Venue Registration`;

  const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Welcome to Venuza Partner Network</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 20px; }
    .container { max-width: 620px; margin: 0 auto; background: #ffffff; border-radius: 18px; overflow: hidden; box-shadow: 0 8px 30px rgba(88, 18, 63, 0.08); border: 1px solid #e2e8f0; }
    .header { background: linear-gradient(135deg, #58123F 0%, #9d174d 60%, #e11d48 100%); color: #ffffff; padding: 36px 28px; text-align: center; }
    .header h1 { margin: 0 0 8px 0; font-size: 26px; font-weight: 800; letter-spacing: -0.4px; }
    .header p { margin: 0; font-size: 14px; color: #fde68a; font-weight: 600; letter-spacing: 0.4px; }
    .content { padding: 32px 28px; }
    .greeting { font-size: 20px; font-weight: 700; color: #0f172a; margin-bottom: 12px; }
    .intro { font-size: 15px; line-height: 1.65; color: #475569; margin-bottom: 24px; }
    .status-banner { background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%); border: 1px solid #f59e0b; border-radius: 12px; padding: 14px 18px; margin-bottom: 24px; font-size: 13.5px; color: #92400e; }
    .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; padding: 20px; margin-bottom: 24px; }
    .card-title { font-size: 15px; font-weight: 800; color: #58123F; margin: 0 0 14px 0; text-transform: uppercase; letter-spacing: 0.5px; }
    .table-details { width: 100%; border-collapse: collapse; }
    .table-details td { padding: 9px 0; font-size: 14px; border-bottom: 1px dashed #e2e8f0; vertical-align: top; }
    .table-details tr:last-child td { border-bottom: none; }
    .table-details td.label { font-weight: 600; color: #64748b; width: 38%; }
    .table-details td.val { font-weight: 700; color: #0f172a; }
    .steps { background: #fdf9f0; border: 1px solid #f3e8c8; border-radius: 14px; padding: 20px; margin-bottom: 26px; }
    .steps h4 { margin: 0 0 12px 0; font-size: 15px; font-weight: 700; color: #58123F; }
    .steps ol { margin: 0; padding-left: 20px; font-size: 14px; color: #475569; line-height: 1.65; }
    .steps li { margin-bottom: 8px; }
    .btn-container { text-align: center; margin: 28px 0 20px 0; }
    .btn-login { display: inline-block; background: linear-gradient(135deg, #e11d48 0%, #be123c 100%); color: #ffffff !important; text-decoration: none; font-size: 15px; font-weight: 700; padding: 14px 34px; border-radius: 12px; box-shadow: 0 6px 16px rgba(225, 29, 72, 0.28); }
    .link-box { text-align: center; font-size: 13px; color: #64748b; margin-bottom: 20px; }
    .link-box a { color: #e11d48; font-weight: 600; text-decoration: none; }
    .footer { background: #f1f5f9; padding: 20px 24px; text-align: center; font-size: 12.5px; color: #64748b; border-top: 1px solid #e2e8f0; line-height: 1.6; }
    .footer a { color: #e11d48; font-weight: 600; text-decoration: none; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <img src="cid:venuza-logo" alt="Venuza" width="64" height="64" style="display: block; margin: 0 auto 14px auto; width: 64px; height: 64px; object-fit: contain; border-radius: 16px; background: #FDF9F0; padding: 6px;" />
      <h1>Welcome to Venuza!</h1>
      <p>Discover. Celebrate. Cherish.</p>
    </div>

    <div class="content">
      <div class="greeting">Dear ${ownerName},</div>
      <p class="intro">
        Welcome to the <strong>Venuza Venue Partner Network</strong>! Thank you for registering <strong>${venueName}</strong> under <strong>${businessName}</strong>. We are thrilled to partner with you in helping families and event planners discover and book unforgettable celebrations.
      </p>

      <div class="status-banner">
        ⏳ <strong>Verification Status: Pending Admin Review</strong> — Our onboarding team is reviewing your venue details and will activate your public listing shortly.
      </div>

      <div class="card">
        <h3 class="card-title">🏛️ Registration Summary</h3>
        <table class="table-details">
          <tr>
            <td class="label">Partner Name</td>
            <td class="val">${ownerName}</td>
          </tr>
          <tr>
            <td class="label">Business Name</td>
            <td class="val">${businessName}</td>
          </tr>
          <tr>
            <td class="label">Primary Venue</td>
            <td class="val" style="color: #e11d48;">${venueName} (${venueType})</td>
          </tr>
          <tr>
            <td class="label">City &amp; Location</td>
            <td class="val">${address}, ${city}</td>
          </tr>
          <tr>
            <td class="label">Login Email</td>
            <td class="val">${ownerEmail}</td>
          </tr>
          <tr>
            <td class="label">Registered Phone</td>
            <td class="val">${phone}</td>
          </tr>
        </table>
      </div>

      <div class="steps">
        <h4>🚀 What Happens Next?</h4>
        <ol>
          <li><strong>Admin Verification:</strong> Our team verifies your venue profile and approves your partner account.</li>
          <li><strong>Go Live on Venuza:</strong> Once approved, <strong>${venueName}</strong> appears to customers searching for celebration venues on <a href="${appUrl}" target="_blank" style="color: #e11d48; font-weight: 600;">${appUrl}</a>.</li>
          <li><strong>Manage Enquiries &amp; Bookings:</strong> Sign in anytime to track leads, send professional quotations, manage bookings, and grow your revenue.</li>
        </ol>
      </div>

      <div class="btn-container">
        <a href="${loginUrl}" class="btn-login" target="_blank">Log In to Partner Portal →</a>
      </div>

      <div class="link-box">
        Direct Login Link: <a href="${loginUrl}" target="_blank">${loginUrl}</a><br />
        Venuza Website: <a href="${appUrl}" target="_blank">${appUrl}</a>
      </div>

      <p style="font-size: 13px; color: #64748b; line-height: 1.6; margin-bottom: 0;">
        Need help onboarding or updating your listing? Simply reply to this email or contact our Partner Support team anytime.
      </p>
    </div>

    <div class="footer">
      <p style="margin: 0 0 6px 0;">© ${new Date().getFullYear()} <a href="${appUrl}" target="_blank">Venuza</a>. All rights reserved.</p>
      <p style="margin: 0;">Visit us at <a href="${appUrl}" target="_blank">${appUrl}</a></p>
    </div>
  </div>
</body>
</html>
  `.trim();

  const textContent = `
Welcome to Venuza, ${ownerName}!

Thank you for registering your venue on the Venuza Partner Network.

REGISTRATION SUMMARY:
- Partner Name: ${ownerName}
- Business Name: ${businessName}
- Primary Venue: ${venueName} (${venueType})
- Location: ${address}, ${city}
- Login Email: ${ownerEmail}
- Phone: ${phone}
- Status: Pending Admin Verification

WHAT HAPPENS NEXT:
1. Our team reviews and approves your venue listing.
2. Once approved, your venue goes live on ${appUrl}.
3. Log in to your Partner Portal to view enquiries, quotations, bookings, and packages.

Partner Login URL: ${loginUrl}
Venuza Website: ${appUrl}

Warm regards,
Venuza Partner Support Team
  `.trim();

  try {
    const transporter = createTransporter();

    if (transporter) {
      const info = await transporter.sendMail({
        from: fromEmail,
        to: ownerEmail,
        subject,
        text: textContent,
        html: htmlContent,
        attachments: getVenuzaLogoAttachments(),
      });

      console.log(`[Mail] Venue Owner welcome email sent to ${ownerEmail}. Message ID: ${info.messageId}`);
      return { success: true, messageId: info.messageId };
    } else {
      console.log(`
=================================================================================
📧 [VENUZA PARTNER WELCOME EMAIL - SIMULATED PREVIEW]
---------------------------------------------------------------------------------
To: ${ownerEmail}
Subject: ${subject}
Owner: ${ownerName} | Business: ${businessName}
Venue: ${venueName} (${venueType}) - ${city}
Login URL: ${loginUrl}
Website URL: ${appUrl}
=================================================================================
      `);
      return {
        success: true,
        preview: true,
        message: "Owner welcome email simulated (SMTP not configured)",
      };
    }
  } catch (error: any) {
    console.error("[Mail] Failed to send venue owner welcome email:", error.message);
    return { success: false, error: error.message };
  }
}

export interface SendPasswordResetEmailParams {
  userName: string;
  email: string;
  role?: string;
  resetToken: string;
  expiresMinutes?: number;
}

/**
 * Send a secure password reset email containing a single-use token link.
 */
export async function sendPasswordResetEmail(params: SendPasswordResetEmailParams) {
  const { userName, email, role = "USER", resetToken, expiresMinutes = 30 } = params;

  const appUrl = getAppBaseUrl();
  const resetUrl = `${appUrl}/reset-password?token=${encodeURIComponent(resetToken)}`;
  const loginUrl = role === "ADMIN" ? `${appUrl}/admin/login` : `${appUrl}/login`;

  const fromEmail =
    process.env.SMTP_FROM ||
    (process.env.SMTP_USER
      ? `"Venuza Security" <${process.env.SMTP_USER}>`
      : `"Venuza Security" <noreply@venuza.in>`);

  const subject = "🔐 Reset Your Venuza Password";

  const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Reset Your Venuza Password</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 20px; }
    .container { max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 18px; overflow: hidden; box-shadow: 0 8px 30px rgba(0, 0, 0, 0.06); border: 1px solid #e2e8f0; }
    .header { background: linear-gradient(135deg, #58123F 0%, #9d174d 60%, #e11d48 100%); color: #ffffff; padding: 32px 24px; text-align: center; }
    .header h1 { margin: 0 0 6px 0; font-size: 24px; font-weight: 800; }
    .header p { margin: 0; font-size: 13.5px; color: #fde68a; font-weight: 600; }
    .content { padding: 32px 26px; }
    .greeting { font-size: 18px; font-weight: 700; color: #0f172a; margin-bottom: 12px; }
    .intro { font-size: 15px; line-height: 1.6; color: #475569; margin-bottom: 22px; }
    .btn-container { text-align: center; margin: 28px 0; }
    .btn-reset { display: inline-block; background: linear-gradient(135deg, #e11d48 0%, #be123c 100%); color: #ffffff !important; text-decoration: none; font-size: 15px; font-weight: 700; padding: 14px 34px; border-radius: 12px; box-shadow: 0 6px 16px rgba(225, 29, 72, 0.28); }
    .notice { background: #fffbeb; border: 1px solid #fcd34d; border-radius: 12px; padding: 14px 16px; font-size: 13px; color: #92400e; line-height: 1.5; margin-bottom: 20px; }
    .fallback { font-size: 12px; color: #64748b; word-break: break-all; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px; margin-bottom: 16px; }
    .fallback a { color: #e11d48; text-decoration: none; }
    .footer { background: #f1f5f9; padding: 18px 24px; text-align: center; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; }
    .footer a { color: #e11d48; text-decoration: none; font-weight: 600; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <img src="cid:venuza-logo" alt="Venuza" width="58" height="58" style="display: block; margin: 0 auto 12px auto; width: 58px; height: 58px; object-fit: contain; border-radius: 14px; background: #FDF9F0; padding: 6px;" />
      <h1>Password Reset Request</h1>
      <p>Venuza Account Security</p>
    </div>

    <div class="content">
      <div class="greeting">Hello ${userName || "there"},</div>
      <p class="intro">
        We received a request to reset the password for your Venuza account (<strong>${email}</strong>). Click the button below to choose a new password:
      </p>

      <div class="btn-container">
        <a href="${resetUrl}" class="btn-reset" target="_blank">Reset My Password →</a>
      </div>

      <div class="notice">
        ⏳ <strong>Important:</strong> This reset link is valid for <strong>${expiresMinutes} minutes</strong> and can only be used once. If you did not request a password reset, you can safely ignore this email—your password will remain unchanged.
      </div>

      <div class="fallback">
        If the button does not work, copy and paste this link into your browser:<br />
        <a href="${resetUrl}" target="_blank">${resetUrl}</a>
      </div>

      <p style="font-size: 13px; color: #64748b; margin-bottom: 0;">
        After resetting your password, you can sign in anytime at <a href="${loginUrl}" style="color: #e11d48; font-weight: 600;">${loginUrl}</a>.
      </p>
    </div>

    <div class="footer">
      <p style="margin: 0 0 6px 0;">© ${new Date().getFullYear()} <a href="${appUrl}" target="_blank">Venuza</a>. All rights reserved.</p>
      <p style="margin: 0;">Visit <a href="${appUrl}" target="_blank">${appUrl}</a></p>
    </div>
  </div>
</body>
</html>
  `.trim();

  const textContent = `
Hello ${userName || "there"},

We received a request to reset your Venuza account password (${email}).

Reset your password using this link (expires in ${expiresMinutes} minutes):
${resetUrl}

If you did not request this, you can safely ignore this email and your password will remain unchanged.

Sign in anytime at: ${loginUrl}
Venuza Website: ${appUrl}
  `.trim();

  try {
    const transporter = createTransporter();

    if (transporter) {
      const info = await transporter.sendMail({
        from: fromEmail,
        to: email,
        subject,
        text: textContent,
        html: htmlContent,
        attachments: getVenuzaLogoAttachments(),
      });

      console.log(`[Mail] Password reset email sent to ${email}. Message ID: ${info.messageId}`);
      return { success: true, messageId: info.messageId };
    } else {
      console.log(`
=================================================================================
📧 [VENUZA PASSWORD RESET EMAIL - SIMULATED PREVIEW]
---------------------------------------------------------------------------------
To: ${email}
Subject: ${subject}
Reset Link: ${resetUrl}
Expires in: ${expiresMinutes} minutes
=================================================================================
      `);
      return {
        success: true,
        preview: true,
        message: "Password reset email simulated (SMTP not configured)",
      };
    }
  } catch (error: any) {
    console.error("[Mail] Failed to send password reset email:", error.message);
    return { success: false, error: error.message };
  }
}
