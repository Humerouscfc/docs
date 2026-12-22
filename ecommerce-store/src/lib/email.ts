import nodemailer from 'nodemailer';
import { db } from './db';
import { money } from './format';
import { appUrl, getSettings } from './settings';

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

type Mail = {
  to: string;
  subject: string;
  paragraphs: string[];
  rows?: [string, string][];
  button?: { label: string; url: string };
  replyTo?: string;
};

/** Never throws: a mail outage must not undo a paid order. Failures are visible in the email log. */
export async function sendEmail(mail: Mail) {
  const { storeName } = await getSettings();
  const text = [
    ...mail.paragraphs,
    ...(mail.rows ?? []).map(([a, b]) => `${a}  ${b}`),
    mail.button ? `${mail.button.label}: ${mail.button.url}` : '',
  ].join('\n\n');
  const html = `<div style="font-family:system-ui,sans-serif;max-width:560px;margin:auto;color:#16181d;line-height:1.5">
<p style="font-weight:700;font-size:20px">${escape(storeName)}</p>
${mail.paragraphs.map((p) => `<p>${escape(p)}</p>`).join('')}
${mail.rows ? `<table style="width:100%;border-collapse:collapse">${mail.rows.map(([a, b]) => `<tr><td style="padding:8px 0;border-top:1px solid #ddd">${escape(a)}</td><td style="padding:8px 0;border-top:1px solid #ddd;text-align:right">${escape(b)}</td></tr>`).join('')}</table>` : ''}
${mail.button ? `<p style="margin-top:24px"><a href="${escape(mail.button.url)}" style="background:#16181d;color:#fff;padding:12px 20px;text-decoration:none;border-radius:6px">${escape(mail.button.label)}</a></p>` : ''}
</div>`;

  let status = 'Sent';
  if (!process.env.SMTP_HOST) {
    status = 'Not sent: no SMTP server configured';
    if (process.env.NODE_ENV !== 'test') console.info(`[email to ${mail.to}] ${mail.subject}\n${text}\n`);
  } else {
    try {
      const port = Number(process.env.SMTP_PORT ?? 587);
      await nodemailer
        .createTransport({
          host: process.env.SMTP_HOST,
          port,
          secure: port === 465,
          auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
        })
        .sendMail({ from: process.env.EMAIL_FROM, to: mail.to, replyTo: mail.replyTo, subject: mail.subject, text, html });
    } catch (error) {
      console.error('Email failed', error);
      status = `Failed: ${error instanceof Error ? error.message : 'unknown error'}`;
    }
  }
  await db.emailLog.create({ data: { to: mail.to, subject: mail.subject, status } });
}

export async function sendOrderConfirmation(orderId: string) {
  const order = await db.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
  const amount = (cents: number) => money(cents, order.currency);
  await sendEmail({
    to: order.email,
    subject: `Order #${order.number} confirmed`,
    paragraphs: ['Thank you for your order. We will email you again when it ships.'],
    rows: [
      ...order.items.map((i): [string, string] => [
        `${i.quantity} × ${i.title}${i.variantTitle ? ` (${i.variantTitle})` : ''}`,
        amount(i.price * i.quantity),
      ]),
      ...(order.discountTotal ? [['Discount', `-${amount(order.discountTotal)}`] as [string, string]] : []),
      ['Shipping', amount(order.shippingTotal)],
      ['Tax', amount(order.taxTotal)],
      ['Total', amount(order.total)],
    ],
    button: { label: 'View your order', url: `${appUrl()}/orders/${order.token}` },
  });
}
