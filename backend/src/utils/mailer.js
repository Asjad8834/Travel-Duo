const RESEND_API_URL = 'https://api.resend.com/emails';

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Builds a luxury Open Travel Passport HTML email with the 6-digit OTP
 * displayed as official perforated passport clearance stamps.
 */
function buildPassportOtpEmail({ name, email, otp, homeCity = 'Global Explorer' }) {
  const safeName = escapeHtml(name || 'Global Explorer');
  const safeCity = escapeHtml(homeCity || 'Global Explorer');
  const digits = String(otp).padStart(6, '0').split('');
  const issueDate = new Date().toLocaleDateString('en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).toUpperCase();

  const digitCells = digits
    .map(
      (d) => `
      <td align="center" style="padding: 0 4px;">
        <div style="
          width: 44px;
          height: 54px;
          line-height: 54px;
          background-color: #fbf7ef;
          border: 2px dashed #b99558;
          border-radius: 8px;
          font-family: 'Courier New', Courier, monospace;
          font-size: 28px;
          font-weight: 700;
          color: #13223f;
          text-align: center;
          box-shadow: 0 3px 8px rgba(32, 22, 10, 0.14);
        ">${d}</div>
      </td>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Travel-Duo Passport Verification Code</title>
</head>
<body style="margin:0; padding:0; background-color:#070c17; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#070c17; padding: 32px 14px;">
    <tr>
      <td align="center">
        <!-- Open Travel Passport Container -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 560px; border-radius: 22px; overflow: hidden; box-shadow: 0 24px 70px rgba(0, 0, 0, 0.72); border: 1px solid rgba(232, 196, 116, 0.28);">

          <!-- TOP HALF: EMBOSSED ROYAL NAVY LEATHER PASSPORT COVER -->
          <tr>
            <td style="background: linear-gradient(155deg, #122342 0%, #091326 100%); background-color: #0d1a33; padding: 34px 28px 28px 28px; text-align: center; border-bottom: 4px solid #060b16;">
              <!-- Inner Gold Frame -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border: 1px solid rgba(232, 196, 116, 0.3); border-radius: 14px; padding: 24px 18px;">
                <tr>
                  <td align="center">
                    <div style="font-family: Georgia, 'Times New Roman', serif; font-size: 26px; font-weight: 700; letter-spacing: 5px; color: #edd087; text-transform: uppercase;">
                      TRAVEL PASSPORT
                    </div>
                    <div style="width: 170px; height: 1px; background-color: rgba(237, 208, 135, 0.55); margin: 10px auto 18px auto;"></div>

                    <!-- Gold Foil Globe & Flight Crest -->
                    <div style="
                      display: inline-block;
                      width: 78px;
                      height: 78px;
                      line-height: 78px;
                      border-radius: 50%;
                      border: 2px solid #e5be69;
                      background-color: rgba(229, 190, 105, 0.08);
                      font-size: 32px;
                      color: #f3d58d;
                      margin-bottom: 16px;
                    ">&#9992;</div>

                    <div style="font-family: Georgia, 'Times New Roman', serif; font-size: 28px; font-weight: 700; color: #fae2a3; line-height: 1.2;">
                      ${safeName}
                    </div>
                    <div style="font-size: 10px; font-weight: 700; letter-spacing: 3.5px; color: rgba(237, 208, 135, 0.78); margin-top: 8px; text-transform: uppercase;">
                      &mdash; GLOBAL EXPLORER &mdash;
                    </div>

                    <!-- Gold e-Passport Biometric Symbol -->
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 16px auto 0 auto;">
                      <tr>
                        <td style="width: 12px; height: 2px; background-color: #e5be69;"></td>
                        <td style="padding: 2px 6px; border: 2px solid #e5be69; border-radius: 4px; font-size: 9px; color: #e5be69; font-weight: 700; letter-spacing: 1px;">&#9675;</td>
                        <td style="width: 12px; height: 2px; background-color: #e5be69;"></td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- BOTTOM HALF: WARM TEXTURED CREAM PARCHMENT VISA PAGE -->
          <tr>
            <td style="background-color: #efe2cc; padding: 28px 26px 30px 26px; color: #1f1a15;">

              <!-- Passport Metadata Strip -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-bottom: 1px solid rgba(45, 36, 27, 0.2); padding-bottom: 14px; margin-bottom: 22px;">
                <tr>
                  <td width="34%" align="center" style="border-right: 1px solid rgba(45, 36, 27, 0.18); padding: 0 6px;">
                    <div style="font-size: 9px; font-weight: 700; letter-spacing: 1.5px; color: #6a5c4b; text-transform: uppercase;">ISSUED</div>
                    <div style="font-family: 'Courier New', monospace; font-size: 12px; font-weight: 700; color: #1f1a15; margin-top: 3px;">${issueDate}</div>
                  </td>
                  <td width="33%" align="center" style="border-right: 1px solid rgba(45, 36, 27, 0.18); padding: 0 6px;">
                    <div style="font-size: 9px; font-weight: 700; letter-spacing: 1.5px; color: #6a5c4b; text-transform: uppercase;">HOME BASE</div>
                    <div style="font-size: 12px; font-weight: 700; color: #1f1a15; margin-top: 3px;">${safeCity.slice(0, 18)}</div>
                  </td>
                  <td width="33%" align="center" style="padding: 0 6px;">
                    <div style="font-size: 9px; font-weight: 700; letter-spacing: 1.5px; color: #6a5c4b; text-transform: uppercase;">CLEARANCE</div>
                    <div style="font-family: 'Courier New', monospace; font-size: 12px; font-weight: 700; color: #991b1b; margin-top: 3px;">OTP REQUIRED</div>
                  </td>
                </tr>
              </table>

              <!-- Section Heading -->
              <div style="text-align: center; font-size: 11px; font-weight: 800; letter-spacing: 3px; color: #2b2218; text-transform: uppercase; margin-bottom: 10px;">
                &#10022; PASSPORT VERIFICATION CODE &#10022;
              </div>
              <p style="text-align: center; font-size: 13px; line-height: 1.55; color: #4f4335; margin: 0 0 22px 0;">
                Enter this 6-digit security stamp inside <strong>Travel-Duo</strong> to activate your Passport, export HD Reels, and save your 3D journeys.
              </p>

              <!-- 6 Perforated Postage-Stamp OTP Boxes -->
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin: 0 auto 22px auto;">
                <tr>
                  ${digitCells}
                </tr>
              </table>

              <!-- Official Inked Visa Approval Stamp -->
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin: 0 auto 18px auto;">
                <tr>
                  <td align="center" style="
                    border: 2px dashed #991b1b;
                    border-radius: 10px;
                    padding: 7px 18px;
                    background-color: rgba(153, 27, 27, 0.05);
                  ">
                    <div style="font-family: 'Courier New', monospace; font-size: 10px; font-weight: 700; letter-spacing: 2px; color: #991b1b; text-transform: uppercase;">
                      &#9733; VALID FOR 10 MINUTES &middot; SINGLE USE &#9733;
                    </div>
                  </td>
                </tr>
              </table>

              <!-- Passport Machine-Readable Zone (MRZ) Decorative Footer -->
              <div style="
                margin-top: 20px;
                padding-top: 14px;
                border-top: 1px solid rgba(45, 36, 27, 0.18);
                font-family: 'Courier New', Courier, monospace;
                font-size: 10px;
                letter-spacing: 1.6px;
                color: #7c6d5a;
                text-align: center;
                line-height: 1.6;
              ">
                P&lt;TRVDUO&lt;&lt;${safeName.toUpperCase().replace(/[^A-Z0-9]/g, '<').slice(0, 18)}&lt;&lt;&lt;&lt;&lt;&lt;<br />
                TD2027VERIFIED&lt;&lt;&lt;3DREELSTUDIO&lt;&lt;&lt;&lt;01
              </div>
            </td>
          </tr>
        </table>

        <!-- Quiet Outer Footnote -->
        <p style="font-size: 11px; color: #64748b; margin: 18px 0 0 0; text-align: center; line-height: 1.5;">
          Sent to ${escapeHtml(email)} by Travel-Duo Studio.<br />
          Didn’t request a Passport? You can safely ignore this email.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = `TRAVEL-DUO PASSPORT VERIFICATION\n\nHi ${name || 'Explorer'},\n\nYour 6-digit Travel-Duo Passport verification code is: ${otp}\n\nThis code is valid for 10 minutes. Enter it in Travel-Duo to verify your account, export HD Reels, and save your journeys.\n\nIf you did not request this, you can safely ignore this email.`;

  return { html, text };
}

async function sendPassportOtpEmail({ to, name, otp, homeCity }) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error('RESEND_API_KEY is missing in backend/.env');
  }

  const from = process.env.RESEND_FROM || 'Travel-Duo Passport <passport@verification.asjadiftakhar.com>';
  const { html, text } = buildPassportOtpEmail({ name, email: to, otp, homeCity });

  const response = await fetch(RESEND_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject: `✈ ${otp} — Your Travel-Duo Passport Verification Code`,
      html,
      text,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errMsg = data?.message || data?.error?.message || `Resend failed (${response.status})`;
    const err = new Error(errMsg);
    err.status = response.status;
    throw err;
  }

  return data;
}

/**
 * Builds a luxury Travel Passport Dispatch email for Admin notifications (single, selected, or all users).
 */
function buildAdminNoticeEmail({
  name,
  email,
  subject,
  message,
  badgeLabel = 'OFFICIAL DISPATCH',
  ctaLabel,
  ctaUrl,
  buttons = [],
}) {
  const safeName = escapeHtml(name || 'Explorer');
  const safeSubject = escapeHtml(subject || 'Update from Travel-Duo');
  const safeBadge = escapeHtml(badgeLabel || 'OFFICIAL DISPATCH').toUpperCase();
  const formattedMessage = escapeHtml(message || '')
    .split(/\r?\n/)
    .map((line) => (line.trim() ? `<p style="margin:0 0 12px 0; font-size:14px; line-height:1.65; color:#332a20;">${line}</p>` : '<div style="height:8px;"></div>'))
    .join('');

  const issueDate = new Date()
    .toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' })
    .toUpperCase();

  // Combine buttons array + legacy single ctaLabel/ctaUrl cleanly
  const validButtons = Array.isArray(buttons)
    ? buttons.filter((b) => b && b.label && b.label.trim() && b.url && b.url.trim())
    : [];
  if (!validButtons.length && ctaLabel && ctaUrl) {
    validButtons.push({ label: ctaLabel, url: ctaUrl });
  }

  const ctaBlock = validButtons.length
    ? `<table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin: 22px auto 8px auto;">
        <tr>
          ${validButtons
            .slice(0, 4)
            .map((btn, idx) => {
              const isPrimary = idx === 0;
              return `<td align="center" style="padding: 4px 6px;">
                <a href="${escapeHtml(btn.url.trim())}" target="_blank" style="
                  display: inline-block;
                  padding: 11px 22px;
                  border-radius: 12px;
                  background-color: ${isPrimary ? '#10203d' : '#fbf7ef'};
                  border: ${isPrimary ? '1px solid #d4a64a' : '2px solid #10203d'};
                  font-size: 13px;
                  font-weight: 700;
                  color: ${isPrimary ? '#fae2a3' : '#10203d'};
                  text-decoration: none;
                  letter-spacing: 0.4px;
                ">${escapeHtml(btn.label.trim())} &rarr;</a>
              </td>`;
            })
            .join('')}
        </tr>
      </table>`
    : '';

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeSubject}</title>
</head>
<body style="margin:0; padding:0; background-color:#070c17; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#070c17; padding: 32px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 580px; border-radius: 22px; overflow: hidden; box-shadow: 0 24px 70px rgba(0, 0, 0, 0.72); border: 1px solid rgba(232, 196, 116, 0.28);">

          <!-- TOP: EMBOSSED NAVY PASSPORT HEADER -->
          <tr>
            <td style="background: linear-gradient(155deg, #122342 0%, #091326 100%); background-color: #0d1a33; padding: 28px 26px; text-align: center; border-bottom: 4px solid #060b16;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border: 1px solid rgba(232, 196, 116, 0.3); border-radius: 14px; padding: 18px 16px;">
                <tr>
                  <td align="center">
                    <div style="font-size: 10px; font-weight: 700; letter-spacing: 3.5px; color: #e5be69; text-transform: uppercase;">
                      &#9992; TRAVEL-DUO STUDIO
                    </div>
                    <div style="font-family: Georgia, 'Times New Roman', serif; font-size: 24px; font-weight: 700; letter-spacing: 3px; color: #fae2a3; margin-top: 6px;">
                      PASSPORT DISPATCH
                    </div>
                    <div style="width: 140px; height: 1px; background-color: rgba(237, 208, 135, 0.5); margin: 10px auto;"></div>
                    <div style="font-size: 11px; color: rgba(237, 208, 135, 0.85); letter-spacing: 1.5px; text-transform: uppercase;">
                      ${safeBadge} &middot; ${issueDate}
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- BOTTOM: WARM CREAM PARCHMENT DISPATCH LETTER -->
          <tr>
            <td style="background-color: #efe2cc; padding: 28px 28px 30px 28px; color: #1f1a15;">
              <div style="font-family: Georgia, 'Times New Roman', serif; font-size: 22px; font-weight: 700; color: #13223f; margin-bottom: 14px;">
                ${safeSubject}
              </div>

              <p style="margin: 0 0 14px 0; font-size: 14px; font-weight: 600; color: #1f1a15;">
                Hello ${safeName},
              </p>

              <div style="background-color: #faf5eb; border: 1px solid rgba(45, 36, 27, 0.14); border-radius: 12px; padding: 18px 20px; margin-bottom: 16px;">
                ${formattedMessage}
              </div>

              ${ctaBlock}

              <div style="margin-top: 22px; padding-top: 14px; border-top: 1px solid rgba(45, 36, 27, 0.18); font-family: 'Courier New', Courier, monospace; font-size: 10px; letter-spacing: 1.5px; color: #7c6d5a; text-align: center;">
                ISSUED BY TRAVEL-DUO COMMAND &middot; ${issueDate}
              </div>
            </td>
          </tr>
        </table>

        <p style="font-size: 11px; color: #64748b; margin: 16px 0 0 0; text-align: center;">
          Sent to ${escapeHtml(email)} via Travel-Duo Studio.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const linksText = validButtons.map((b) => `\n${b.label.trim()}: ${b.url.trim()}`).join('');
  const text = `TRAVEL-DUO PASSPORT DISPATCH — ${subject}\n\nHello ${name || 'Explorer'},\n\n${message}${linksText ? `\n${linksText}` : ''}\n\n— Travel-Duo Studio`;
  return { html, text };
}

async function sendAdminNoticeEmail({ to, name, subject, message, badgeLabel, ctaLabel, ctaUrl, buttons = [] }) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error('RESEND_API_KEY is missing in backend/.env');
  }
  const from = process.env.RESEND_FROM || 'Travel-Duo Passport <passport@verification.asjadiftakhar.com>';
  const { html, text } = buildAdminNoticeEmail({
    name,
    email: to,
    subject,
    message,
    badgeLabel,
    ctaLabel,
    ctaUrl,
    buttons,
  });

  const response = await fetch(RESEND_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      html,
      text,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errMsg = data?.message || data?.error?.message || `Resend failed (${response.status})`;
    throw new Error(errMsg);
  }
  return data;
}

module.exports = {
  sendPassportOtpEmail,
  buildPassportOtpEmail,
  sendAdminNoticeEmail,
  buildAdminNoticeEmail,
};
