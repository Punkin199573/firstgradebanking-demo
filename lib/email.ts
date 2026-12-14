export type EmailDeliveryResult = {
  sent: boolean;
  reason?: string;
};

type TransactionNotification = {
  to: string;
  activityLabel: string;
  name: string;
  amount: number;
  direction: "debit" | "credit";
  status: string;
  notice: string;
  reference: string;
  transferType?: string;
};

type AccountSummary = {
  name: string;
  mask: string;
};

async function sendTransactionalEmail(input: {
  to: string;
  subject: string;
  text: string;
}): Promise<EmailDeliveryResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    return {
      sent: false,
      reason: "Resend email delivery is not configured.",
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
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: input.subject,
        text: input.text,
      }),
    });
  } catch {
    return { sent: false, reason: "Resend could not be reached. Try again later." };
  }

  if (!response.ok) {
    return {
      sent: false,
      reason: `Resend rejected the message (HTTP ${response.status}).`,
    };
  }

  return { sent: true };
}

export async function sendAccountDetailsNotification(input: {
  to: string;
  firstName: string;
  accounts: AccountSummary[];
}): Promise<EmailDeliveryResult> {
  const accountList = input.accounts
    .map((account) => `${account.name}: account ending in ${account.mask}.`)
    .join("\n");

  return sendTransactionalEmail({
    to: input.to,
    subject: "Your First Grade Finance accounts are ready",
    text: [
      "FIRST GRADE FINANCE · ACCOUNT UPDATE",
      "",
      `Welcome${input.firstName.trim() ? `, ${input.firstName.trim()}` : ""}.`,
      "Your account overview is ready:",
      accountList,
      "",
      "For your security, full account and routing numbers are not sent by email. Sign in to view account details securely.",
      "Do not reply with passwords, verification codes, or sensitive financial details.",
      "This is a prototype banking experience; accounts and transactions are simulated.",
    ].join("\n"),
  });
}

export function formatTransactionEmail(input: TransactionNotification) {
  const amount = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(input.amount);
  const details = [
    "FIRST GRADE FINANCE · ACCOUNT ACTIVITY",
    "",
    `Update: ${input.activityLabel}`,
    `Activity: ${input.name}`,
    `Amount: ${input.direction === "debit" ? "-" : "+"}${amount}`,
    `Status: ${input.status.replaceAll("_", " ")}`,
    input.transferType ? `Transfer type: ${input.transferType}` : "",
    `Reference: ${input.reference}`,
    input.notice ? `Message: ${input.notice}` : "",
    "",
    "This message confirms activity on your First Grade Finance account.",
    "Do not reply with passwords, verification codes, or sensitive financial details.",
    "This is a prototype banking experience; accounts and transactions are simulated.",
  ].filter(Boolean);
  return details.join("\n");
}

export function sendTransactionNotification(input: TransactionNotification) {
  return sendTransactionalEmail({
    to: input.to,
    subject: `First Grade Finance: ${input.activityLabel}`,
    text: formatTransactionEmail(input),
  });
}
