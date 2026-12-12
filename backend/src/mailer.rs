use lettre::message::{Mailbox, MultiPart};
use lettre::transport::smtp::authentication::Credentials;
use lettre::{AsyncSmtpTransport, AsyncTransport, Message, Tokio1Executor};
use serde_json::json;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum MailProvider {
    Brevo,
    Resend,
    Smtp,
}

impl MailProvider {
    pub fn as_str(self) -> &'static str {
        match self {
            MailProvider::Brevo => "brevo",
            MailProvider::Resend => "resend",
            MailProvider::Smtp => "smtp",
        }
    }
}

fn non_empty_env(key: &str) -> Option<String> {
    std::env::var(key)
        .ok()
        .map(|v| v.trim().to_string())
        .filter(|v| !v.is_empty())
}

fn has_brevo_config() -> bool {
    non_empty_env("BREVO_API_KEY").is_some()
}

fn has_resend_config() -> bool {
    non_empty_env("RESEND_API_KEY").is_some()
}

fn has_smtp_config() -> bool {
    non_empty_env("SMTP_HOST").is_some()
        && non_empty_env("SMTP_USER").is_some()
        && non_empty_env("SMTP_PASS").is_some()
}

pub fn detect_mail_provider() -> Option<MailProvider> {
    if let Some(forced) = non_empty_env("MAIL_PROVIDER") {
        match forced.to_ascii_lowercase().as_str() {
            "brevo" if has_brevo_config() => return Some(MailProvider::Brevo),
            "resend" if has_resend_config() => return Some(MailProvider::Resend),
            "smtp" if has_smtp_config() => return Some(MailProvider::Smtp),
            _ => {}
        }
    }

    if has_brevo_config() {
        Some(MailProvider::Brevo)
    } else if has_resend_config() {
        Some(MailProvider::Resend)
    } else if has_smtp_config() {
        Some(MailProvider::Smtp)
    } else {
        None
    }
}

pub fn active_provider_name() -> Option<&'static str> {
    detect_mail_provider().map(|p| p.as_str())
}

pub fn is_mail_configured() -> bool {
    detect_mail_provider().is_some()
}

fn escape_html(s: &str) -> String {
    s.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&#39;")
}

fn build_otp_email_content(
    recipient_name: &str,
    otp_code: &str,
    ttl_minutes: u64,
) -> (String, String, String) {
    let subject = format!("{otp_code} is your BDS Desk verification code");
    let safe_name = if recipient_name.trim().is_empty() {
        "Executive"
    } else {
        recipient_name.trim()
    };

    let text_body = format!(
        "Hi {safe_name},\n\n\
Use this 6-digit verification code to reset your BDS Desk password:\n\n\
{otp_code}\n\n\
This code expires in {ttl_minutes} minutes.\n\
If you didn't request a password reset, you can safely ignore this email.\n"
    );

    let html_body = format!(
        r#"<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px 20px; background-color: #ffffff; color: #0f172a; border: 1px solid #e2e8f0; border-radius: 12px;">
  <h2 style="margin: 0 0 12px 0; font-size: 18px; font-weight: 700; color: #0f172a;">Reset your password</h2>
  <p style="margin: 0 0 16px 0; font-size: 14px; line-height: 1.5; color: #334155;">Hi {name}, use the 6-digit code below to reset your BDS Desk password:</p>
  <div style="margin: 20px 0; padding: 16px; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; text-align: center;">
    <span style="font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 28px; font-weight: 700; letter-spacing: 0.25em; color: #0f172a;">{code}</span>
  </div>
  <p style="margin: 0 0 8px 0; font-size: 13px; line-height: 1.5; color: #475569;">This code expires in {ttl_minutes} minutes.</p>
  <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #64748b;">If you didn't request this, you can safely ignore this email.</p>
</div>"#,
        name = escape_html(safe_name),
        code = escape_html(otp_code),
    );

    (subject, text_body, html_body)
}

pub async fn send_otp_email(
    http_client: &reqwest::Client,
    to_email: &str,
    recipient_name: &str,
    otp_code: &str,
    ttl_minutes: u64,
) -> Result<&'static str, String> {
    let provider = detect_mail_provider()
        .ok_or_else(|| "No email provider is configured on the server.".to_string())?;

    let (subject, text_body, html_body) =
        build_otp_email_content(recipient_name, otp_code, ttl_minutes);

    match provider {
        MailProvider::Brevo => {
            send_via_brevo(http_client, to_email, &subject, &text_body, &html_body).await?;
            Ok("brevo")
        }
        MailProvider::Resend => {
            send_via_resend(http_client, to_email, &subject, &text_body, &html_body).await?;
            Ok("resend")
        }
        MailProvider::Smtp => {
            send_via_smtp(to_email, &subject, &text_body, &html_body).await?;
            Ok("smtp")
        }
    }
}

