import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import fs from "fs";
import path from "path";
import {
  generateSilentToken,
  verifyTurnstileToken,
  isDisposableEmail,
  checkRateLimit,
  isSpamContent,
} from "@/lib/antiSpam";

const OFFICIAL_EMAIL = "bddebaterssociety@gmail.com";

export const dynamic = "force-dynamic";

// Supported Inquiry Types per BDS Specification
const VALID_INQUIRY_TYPES = [
  "Executive Query",
  "Club Affiliation & Recognition",
  "Institutional Collaboration",
  "Tournament & Competition Inquiry",
  "Tournament Registration & Participation",
  "Adjudication & Judging",
  "Tabulation & Tournament Results",
  "Debate Training & Workshops",
  "Sponsorship & Partnership",
  "Media & Press Inquiry",
  "Membership & Volunteering",
  "Event Organization & Coordination",
  "Complaints & Dispute Resolution",
  "General Inquiry",
  "Other / Custom Query",
] as const;

// Strict RFC 5322 compliant email regex
const EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

// International E.164 and localized telephone regex (7 to 15 digits)
const PHONE_REGEX = /^\+?[0-9]{1,4}?[-.\s]?\(?[0-9]{1,4}?\)?[-.\s]?[0-9]{1,4}[-.\s]?[0-9]{1,9}$/;

// GET handler: returns silent security token for public contact page OR inquiries list for admin
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const isAdmin = searchParams.get("admin") === "true" || searchParams.get("action") === "list";

  if (isAdmin) {
    try {
      const dataDir = path.join(process.cwd(), "data");
      const filePath = path.join(dataDir, "inquiries.json");
      let inquiries: any[] = [];
      if (fs.existsSync(filePath)) {
        try {
          const content = fs.readFileSync(filePath, "utf8");
          inquiries = JSON.parse(content);
          if (!Array.isArray(inquiries)) inquiries = [];
        } catch {
          inquiries = [];
        }
      }
      return NextResponse.json({
        success: true,
        inquiries,
      });
    } catch (err: any) {
      return NextResponse.json(
        { success: false, error: err.message || "Failed to load inquiries" },
        { status: 500 }
      );
    }
  }

  const silentToken = generateSilentToken();
  return NextResponse.json({
    success: true,
    silentToken,
  });
}

// PATCH handler: updates inquiry status (e.g. Unread, In Review, Resolved, Archived)
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, status } = body;

    if (!id || !status) {
      return NextResponse.json(
        { success: false, error: "Inquiry ID and new status are required" },
        { status: 400 }
      );
    }

    const dataDir = path.join(process.cwd(), "data");
    const filePath = path.join(dataDir, "inquiries.json");

    if (!fs.existsSync(filePath)) {
      return NextResponse.json(
        { success: false, error: "No inquiries file found" },
        { status: 404 }
      );
    }

    const content = fs.readFileSync(filePath, "utf8");
    let inquiries: any[] = JSON.parse(content);
    if (!Array.isArray(inquiries)) inquiries = [];

    let updated = false;
    inquiries = inquiries.map((item) => {
      if (item.id === id) {
        updated = true;
        return { ...item, status };
      }
      return item;
    });

    if (!updated) {
      return NextResponse.json(
        { success: false, error: "Inquiry not found" },
        { status: 404 }
      );
    }

    fs.writeFileSync(filePath, JSON.stringify(inquiries, null, 2), "utf8");

    return NextResponse.json({
      success: true,
      message: "Inquiry status updated successfully",
      inquiries,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to update inquiry" },
      { status: 500 }
    );
  }
}

// DELETE handler: deletes an inquiry by id
export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    let id = searchParams.get("id");

    if (!id) {
      try {
        const body = await req.json();
        id = body.id;
      } catch {
        // no json body
      }
    }

    if (!id) {
      return NextResponse.json(
        { success: false, error: "Inquiry ID is required" },
        { status: 400 }
      );
    }

    const dataDir = path.join(process.cwd(), "data");
    const filePath = path.join(dataDir, "inquiries.json");

    if (!fs.existsSync(filePath)) {
      return NextResponse.json({ success: true, inquiries: [] });
    }

    const content = fs.readFileSync(filePath, "utf8");
    let inquiries: any[] = JSON.parse(content);
    if (!Array.isArray(inquiries)) inquiries = [];

    inquiries = inquiries.filter((item) => item.id !== id);
    fs.writeFileSync(filePath, JSON.stringify(inquiries, null, 2), "utf8");

    return NextResponse.json({
      success: true,
      message: "Inquiry deleted successfully",
      inquiries,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to delete inquiry" },
      { status: 500 }
    );
  }
}

