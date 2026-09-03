import nodemailer from "nodemailer";

export interface InquiryEmailPayload {
  name: string;
  email: string;
  phone?: string;
  projectType?: string;
  budget?: string;
  message: string;
}

export async function sendInquiryEmail(data: InquiryEmailPayload) {
  const host = process.env.SMTP_HOST || "smtp.hostinger.com";
  const port = parseInt(process.env.SMTP_PORT || "465", 10);
  const user = process.env.SMTP_USERNAME || "build@heyjohnry.com";
  const pass = process.env.SMTP_PASSWORD || "";
  const fromName = process.env.MAIL_FROM_NAME || "Johnry Fibra | HeyJohnry";
  const fromEmail = process.env.MAIL_FROM || "build@heyjohnry.com";

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465, // true for 465, false for 587
    auth: {
      user,
      pass,
    },
  });

  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #0f172a; margin: 0; padding: 24px; }
          .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); }
          .header { background: #0f172a; color: #ffffff; padding: 24px; text-align: left; }
          .header h1 { margin: 0; font-size: 20px; font-weight: 700; }
          .header p { margin: 4px 0 0; font-size: 13px; color: #94a3b8; }
          .body { padding: 24px; }
          .field { margin-bottom: 16px; }
          .label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; font-weight: 600; margin-bottom: 4px; }
          .value { font-size: 15px; color: #0f172a; font-weight: 500; }
          .message-box { background: #f1f5f9; padding: 16px; border-radius: 8px; border-left: 4px solid #2563eb; font-size: 14px; line-height: 1.6; color: #334155; white-space: pre-wrap; margin-top: 8px; }
          .footer { padding: 16px 24px; background: #f8fafc; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b; text-align: center; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🚀 New Inquiry Received on HeyJohnry</h1>
            <p>Direct inquiry submitted via https://heyjohnry.com/contact</p>
          </div>
          <div class="body">
            <div class="field">
              <div class="label">Client / Sender Name</div>
              <div class="value">${data.name}</div>
            </div>
            <div class="field">
              <div class="label">Email Address</div>
              <div class="value"><a href="mailto:${data.email}" style="color: #2563eb;">${data.email}</a></div>
            </div>
            ${
              data.phone
                ? `
            <div class="field">
              <div class="label">Phone / WhatsApp</div>
              <div class="value"><a href="tel:${data.phone}" style="color: #0f172a;">${data.phone}</a></div>
            </div>`
                : ""
            }
            ${
              data.projectType
                ? `
            <div class="field">
              <div class="label">Project Type</div>
              <div class="value">${data.projectType}</div>
            </div>`
                : ""
            }
            ${
              data.budget
                ? `
            <div class="field">
              <div class="label">Estimated Budget</div>
              <div class="value">${data.budget}</div>
            </div>`
                : ""
            }
            <div class="field">
              <div class="label">Project Scope &amp; Message</div>
              <div class="message-box">${data.message}</div>
            </div>
          </div>
          <div class="footer">
            HeyJohnry Website Notification • Reply directly to this email to reach ${data.name} (${data.email})
          </div>
        </div>
      </body>
    </html>
  `;

  return await transporter.sendMail({
    from: `"${fromName}" <${fromEmail}>`,
    to: "build@heyjohnry.com",
    replyTo: data.email,
    subject: `⚡ New Project Inquiry from ${data.name} (${data.projectType || "HeyJohnry"})`,
    text: `New Inquiry from ${data.name} (${data.email}, Phone: ${data.phone || "N/A"}):\n\nProject Type: ${data.projectType || "N/A"}\nBudget: ${data.budget || "N/A"}\n\nMessage:\n${data.message}`,
    html: htmlContent,
  });
}

export const sendContactNotification = sendInquiryEmail;
