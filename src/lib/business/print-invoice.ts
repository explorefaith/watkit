import type { Invoice, InvoiceItem } from "@/types";
import { formatCurrency } from "@/lib/currency";

function esc(s: string | null | undefined): string {
  return (s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildInvoiceHtml(
  invoice: Invoice,
  items: InvoiceItem[],
  contactName: string,
  accountName: string,
): string {
  const label = invoice.kind === "quotation" ? "Quotation" : "Invoice";
  const rows = items
    .map(
      (it) => `<tr>
        <td>${esc(it.description)}</td>
        <td class="num">${Number(it.quantity)}</td>
        <td class="num">${esc(formatCurrency(it.unit_price, invoice.currency))}</td>
        <td class="num">${esc(
          formatCurrency(it.quantity * it.unit_price, invoice.currency),
        )}</td>
      </tr>`,
    )
    .join("");
  const balance = Math.max(0, invoice.total - invoice.amount_paid);
  return `<!doctype html>
<html><head><meta charset="utf-8"><title>${esc(invoice.invoice_number)}</title>
<style>
  body { font-family: -apple-system, Segoe UI, Roboto, sans-serif; color: #111; padding: 32px; max-width: 760px; margin: 0 auto; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  .muted { color: #666; font-size: 13px; }
  .head { display: flex; justify-content: space-between; gap: 24px; margin-bottom: 24px; }
  table { width: 100%; border-collapse: collapse; margin-top: 16px; }
  th, td { border-bottom: 1px solid #ddd; padding: 8px 6px; text-align: left; font-size: 13px; }
  th { color: #555; font-weight: 600; }
  .num { text-align: right; white-space: nowrap; }
  .totals { margin-top: 16px; margin-left: auto; width: 260px; font-size: 13px; }
  .totals div { display: flex; justify-content: space-between; padding: 4px 0; }
  .totals .grand { font-weight: 700; font-size: 15px; border-top: 1px solid #333; margin-top: 4px; padding-top: 8px; }
  .notes { margin-top: 24px; font-size: 13px; white-space: pre-wrap; }
</style></head>
<body>
  <div class="head">
    <div>
      <h1>${label} ${esc(invoice.invoice_number)}</h1>
      <div class="muted">${esc(accountName)}</div>
    </div>
    <div class="muted" style="text-align:right">
      <div>Issued: ${esc(invoice.issued_at)}</div>
      ${invoice.due_date ? `<div>Due: ${esc(invoice.due_date)}</div>` : ""}
    </div>
  </div>
  <div>
    <div class="muted">Billed to</div>
    <div>${esc(contactName || "—")}</div>
  </div>
  <table>
    <thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Unit price</th><th class="num">Amount</th></tr></thead>
    <tbody>${rows || '<tr><td colspan="4">No items</td></tr>'}</tbody>
  </table>
  <div class="totals">
    <div><span>Subtotal</span><span>${esc(formatCurrency(invoice.subtotal, invoice.currency))}</span></div>
    <div><span>Tax</span><span>${esc(formatCurrency(invoice.tax, invoice.currency))}</span></div>
    <div class="grand"><span>Total</span><span>${esc(formatCurrency(invoice.total, invoice.currency))}</span></div>
    <div><span>Paid</span><span>${esc(formatCurrency(invoice.amount_paid, invoice.currency))}</span></div>
    <div><span>Balance</span><span>${esc(formatCurrency(balance, invoice.currency))}</span></div>
  </div>
  ${invoice.notes ? `<div class="notes"><strong>Notes</strong><br>${esc(invoice.notes)}</div>` : ""}
</body></html>`;
}

export function printInvoice(
  invoice: Invoice,
  items: InvoiceItem[],
  contactName: string,
  accountName: string,
): void {
  if (typeof window === "undefined") return;
  const win = window.open("", "_blank", "width=900,height=700");
  if (!win) return;
  win.document.write(buildInvoiceHtml(invoice, items, contactName, accountName));
  win.document.close();
  win.focus();
  win.print();
}

export function invoiceMessage(
  invoice: Invoice,
  items: InvoiceItem[],
  contactName: string,
  accountName: string,
): string {
  const label = invoice.kind === "quotation" ? "quotation" : "invoice";
  const lines = items.map(
    (it) =>
      `• ${it.description} × ${Number(it.quantity)} — ${formatCurrency(
        it.quantity * it.unit_price,
        invoice.currency,
      )}`,
  );
  const balance = Math.max(0, invoice.total - invoice.amount_paid);
  return [
    `Hello ${contactName || "there"},`,
    `Here is your ${label} ${invoice.invoice_number} from ${accountName}:`,
    ...lines,
    `Total: ${formatCurrency(invoice.total, invoice.currency)}`,
    invoice.kind === "invoice" && balance > 0
      ? `Balance due: ${formatCurrency(balance, invoice.currency)}${
          invoice.due_date ? ` (due ${invoice.due_date})` : ""
        }`
      : null,
    invoice.notes ? `Note: ${invoice.notes}` : null,
  ]
    .filter(Boolean)
    .join("\n");
}