async fn send_via_brevo(
    http_client: &reqwest::Client,
    to_email: &str,
    subject: &str,
    text_body: &str,
    html_body: &str,
) -> Result<(), String> {
    let api_key =
        non_empty_env("BREVO_API_KEY").ok_or_else(|| "Missing BREVO_API_KEY.".to_string())?;
    let from_email = non_empty_env("MAIL_FROM_EMAIL")
        .or_else(|| non_empty_env("SMTP_USER"))
        .unwrap_or_else(|| "bddebaterssociety@gmail.com".to_string());
    let from_name = non_empty_env("MAIL_FROM_NAME").unwrap_or_else(|| "BDS Desk".to_string());

    let res = http_client
        .post("https://api.brevo.com/v3/smtp/email")
        .header("api-key", api_key)
        .header("accept", "application/json")
        .json(&json!({
            "sender": { "name": from_name, "email": from_email },
            "to": [{ "email": to_email }],
            "subject": subject,
            "htmlContent": html_body,
            "textContent": text_body,
        }))
        .send()
        .await
        .map_err(|_| "Could not reach email delivery service.".to_string())?;

    if !res.status().is_success() {
        let status = res.status().as_u16();
        let body = res.text().await.unwrap_or_default();
        tracing::warn!("Brevo email dispatch failed (status {status}): {body}");
        return Err("Email provider rejected the verification message.".to_string());
    }

    Ok(())
}

async fn send_via_resend(
    http_client: &reqwest::Client,
    to_email: &str,
    subject: &str,
    text_body: &str,
    html_body: &str,
) -> Result<(), String> {
    let api_key =
        non_empty_env("RESEND_API_KEY").ok_or_else(|| "Missing RESEND_API_KEY.".to_string())?;
    let from = non_empty_env("MAIL_FROM").unwrap_or_else(|| {
        match non_empty_env("MAIL_FROM_EMAIL") {
            Some(email) => {
                let name =
                    non_empty_env("MAIL_FROM_NAME").unwrap_or_else(|| "BDS Desk".to_string());
                format!("{name} <{email}>")
            }
            None => "BDS Desk <onboarding@resend.dev>".to_string(),
        }
    });

    let res = http_client
        .post("https://api.resend.com/emails")
        .bearer_auth(api_key)
        .json(&json!({
            "from": from,
            "to": [to_email],
            "subject": subject,
            "html": html_body,
            "text": text_body,
        }))
        .send()
        .await
        .map_err(|_| "Could not reach email delivery service.".to_string())?;

    if !res.status().is_success() {
        let status = res.status().as_u16();
        let body = res.text().await.unwrap_or_default();
        tracing::warn!("Resend email dispatch failed (status {status}): {body}");
        return Err("Email provider rejected the verification message.".to_string());
    }

    Ok(())
}

async fn send_via_smtp(
    to_email: &str,
    subject: &str,
    text_body: &str,
    html_body: &str,
) -> Result<(), String> {
    let host = non_empty_env("SMTP_HOST").ok_or_else(|| "Missing SMTP_HOST.".to_string())?;
    let user = non_empty_env("SMTP_USER").ok_or_else(|| "Missing SMTP_USER.".to_string())?;
    let pass = non_empty_env("SMTP_PASS").ok_or_else(|| "Missing SMTP_PASS.".to_string())?;
    let port: u16 = non_empty_env("SMTP_PORT")
        .and_then(|s| s.parse().ok())
        .unwrap_or(587);
    let secure = non_empty_env("SMTP_SECURE").as_deref() == Some("true");

    let from_header = non_empty_env("MAIL_FROM").unwrap_or_else(|| {
        let name = non_empty_env("MAIL_FROM_NAME").unwrap_or_else(|| "BDS Desk".to_string());
        format!("{name} <{user}>")
    });

    let from_mbox = from_header
        .parse::<Mailbox>()
        .map_err(|_| "Invalid sender email configuration.".to_string())?;
    let to_mbox = to_email
        .parse::<Mailbox>()
        .map_err(|_| "Invalid recipient email address.".to_string())?;

    let email = Message::builder()
        .from(from_mbox)
        .to(to_mbox)
        .subject(subject)
        .multipart(MultiPart::alternative_plain_html(
            text_body.to_string(),
            html_body.to_string(),
        ))
        .map_err(|_| "Failed to build verification email.".to_string())?;

    let creds = Credentials::new(user, pass);
    let mailer = if secure {
        AsyncSmtpTransport::<Tokio1Executor>::relay(&host)
            .map(|b| b.port(port).credentials(creds).build())
    } else {
        AsyncSmtpTransport::<Tokio1Executor>::starttls_relay(&host)
            .map(|b| b.port(port).credentials(creds).build())
    }
    .map_err(|e| {
        tracing::warn!("SMTP transport error: {e}");
        "Failed to initialize SMTP connection.".to_string()
    })?;

    mailer.send(email).await.map_err(|e| {
        tracing::warn!("SMTP send error: {e}");
        "SMTP server rejected the verification message.".to_string()
    })?;

    Ok(())
}
