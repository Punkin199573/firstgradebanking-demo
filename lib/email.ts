export type EmailDeliveryResult = {
  sent: boolean;
  reason?: string;
};

export async function sendTransactionalEmail(input: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<EmailDeliveryResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    return {
      sent: false,
      reason: "Email isn't configured. Set RESEND_API_KEY and EMAIL_FROM.",
    };
  }

  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: input.subject,
        text: input.text,
        ...(input.html ? { html: input.html } : {}),
      }),
    });
  } catch (error) {
    const reason =
      error instanceof Error ? error.message : "Unknown network error.";
    return { sent: false, reason: `Email provider request failed: ${reason}` };
  }

  if (!response.ok) {
    return {
      sent: false,
      reason: `Email provider rejected the message (HTTP ${response.status}).`,
    };
  }

  return { sent: true };
}

export function sendEmailSignInCode(input: {
  to: string;
  code: string;
  expiresInMinutes: number;
}): Promise<EmailDeliveryResult> {
  const text = [
    "FIRST GRADE FINANCE · SIGN-IN CODE",
    "",
    `Your sign-in code is ${input.code}`,
    "",
    `Enter this code on the sign-in screen. It expires in ${input.expiresInMinutes} minutes and can only be used once.`,
    "",
    "If you didn't request this code, you can safely ignore this email.",
    "Never share this code with anyone. First Grade Finance will never ask you for it.",
  ].join("\n");

  const html = `
    <div style="margin:0;padding:32px 16px;background:#f2f6f5;font-family:Inter,Helvetica,Arial,sans-serif;">
      <div style="max-width:480px;margin:0 auto;padding:32px;border:1px solid #e2e9e6;border-radius:20px;background:#ffffff;">
        <p style="margin:0 0 20px;font-size:11px;font-weight:700;letter-spacing:0.18em;text-transform:uppercase;color:#0f766e;">First Grade Finance</p>
        <h1 style="margin:0 0 8px;font-size:22px;line-height:1.3;color:#152a2d;">Your sign-in code</h1>
        <p style="margin:0;font-size:15px;line-height:1.6;color:#667678;">Enter this code on the sign-in screen to access your account.</p>
        <p style="margin:24px 0;padding:18px 12px;border-radius:14px;background:#eef7f4;font-family:'SFMono-Regular',Menlo,Consolas,monospace;font-size:32px;font-weight:700;letter-spacing:10px;text-align:center;color:#152a2d;">${input.code}</p>
        <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#475467;">This code expires in ${input.expiresInMinutes} minutes and can only be used once.</p>
        <p style="margin:0;padding-top:16px;border-top:1px solid #e2e9e6;font-size:13px;line-height:1.6;color:#667678;">If you didn&rsquo;t request this code, you can safely ignore this email. Never share this code with anyone.</p>
      </div>
    </div>
  `.trim();

  return sendTransactionalEmail({
    to: input.to,
    subject: "Your First Grade Finance sign-in code",
    text,
    html,
  });
}

export function formatTransactionEmail(input: {
  name: string;
  amount: number;
  direction: "debit" | "credit";
  status: string;
  notice: string;
  reference: string;
  transferType?: string;
}) {
  const amount = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(input.amount);
  const details = [
    "FIRST GRADE FINANCE · PROTOTYPE ACTIVITY",
    "",
    `Activity: ${input.name}`,
    `Amount: ${input.direction === "debit" ? "-" : "+"}${amount}`,
    `Status: ${input.status.replaceAll("_", " ")}`,
    input.transferType ? `Transfer type: ${input.transferType}` : "",
    `Reference: ${input.reference}`,
    input.notice ? `Message: ${input.notice}` : "",
    "",
    "This message confirms activity on your First Grade Finance account.",
    "Do not reply with passwords, verification codes, or sensitive financial details.",
  ].filter(Boolean);
  return details.join("\n");
}
