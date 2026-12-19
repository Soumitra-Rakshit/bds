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

pub fn build_otp_email_content(
    recipient_name: &str,
    otp_code: &str,
    ttl_minutes: u64,
) -> (String, String, String) {
    let subject = format!("{otp_code} is your BDS password reset code");
    let safe_name = if recipient_name.trim().is_empty() {
        "Member"
    } else {
        recipient_name.trim()
    };

    let text_body = format!(
        "Hi {safe_name},\n\n\
Enter this 6-digit code to verify your identity and set a new password for your Bangladesh Debaters Society account:\n\n\
{otp_code}\n\n\
This code expires in {ttl_minutes} minutes. Don't share it with anyone.\n\
If you didn't request a password reset, you can safely ignore this email.\n\n\
Bangladesh Debaters Society\n"
    );

    let html_body = format!(
        r#"<div style="margin: 0; padding: 28px 16px; background-color: #F4F6F9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <div style="max-width: 520px; margin: 0 auto; background-color: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 14px; overflow: hidden;">
    <div style="height: 4px; background-color: #1E3A8A;"></div>
    <div style="padding: 28px 28px 24px 28px;">
      <div style="font-size: 13px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: #1E3A8A; margin-bottom: 14px;">
        Bangladesh Debaters Society
      </div>
      <h1 style="margin: 0 0 10px 0; font-size: 22px; font-weight: 700; color: #0F172A; line-height: 1.3;">
        Password reset code
      </h1>
      <p style="margin: 0 0 22px 0; font-size: 15px; line-height: 1.55; color: #334155;">
        Hi {name}, enter this 6-digit code to verify your identity and set a new password for your account.
      </p>
      <div style="margin: 0 0 22px 0; padding: 20px 16px; background-color: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 10px; text-align: center;">
        <span style="font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 32px; font-weight: 700; letter-spacing: 0.28em; color: #0F172A;">{code}</span>
      </div>
      <p style="margin: 0; font-size: 13px; line-height: 1.55; color: #475569;">
        This code expires in {ttl_minutes} minutes. Don&#39;t share it with anyone. If you didn&#39;t request a password reset, you can safely ignore this email.
      </p>
    </div>
    <div style="padding: 14px 28px; background-color: #F8FAFC; border-top: 1px solid #E2E8F0; font-size: 12px; color: #64748B;">
      Bangladesh Debaters Society
    </div>
  </div>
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

pub fn build_login_otp_email_content(
    recipient_name: &str,
    otp_code: &str,
    ip_address: &str,
    ttl_minutes: u64,
) -> (String, String, String) {
    let subject = format!("{otp_code} is your BDS login verification code");
    let safe_name = if recipient_name.trim().is_empty() {
        "Member"
    } else {
        recipient_name.trim()
    };

    let text_body = format!(
        "Hi {safe_name},\n\n\
A sign-in attempt to the Bangladesh Debaters Society Executive Desk was made from a new IP address ({ip_address}).\n\n\
Enter this 6-digit verification code to approve this IP and complete your sign-in:\n\n\
{otp_code}\n\n\
This code expires in {ttl_minutes} minutes. Once verified, you won't need an OTP when signing in from this IP again.\n\
If this wasn't you, please change your password immediately.\n\n\
Bangladesh Debaters Society\n"
    );

    let html_body = format!(
        r#"<div style="margin: 0; padding: 28px 16px; background-color: #F4F6F9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <div style="max-width: 520px; margin: 0 auto; background-color: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 14px; overflow: hidden;">
    <div style="height: 4px; background-color: #1E3A8A;"></div>
    <div style="padding: 28px 28px 24px 28px;">
      <div style="font-size: 13px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: #1E3A8A; margin-bottom: 14px;">
        Bangladesh Debaters Society
      </div>
      <h1 style="margin: 0 0 10px 0; font-size: 22px; font-weight: 700; color: #0F172A; line-height: 1.3;">
        Verify new sign-in IP
      </h1>
      <p style="margin: 0 0 22px 0; font-size: 15px; line-height: 1.55; color: #334155;">
        Hi {name}, a sign-in attempt was made from a new IP address (<strong>{ip}</strong>). Enter this 6-digit code to verify your identity:
      </p>
      <div style="margin: 0 0 22px 0; padding: 20px 16px; background-color: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 10px; text-align: center;">
        <span style="font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 32px; font-weight: 700; letter-spacing: 0.28em; color: #0F172A;">{code}</span>
      </div>
      <p style="margin: 0; font-size: 13px; line-height: 1.55; color: #475569;">
        This code expires in {ttl_minutes} minutes. Once verified, you won&#39;t need an OTP when signing in from this IP again. If this wasn&#39;t you, change your password immediately.
      </p>
    </div>
    <div style="padding: 14px 28px; background-color: #F8FAFC; border-top: 1px solid #E2E8F0; font-size: 12px; color: #64748B;">
      Bangladesh Debaters Society
    </div>
  </div>
</div>"#,
        name = escape_html(safe_name),
        ip = escape_html(ip_address),
        code = escape_html(otp_code),
    );

    (subject, text_body, html_body)
}

pub async fn send_login_otp_email(
    http_client: &reqwest::Client,
    to_email: &str,
    recipient_name: &str,
    otp_code: &str,
    ip_address: &str,
    ttl_minutes: u64,
) -> Result<&'static str, String> {
    let provider = detect_mail_provider()
        .ok_or_else(|| "No email provider is configured on the server.".to_string())?;

    let (subject, text_body, html_body) =
        build_login_otp_email_content(recipient_name, otp_code, ip_address, ttl_minutes);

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
    let from_name = non_empty_env("MAIL_FROM_NAME")
        .unwrap_or_else(|| "Bangladesh Debaters Society".to_string());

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
                let name = non_empty_env("MAIL_FROM_NAME")
                    .unwrap_or_else(|| "Bangladesh Debaters Society".to_string());
                format!("{name} <{email}>")
            }
            None => "Bangladesh Debaters Society <onboarding@resend.dev>".to_string(),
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
        let name = non_empty_env("MAIL_FROM_NAME")
            .unwrap_or_else(|| "Bangladesh Debaters Society".to_string());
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
    let smtp_timeout = std::time::Duration::from_secs(10);
    let mailer = if secure {
        AsyncSmtpTransport::<Tokio1Executor>::relay(&host)
            .map(|b| b.port(port).timeout(Some(smtp_timeout)).credentials(creds).build())
    } else {
        AsyncSmtpTransport::<Tokio1Executor>::starttls_relay(&host)
            .map(|b| b.port(port).timeout(Some(smtp_timeout)).credentials(creds).build())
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
