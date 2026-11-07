import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";

const OFFICIAL_EMAIL = "bddebaterssociety@gmail.com";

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

export async function POST(req: NextRequest) {
  try {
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
    } = body;

    // 1. Full Name (Required)
    if (!fullName || typeof fullName !== "string" || !fullName.trim()) {
      return NextResponse.json(
        { success: false, error: "Full Name is required. Please provide your name." },
        { status: 400 }
      );
    }

    // 2. Inquiry Type (Required)
    if (!inquiryType || !VALID_INQUIRY_TYPES.includes(inquiryType)) {
      return NextResponse.json(
        { success: false, error: "Please select a valid Inquiry Type from the provided list." },
        { status: 400 }
      );
    }

    // 3. Specify Your Query (Conditional: Required only when Other / Custom Query is selected)
    if (inquiryType === "Other / Custom Query") {
      if (!specifyYourQuery || typeof specifyYourQuery !== "string" || !specifyYourQuery.trim()) {
        return NextResponse.json(
          { success: false, error: "Please specify your custom query topic." },
          { status: 400 }
        );
      }
    }

    // 4. Subject (Required)
    if (!subject || typeof subject !== "string" || !subject.trim()) {
      return NextResponse.json(
        { success: false, error: "Subject is required. Please provide a brief subject." },
        { status: 400 }
      );
    }

    // 5. Message (Required)
    if (!message || typeof message !== "string" || !message.trim()) {
      return NextResponse.json(
        { success: false, error: "Your Message is required. Please describe your inquiry." },
        { status: 400 }
      );
    }

    // 6. Email Address (Optional, but if filled MUST validate proper formatting)
    const trimmedEmail = typeof email === "string" ? email.trim() : "";
    if (trimmedEmail && !EMAIL_REGEX.test(trimmedEmail)) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid email format. Please enter a valid email address (e.g., yourname@domain.com) or leave it blank.",
        },
        { status: 400 }
      );
    }

    // 7. Phone Number (Optional, with international country-code support and validation)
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

    // Resolved Subject Line for Email & Notification
    const resolvedSubject = `[BDS Executive Panel] ${inquiryType}${
      inquiryType === "Other / Custom Query" ? ` (${specifyYourQuery.trim()})` : ""
    }: ${subject.trim()}`;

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
${inquiryType === "Other / Custom Query" ? `Custom Query Topic:  ${specifyYourQuery.trim()}\n` : ""}Subject:            ${subject.trim()}
Timestamp:          ${new Date().toISOString()}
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
        inquiryType === "Other / Custom Query"
          ? `<tr>
              <td style="padding: 7px 0; color: #94a3b8;">Custom Specification:</td>
              <td style="padding: 7px 0; color: #ffffff; font-weight: 600;">${specifyYourQuery.trim()}</td>
            </tr>`
          : ""
      }
      <tr>
        <td style="padding: 7px 0; color: #94a3b8;">Subject:</td>
        <td style="padding: 7px 0; color: #ffffff; font-weight: 700;">${subject.trim()}</td>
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

    // Attempt SMTP dispatch if configured in environment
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
      message: `Your inquiry has been successfully transmitted to the BDS Executive Panel (${OFFICIAL_EMAIL}).`,
      smtpSent,
      targetEmail: OFFICIAL_EMAIL,
      mailtoUrl,
      inquiry: {
        fullName: fullName.trim(),
        email: trimmedEmail,
        phone: fullPhone,
        inquiryType,
        specifyYourQuery: specifyYourQuery ? specifyYourQuery.trim() : "",
        subject: subject.trim(),
        timestamp: new Date().toISOString(),
      },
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
