"use client";

import React, { useState, useEffect } from "react";
import { siteContent } from "@/content/siteContent";
import {
  Phone,
  Mail,
  Send,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  ShieldCheck,
  RotateCw,
} from "lucide-react";

const INQUIRY_TYPES = [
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

const COUNTRY_CODES = [
  { code: "+880", label: "BD (+880)" },
  { code: "+1", label: "US/CA (+1)" },
  { code: "+44", label: "UK (+44)" },
  { code: "+91", label: "IN (+91)" },
  { code: "+60", label: "MY (+60)" },
  { code: "+65", label: "SG (+65)" },
  { code: "+61", label: "AU (+61)" },
  { code: "+971", label: "AE (+971)" },
  { code: "+966", label: "SA (+966)" },
  { code: "+49", label: "DE (+49)" },
  { code: "+33", label: "FR (+33)" },
  { code: "+81", label: "JP (+81)" },
];

export default function ContactPage() {
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    phone: "",
    countryCode: "+880",
    inquiryType: "Executive Query",
    specifyYourQuery: "",
    message: "",
    // Anti-Spam & Bot Protection Fields
    bds_hp_address: "",
    hp_website: "",
    challengeAnswer: "",
  });

  const [challenge, setChallenge] = useState<{ question: string; token: string } | null>(null);
  const [isLoadingChallenge, setIsLoadingChallenge] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<{
    fullName?: string;
    email?: string;
    phone?: string;
    inquiryType?: string;
    specifyYourQuery?: string;
    message?: string;
    challengeAnswer?: string;
    form?: string;
  }>({});

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successData, setSuccessData] = useState<{
    message: string;
    targetEmail: string;
    mailtoUrl: string;
  } | null>(null);

  // Fetch human verification challenge on mount
  const fetchChallenge = async () => {
    setIsLoadingChallenge(true);
    try {
      const res = await fetch("/api/contact", { cache: "no-store" });
      const data = await res.json();
      if (data.success && data.challenge) {
        setChallenge(data.challenge);
        setFormData((prev) => ({ ...prev, challengeAnswer: "" }));
      }
    } catch (err) {
      console.warn("Could not load challenge dynamically:", err);
    } finally {
      setIsLoadingChallenge(false);
    }
  };

  useEffect(() => {
    fetchChallenge();
  }, []);

  // Email validation regex (RFC 5322 compliant)
  const emailRegex =
    /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

  // Phone number digits validation
  const phoneDigitsRegex = /^[0-9\-\s\(\)]{7,15}$/;

  const validate = () => {
    const errors: typeof fieldErrors = {};

    // 1. Full Name (Required)
    if (!formData.fullName.trim()) {
      errors.fullName = "Full Name is required.";
    } else if (formData.fullName.trim().length > 100) {
      errors.fullName = "Full Name cannot exceed 100 characters.";
    }

    // 2. Email Address (Optional, but if filled MUST validate proper formatting)
    if (formData.email.trim()) {
      if (!emailRegex.test(formData.email.trim())) {
        errors.email = "Please enter a valid email address (e.g. yourname@domain.com).";
      }
    }

    // 3. Phone Number (Optional, with country-code support and validation)
    if (formData.phone.trim()) {
      const fullPhone = `${formData.countryCode} ${formData.phone.trim()}`;
      const digitsOnly = fullPhone.replace(/\D/g, "");
      if (digitsOnly.length < 8 || digitsOnly.length > 15 || !phoneDigitsRegex.test(formData.phone.trim())) {
        errors.phone = "Please enter a valid phone number (7–15 digits).";
      }
    }

    // 4. Inquiry Type (Required)
    if (!formData.inquiryType) {
      errors.inquiryType = "Please select an inquiry type.";
    }

    // 5. Specify Your Query (Conditional: Required only when Other / Custom Query is selected)
    if (formData.inquiryType === "Other / Custom Query" && !formData.specifyYourQuery.trim()) {
      errors.specifyYourQuery = "Please specify your query topic.";
    }

    // 6. Your Message (Required)
    if (!formData.message.trim()) {
      errors.message = "Your Message is required.";
    } else if (formData.message.trim().length < 10) {
      errors.message = "Message must be at least 10 characters long.";
    }

    // 7. Human Verification Challenge
    if (!formData.challengeAnswer.trim()) {
      errors.challengeAnswer = "Please answer the security math question.";
    } else if (isNaN(parseInt(formData.challengeAnswer.trim(), 10))) {
      errors.challengeAnswer = "Please enter a valid number.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    setFieldErrors({});

    try {
      const payload = {
        fullName: formData.fullName,
        email: formData.email,
        phone: formData.phone,
        countryCode: formData.countryCode,
        inquiryType: formData.inquiryType,
        specifyYourQuery: formData.specifyYourQuery,
        message: formData.message,
        // Anti-Spam Parameters
        bds_hp_address: formData.bds_hp_address,
        hp_website: formData.hp_website,
        challengeToken: challenge?.token || "",
        challengeAnswer: formData.challengeAnswer,
      };

      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        // If challenge was rejected, refresh the challenge
        fetchChallenge();
        throw new Error(data.error || "Failed to submit inquiry. Please try again.");
      }

      setSuccessData({
        message: data.message,
        targetEmail: data.targetEmail || "bddebaterssociety@gmail.com",
        mailtoUrl: data.mailtoUrl,
      });
    } catch (err: any) {
      setFieldErrors({ form: err.message || "Failed to transmit message. Please check connection." });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 sm:space-y-8 px-2 sm:px-4">
      {/* 1. Contact Us – Clean Header Section */}
      <div className="border-b border-slate-200/80 dark:border-white/10 pb-5 sm:pb-6 space-y-1.5 sm:space-y-2">
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-[#0B2545] dark:text-white font-editorial-en leading-tight">
          Contact Us
        </h1>
        <p className="text-xs sm:text-sm md:text-base text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
          Official executive contacts, club affiliation inquiries, and debate circuit coordination.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
        {/* 2. Official Contact Information (Streamlined, Executive Panel) */}
        <div className="lg:col-span-5 editorial-card rounded-2xl sm:rounded-3xl p-5 sm:p-7 space-y-5 sm:space-y-6 text-[#0B2545] dark:text-white self-start lg:sticky lg:top-28">
          <div>
            <h2 className="font-bold text-base sm:text-lg font-editorial-en text-slate-900 dark:text-white">
              Official Executive Contacts
            </h2>
          </div>

          <ul className="space-y-4 text-xs sm:text-sm">
            {/* Official Contact Numbers with Executive Roles */}
            <li className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                <Phone className="w-4 h-4" />
              </div>
              <div className="space-y-2 flex-1">
                <strong className="block text-slate-900 dark:text-white font-semibold text-xs sm:text-sm">
                  Executive Phone Lines
                </strong>
                <div className="space-y-2">
                  {/* Chairman */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/60 dark:border-white/10">
                    <div>
                      <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                        Chairman
                      </span>
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        Zaman Apple
                      </span>
                    </div>
                    <a
                      href="tel:01407402144"
                      className="font-mono text-xs sm:text-sm font-bold text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1"
                    >
                      <span>01407402144</span>
                    </a>
                  </div>

                  {/* Deputy Chairman */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/60 dark:border-white/10">
                    <div>
                      <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                        Deputy Chairman
                      </span>
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        Soumitra Rakshit
                      </span>
                    </div>
                    <a
                      href="tel:01534685138"
                      className="font-mono text-xs sm:text-sm font-bold text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1"
                    >
                      <span>01534685138</span>
                    </a>
                  </div>
                </div>
              </div>
            </li>

            {/* Official Email */}
            <li className="flex items-start gap-3 pt-2 border-t border-slate-200/60 dark:border-white/10">
              <div className="w-8 h-8 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shrink-0 mt-0.5">
                <Mail className="w-4 h-4" />
              </div>
              <div className="space-y-0.5 flex-1">
                <strong className="block text-slate-900 dark:text-white font-semibold text-xs sm:text-sm">
                  Official Email Address
                </strong>
                <a
                  href="mailto:bddebaterssociety@gmail.com"
                  className="font-mono text-xs sm:text-sm font-bold text-cyan-700 dark:text-cyan-400 hover:underline break-all block"
                >
                  bddebaterssociety@gmail.com
                </a>
              </div>
            </li>

            {/* Instagram Profile */}
            <li className="flex items-start gap-3 pt-2 border-t border-slate-200/60 dark:border-white/10">
              <div className="w-8 h-8 rounded-xl bg-pink-500/10 text-pink-600 dark:text-pink-400 flex items-center justify-center shrink-0 mt-0.5">
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                </svg>
              </div>
              <div className="space-y-0.5 flex-1">
                <strong className="block text-slate-900 dark:text-white font-semibold text-xs sm:text-sm">
                  Official Instagram
                </strong>
                <a
                  href="https://www.instagram.com/BangladeshDebatersSociety"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs sm:text-sm font-semibold text-pink-600 dark:text-pink-400 hover:underline inline-flex items-center gap-1.5"
                >
                  <span>@bangladeshdebaterssociety</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </li>

            {/* Facebook Page */}
            <li className="flex items-start gap-3 pt-2 border-t border-slate-200/60 dark:border-white/10">
              <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 mt-0.5">
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                </svg>
              </div>
              <div className="space-y-0.5 flex-1">
                <strong className="block text-slate-900 dark:text-white font-semibold text-xs sm:text-sm">
                  Official Facebook
                </strong>
                <a
                  href={siteContent.socials.facebook}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs sm:text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1.5"
                >
                  <span>facebook.com/BangladeshDebatersSociety</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </li>
          </ul>
        </div>

        {/* 3. Submit Your Message – Clean Form with Anti-Spam Security */}
        <div className="lg:col-span-7 editorial-card rounded-2xl sm:rounded-3xl p-5 sm:p-7 space-y-5 sm:space-y-6 text-[#0B2545] dark:text-white">
          <div>
            <h2 className="font-bold text-base sm:text-lg font-editorial-en text-slate-900 dark:text-white">
              Submit Your Message
            </h2>
          </div>

          {successData ? (
            <div className="p-5 sm:p-6 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="font-bold text-emerald-900 dark:text-emerald-200 text-sm sm:text-base">
                    Message Sent Successfully
                  </h3>
                  <p className="text-xs sm:text-sm text-emerald-800 dark:text-emerald-300 leading-relaxed">
                    Your inquiry has been submitted and transmitted to the Executive Panel (
                    <strong className="font-mono">{successData.targetEmail}</strong>). We will review your message and respond through your provided contact information.
                  </p>
                </div>
              </div>

              {/* Direct Mailto Fallback Action */}
              <div className="pt-2 border-t border-emerald-200/60 dark:border-emerald-800/60 flex flex-col sm:flex-row items-center gap-2.5">
                <a
                  href={successData.mailtoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition"
                >
                  <Mail className="w-4 h-4" />
                  <span>Open Copy in Email Client</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setSuccessData(null);
                    setFormData({
                      fullName: "",
                      email: "",
                      phone: "",
                      countryCode: "+880",
                      inquiryType: "Executive Query",
                      specifyYourQuery: "",
                      message: "",
                      bds_hp_address: "",
                      hp_website: "",
                      challengeAnswer: "",
                    });
                    setFieldErrors({});
                    fetchChallenge();
                  }}
                  className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs sm:text-sm font-bold transition text-center"
                >
                  Submit Another Inquiry
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4 text-xs sm:text-sm">
              {/* Invisible Honeypot Inputs to Trap Automated Bots */}
              <div className="hidden" aria-hidden="true" style={{ display: "none" }}>
                <input
                  type="text"
                  name="bds_hp_address"
                  value={formData.bds_hp_address}
                  onChange={(e) => setFormData({ ...formData, bds_hp_address: e.target.value })}
                  tabIndex={-1}
                  autoComplete="off"
                />
                <input
                  type="text"
                  name="hp_website"
                  value={formData.hp_website}
                  onChange={(e) => setFormData({ ...formData, hp_website: e.target.value })}
                  tabIndex={-1}
                  autoComplete="off"
                />
              </div>

              {fieldErrors.form && (
                <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                  <span>{fieldErrors.form}</span>
                </div>
              )}

              {/* 1. Full Name (Required) */}
              <div>
                <label className="block font-bold mb-1.5 text-slate-700 dark:text-slate-300">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.fullName}
                  onChange={(e) => {
                    setFormData({ ...formData, fullName: e.target.value });
                    if (fieldErrors.fullName) setFieldErrors({ ...fieldErrors, fullName: undefined });
                  }}
                  placeholder="Your full name"
                  className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border ${
                    fieldErrors.fullName
                      ? "border-rose-500 ring-1 ring-rose-500 bg-rose-50/30"
                      : "border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80"
                  } text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 dark:focus:ring-amber-400/20`}
                />
                {fieldErrors.fullName && (
                  <p className="text-[10.5px] text-rose-600 dark:text-rose-400 mt-1">{fieldErrors.fullName}</p>
                )}
              </div>

              {/* 2. Email Address (Optional, validated, anti-disposable) & 3. Phone Number (Optional, validated) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold mb-1.5 text-slate-700 dark:text-slate-300">
                    Email Address <span className="text-slate-400 font-normal text-xs">(Optional)</span>
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => {
                      setFormData({ ...formData, email: e.target.value });
                      if (fieldErrors.email) setFieldErrors({ ...fieldErrors, email: undefined });
                    }}
                    placeholder="name@domain.com"
                    className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border ${
                      fieldErrors.email
                        ? "border-rose-500 ring-1 ring-rose-500 bg-rose-50/30"
                        : "border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80"
                  } text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 dark:focus:ring-amber-400/20`}
                  />
                  {fieldErrors.email ? (
                    <p className="text-[10.5px] text-rose-600 dark:text-rose-400 mt-1">{fieldErrors.email}</p>
                  ) : (
                    <p className="text-[10px] text-slate-500 mt-1">If provided, must be a valid non-disposable email.</p>
                  )}
                </div>

                <div>
                  <label className="block font-bold mb-1.5 text-slate-700 dark:text-slate-300">
                    Phone Number <span className="text-slate-400 font-normal text-xs">(Optional)</span>
                  </label>
                  <div className="flex gap-1.5">
                    <select
                      value={formData.countryCode}
                      onChange={(e) => setFormData({ ...formData, countryCode: e.target.value })}
                      className="min-h-[44px] px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-xs focus:outline-none focus:ring-2 focus:ring-amber-400/20 shrink-0 cursor-pointer"
                    >
                      {COUNTRY_CODES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => {
                        setFormData({ ...formData, phone: e.target.value });
                        if (fieldErrors.phone) setFieldErrors({ ...fieldErrors, phone: undefined });
                      }}
                      placeholder="01407402144"
                      className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border ${
                        fieldErrors.phone
                          ? "border-rose-500 ring-1 ring-rose-500 bg-rose-50/30"
                          : "border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80"
                      } text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 dark:focus:ring-amber-400/20 font-mono`}
                    />
                  </div>
                  {fieldErrors.phone ? (
                    <p className="text-[10.5px] text-rose-600 dark:text-rose-400 mt-1">{fieldErrors.phone}</p>
                  ) : (
                    <p className="text-[10px] text-slate-500 mt-1">Include country code if outside Bangladesh.</p>
                  )}
                </div>
              </div>

              {/* 4. Inquiry Type (Required, 15 items) */}
              <div>
                <label className="block font-bold mb-1.5 text-slate-700 dark:text-slate-300">
                  Inquiry Type <span className="text-rose-500">*</span>
                </label>
                <select
                  value={formData.inquiryType}
                  onChange={(e) => {
                    setFormData({ ...formData, inquiryType: e.target.value });
                    if (fieldErrors.inquiryType) setFieldErrors({ ...fieldErrors, inquiryType: undefined });
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 dark:focus:ring-amber-400/20 font-medium cursor-pointer"
                >
                  {INQUIRY_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>

              {/* 5. Specify Your Query (Conditional: only when 'Other / Custom Query' is selected) */}
              {formData.inquiryType === "Other / Custom Query" && (
                <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 space-y-1.5 transition-all">
                  <label className="block text-xs font-bold text-amber-900 dark:text-amber-300">
                    Specify Your Query <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.specifyYourQuery}
                    onChange={(e) => {
                      setFormData({ ...formData, specifyYourQuery: e.target.value });
                      if (fieldErrors.specifyYourQuery) setFieldErrors({ ...fieldErrors, specifyYourQuery: undefined });
                    }}
                    placeholder="Specify the nature or topic of your custom inquiry..."
                    className={`w-full min-h-[42px] px-3.5 py-2 rounded-xl border ${
                      fieldErrors.specifyYourQuery
                        ? "border-rose-500 ring-1 ring-rose-500 bg-rose-50/40"
                        : "border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900"
                    } text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-400 text-xs sm:text-sm`}
                  />
                  {fieldErrors.specifyYourQuery && (
                    <p className="text-[10.5px] text-rose-600 dark:text-rose-400 font-medium">
                      {fieldErrors.specifyYourQuery}
                    </p>
                  )}
                  <p className="text-[10.5px] text-amber-700 dark:text-amber-400">
                    Provide a specific topic label for inquiries outside the standard options.
                  </p>
                </div>
              )}

              {/* 6. Your Message (Required, multiline) */}
              <div>
                <label className="block font-bold mb-1.5 text-slate-700 dark:text-slate-300">
                  Your Message <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={5}
                  required
                  value={formData.message}
                  onChange={(e) => {
                    setFormData({ ...formData, message: e.target.value });
                    if (fieldErrors.message) setFieldErrors({ ...fieldErrors, message: undefined });
                  }}
                  placeholder="Enter detailed information regarding your inquiry, tournament specifications, institutional context, or proposed coordination..."
                  className={`w-full px-3.5 py-2.5 rounded-xl border ${
                    fieldErrors.message
                      ? "border-rose-500 ring-1 ring-rose-500 bg-rose-50/30"
                      : "border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80"
                  } text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 dark:focus:ring-amber-400/20 leading-relaxed min-h-[120px]`}
                />
                {fieldErrors.message && (
                  <p className="text-[10.5px] text-rose-600 dark:text-rose-400 mt-1">{fieldErrors.message}</p>
                )}
              </div>

              {/* 7. Human Verification / Anti-Bot Security Card */}
              <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      Human Verification
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold border border-emerald-500/20">
                      Bot Defense
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={fetchChallenge}
                    disabled={isLoadingChallenge}
                    title="Reload challenge"
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition"
                  >
                    <RotateCw className={`w-3.5 h-3.5 ${isLoadingChallenge ? "animate-spin" : ""}`} />
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                  <label className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                    Please solve:{" "}
                    <span className="font-mono font-bold text-slate-900 dark:text-amber-400 text-sm px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 inline-block">
                      {challenge?.question ? `${challenge.question} = ?` : "Loading..."}
                    </span>
                  </label>
                  <input
                    type="number"
                    required
                    value={formData.challengeAnswer}
                    onChange={(e) => {
                      setFormData({ ...formData, challengeAnswer: e.target.value });
                      if (fieldErrors.challengeAnswer) setFieldErrors({ ...fieldErrors, challengeAnswer: undefined });
                    }}
                    placeholder="Enter answer"
                    className={`w-28 min-h-[38px] px-3 py-1.5 rounded-xl border ${
                      fieldErrors.challengeAnswer
                        ? "border-rose-500 ring-1 ring-rose-500 bg-rose-50/40"
                        : "border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    } text-slate-900 dark:text-white font-mono text-center font-bold text-xs focus:outline-none focus:ring-2 focus:ring-amber-400`}
                  />
                </div>
                {fieldErrors.challengeAnswer && (
                  <p className="text-[10.5px] text-rose-600 dark:text-rose-400 font-medium">
                    {fieldErrors.challengeAnswer}
                  </p>
                )}
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  Protects official BDS executive channels against automated bot attacks and fake email submissions.
                </p>
              </div>

              {/* Form Submission Button */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full sm:w-auto min-h-[44px] px-8 rounded-full bg-[#0B2545] hover:bg-[#134074] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-[#0B2545] font-bold text-xs sm:text-sm shadow-md active:scale-95 transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white dark:border-slate-950/30 dark:border-t-slate-950 rounded-full animate-spin"></span>
                    <span>Transmitting Message...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Send Message</span>
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