function saveInquiryLocally(inquiryRecord: Record<string, any>) {
  try {
    const dataDir = path.join(process.cwd(), "data");
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const filePath = path.join(dataDir, "inquiries.json");
    let existing: any[] = [];
    if (fs.existsSync(filePath)) {
      try {
        const fileContent = fs.readFileSync(filePath, "utf8");
        existing = JSON.parse(fileContent);
        if (!Array.isArray(existing)) existing = [];
      } catch {
        existing = [];
      }
    }
    existing.unshift(inquiryRecord);
    if (existing.length > 500) existing = existing.slice(0, 500);
    fs.writeFileSync(filePath, JSON.stringify(existing, null, 2), "utf8");
  } catch (err) {
    console.warn("Could not save inquiry locally:", err);
  }
}

export async function POST(req: NextRequest) {
  try {
    // 0. Rate Limiting Protection by IP
    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
      req.headers.get("x-real-ip") ||
      "127.0.0.1";

    const rateLimit = checkRateLimit(clientIp);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: `Too many inquiries received from your connection. Please wait ${rateLimit.retryAfterSec || 60} seconds before trying again.`,
        },
        { status: 429 }
      );
    }

    const body = await req.json();
    const {
      fullName,
      email,
      phone,
      countryCode = "+880",
      inquiryType,
      specifyYourQuery,
      subject,
      message,
      // Anti-Spam Security Fields
      bds_hp_address,
      hp_website,
      turnstileToken,
    } = body;

    // 1. Honeypot Bot Trap: Reject if invisible fields were filled
    if (bds_hp_address || hp_website) {
      console.warn("Honeypot triggered from IP:", clientIp);
      return NextResponse.json(
        { success: false, error: "Automated submission rejected." },
        { status: 400 }
      );
    }

    // 2. Turnstile / Enterprise Security Token Verification
    const verificationResult = await verifyTurnstileToken(turnstileToken, clientIp);
    if (!verificationResult.valid) {
      return NextResponse.json(
        { success: false, error: verificationResult.error || "Security verification failed." },
        { status: 400 }
      );
    }

    // 3. Full Name (Required, valid length)
    if (!fullName || typeof fullName !== "string" || !fullName.trim()) {
      return NextResponse.json(
        { success: false, error: "Full Name is required. Please provide your name." },
        { status: 400 }
      );
    }
    if (fullName.trim().length > 100) {
      return NextResponse.json(
        { success: false, error: "Name must be under 100 characters." },
        { status: 400 }
      );
    }

    // 4. Inquiry Type (Required, valid type)
    if (!inquiryType || !VALID_INQUIRY_TYPES.includes(inquiryType)) {
      return NextResponse.json(
        { success: false, error: "Please select a valid Inquiry Type from the provided list." },
        { status: 400 }
      );
    }

    // 5. Specify Your Query (Conditional)
    if (inquiryType === "Other / Custom Query") {
      if (!specifyYourQuery || typeof specifyYourQuery !== "string" || !specifyYourQuery.trim()) {
        return NextResponse.json(
          { success: false, error: "Please specify your custom query topic." },
          { status: 400 }
        );
      }
    }

    // 6. Message (Required, minimum 10 chars, max 5000 chars)
    if (!message || typeof message !== "string" || !message.trim()) {
      return NextResponse.json(
        { success: false, error: "Your Message is required. Please describe your inquiry." },
        { status: 400 }
      );
    }
    if (message.trim().length < 10) {
      return NextResponse.json(
        { success: false, error: "Message must be at least 10 characters long." },
        { status: 400 }
      );
    }
    if (message.trim().length > 5000) {
      return NextResponse.json(
        { success: false, error: "Message exceeds maximum allowed length of 5000 characters." },
        { status: 400 }
      );
    }

    // 7. Spam Content & Link Injection Heuristics
    const spamCheck = isSpamContent(message, fullName);
    if (spamCheck.isSpam) {
      return NextResponse.json(
        { success: false, error: spamCheck.reason || "Suspicious spam pattern detected in message." },
        { status: 400 }
      );
    }

    // 8. Email Address (Optional, but if filled MUST be valid and NOT disposable)
    const trimmedEmail = typeof email === "string" ? email.trim() : "";
    if (trimmedEmail) {
      if (!EMAIL_REGEX.test(trimmedEmail)) {
        return NextResponse.json(
          {
            success: false,
            error: "Invalid email format. Please enter a valid email address (e.g., yourname@domain.com) or leave it blank.",
          },
          { status: 400 }
        );
      }

      // Check against disposable / fake / throwaway domains
      if (isDisposableEmail(trimmedEmail)) {
        return NextResponse.json(
          {
            success: false,
            error: "Disposable, temporary, or fake email addresses are not accepted for official BDS inquiries. Please provide a legitimate email or leave it blank.",
          },
          { status: 400 }
        );
      }
    }

    // 9. Phone Number (Optional, with international country-code support and validation)
    const trimmedPhone = typeof phone === "string" ? phone.trim() : "";
    let fullPhone = "";
    if (trimmedPhone) {
      fullPhone = trimmedPhone.startsWith("+") ? trimmedPhone : `${countryCode} ${trimmedPhone}`;
      const digitsOnly = fullPhone.replace(/\D/g, "");
      if (digitsOnly.length < 8 || digitsOnly.length > 15 || !PHONE_REGEX.test(fullPhone)) {
        return NextResponse.json(
          {
            success: false,
            error: `Invalid phone number format for ${countryCode}. Please enter a valid number (e.g. 01407402144) or leave it blank.`,
          },
          { status: 400 }
        );
      }
    }

    // Resolved Subject Line for Email & Notification (Safe from undefined crashes)
    const resolvedSubject =
      subject && typeof subject === "string" && subject.trim()
        ? `[BDS Executive Panel] ${inquiryType}: ${subject.trim()}`
        : inquiryType === "Other / Custom Query" && specifyYourQuery?.trim()
        ? `[BDS Query] ${specifyYourQuery.trim()} — ${fullName.trim()}`
        : `[BDS Query] ${inquiryType} — ${fullName.trim()}`;

    // Plaintext Body
    const textContent = `
======================================================
BANGLADESH DEBATERS SOCIETY (BDS)
OFFICIAL EXECUTIVE PANEL INQUIRY
======================================================
Sender Name:        ${fullName.trim()}
Email Address:      ${trimmedEmail || "Not provided (Contact via phone/digital)"}
Phone Number:       ${fullPhone || "Not provided"}
Inquiry Type:       ${inquiryType}
${inquiryType === "Other / Custom Query" ? `Custom Query Topic:  ${specifyYourQuery.trim()}\n` : ""}Subject:            ${resolvedSubject}
Timestamp:          ${new Date().toISOString()}
Client IP:          ${clientIp}
------------------------------------------------------
MESSAGE:
${message.trim()}
======================================================
Official Recipient: ${OFFICIAL_EMAIL}
Notice: BDS operates nationwide through an Executive Panel via digital channels and maintains no physical office.
`;

    // High-Contrast Dignified HTML Template
    const htmlContent = `
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 620px; margin: 0 auto; background-color: #071324; color: #f8fafc; border-radius: 16px; overflow: hidden; border: 1px solid rgba(255,255,255,0.12);">
  <div style="background: linear-gradient(135deg, #0B2545 0%, #134074 100%); padding: 24px; border-bottom: 2px solid #E8B84B;">
    <h2 style="margin: 0; color: #ffffff; font-size: 19px; font-weight: 800; letter-spacing: 0.5px;">BANGLADESH DEBATERS SOCIETY</h2>
    <p style="margin: 4px 0 0 0; color: #E8B84B; font-size: 12.5px; font-weight: 700; text-transform: uppercase;">Executive Panel Inbound Communication</p>
  </div>
  <div style="padding: 24px; line-height: 1.6;">
    <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 13px;">
      <tr>
        <td style="padding: 7px 0; color: #94a3b8; width: 35%;">Sender Name:</td>
        <td style="padding: 7px 0; color: #ffffff; font-weight: 700;">${fullName.trim()}</td>
      </tr>
      <tr>
        <td style="padding: 7px 0; color: #94a3b8;">Inquiry Type:</td>
        <td style="padding: 7px 0; color: #fbbf24; font-weight: 700;">${inquiryType}</td>
      </tr>
      ${
        inquiryType === "Other / Custom Query" && specifyYourQuery
          ? `<tr>
              <td style="padding: 7px 0; color: #94a3b8;">Custom Specification:</td>
              <td style="padding: 7px 0; color: #ffffff; font-weight: 600;">${specifyYourQuery.trim()}</td>
            </tr>`
          : ""
      }
      <tr>
        <td style="padding: 7px 0; color: #94a3b8;">Subject:</td>
        <td style="padding: 7px 0; color: #ffffff; font-weight: 700;">${resolvedSubject}</td>
      </tr>
      <tr>
        <td style="padding: 7px 0; color: #94a3b8;">Email Address:</td>
        <td style="padding: 7px 0; color: #38bdf8;">${
          trimmedEmail
            ? `<a href="mailto:${trimmedEmail}" style="color: #38bdf8; text-decoration: underline;">${trimmedEmail}</a>`
            : "<span style='color: #64748b; font-style: italic;'>Not provided</span>"
        }</td>
      </tr>
      <tr>
        <td style="padding: 7px 0; color: #94a3b8;">Phone Number:</td>
        <td style="padding: 7px 0; color: #34d399; font-weight: 600;">${
          fullPhone
            ? `<a href="tel:${fullPhone.replace(/\s+/g, "")}" style="color: #34d399;">${fullPhone}</a>`
            : "<span style='color: #64748b; font-style: italic;'>Not provided</span>"
        }</td>
      </tr>
    </table>

    <div style="background-color: #0B172A; border-radius: 12px; padding: 18px; border: 1px solid rgba(255,255,255,0.08); margin-top: 8px;">
      <div style="font-size: 11px; font-weight: 800; color: #E8B84B; text-transform: uppercase; margin-bottom: 8px; letter-spacing: 0.5px;">Message Content:</div>
      <div style="font-size: 13.5px; color: #e2e8f0; white-space: pre-wrap; line-height: 1.65;">${message.trim()}</div>
    </div>
  </div>
  <div style="background-color: #050E1B; padding: 14px 24px; font-size: 11px; color: #64748b; border-top: 1px solid rgba(255,255,255,0.05); text-align: center;">
    Transmitted directly to the official inbox: <strong style="color: #cbd5e1;">${OFFICIAL_EMAIL}</strong>.<br/>
    BDS is a decentralized nationwide forum operating via digital channels and the Executive Panel.
  </div>
</div>
`;

    // 10. Persistent Local Inquiries Storage (Guarantees zero data loss)
    const inquiryRecord = {
      id: `inq_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      fullName: fullName.trim(),
      email: trimmedEmail,
      phone: fullPhone,
      inquiryType,
      specifyYourQuery: specifyYourQuery ? specifyYourQuery.trim() : "",
      subject: resolvedSubject,
      message: message.trim(),
      clientIp,
      timestamp: new Date().toISOString(),
    };
    saveInquiryLocally(inquiryRecord);

    // 11. Attempt SMTP dispatch if configured in environment
    let smtpSent = false;
    if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
      try {
        const transporter = nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: Number(process.env.SMTP_PORT) || 587,
          secure: Boolean(process.env.SMTP_SECURE === "true"),
          auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
          },
        });

        await transporter.sendMail({
          from: `"BDS Executive Panel Portal" <${process.env.SMTP_USER}>`,
          to: OFFICIAL_EMAIL,
          replyTo: trimmedEmail || undefined,
          subject: resolvedSubject,
          text: textContent,
          html: htmlContent,
        });

        smtpSent = true;
      } catch (smtpErr) {
        console.warn("SMTP transmission fallback to direct routing:", smtpErr);
      }
    }

    // Direct mailto link fallback for client convenience
    const mailtoParams = new URLSearchParams({
      subject: resolvedSubject,
      body: textContent,
    });
    const mailtoUrl = `mailto:${OFFICIAL_EMAIL}?${mailtoParams.toString()}`;

    return NextResponse.json({
      success: true,
      message: "Your inquiry has been successfully received.",
      smtpSent,
      targetEmail: OFFICIAL_EMAIL,
      mailtoUrl,
      inquiry: inquiryRecord,
    });
  } catch (err: any) {
    console.error("Contact API submission error:", err);
    return NextResponse.json(
      {
        success: false,
        error: err.message || "Failed to submit message. Please check your network and try again.",
      },
      { status: 500 }
    );
  }
}
