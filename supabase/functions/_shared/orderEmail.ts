export interface OrderEmailItem {
  name: string;
  code: string;
  brand: string;
  quantity: number;
  price: number;
}

export interface OrderEmailDetails {
  orderId: string;
  companyName: string;
  customerEmail: string;
  phone?: string;
  address?: string;
  fullName?: string;
  orderDate: string;
  totalAmount: number;
  paymentMethod: string;
  comment?: string;
  items: OrderEmailItem[];
}

function escapeHtml(text: string | number | undefined | null): string {
  if (text === undefined || text === null) return "";
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function money(value: number): string {
  const amount = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat("de-DE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function shortOrderId(orderId: string): string {
  return orderId.replace(/-/g, "").slice(0, 8).toUpperCase();
}

function paymentLabel(method: string): { sq: string; en: string } {
  if (method === "bank") {
    return { sq: "Transfer bankar", en: "Bank transfer" };
  }
  return { sq: "Para në dorëzim", en: "Cash on delivery" };
}

export function buildOrderConfirmation(details: OrderEmailDetails): {
  subject: string;
  html: string;
  text: string;
} {
  const shortId = shortOrderId(details.orderId);
  const payment = paymentLabel(details.paymentMethod);
  const company = details.companyName || "klient";
  const greetingName = details.fullName || details.companyName || "klient";

  const rows = details.items.map((item) => {
    const line = item.quantity * item.price;
    return `
      <tr>
        <td style="padding:14px 12px;border-bottom:1px solid #efe8dc;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#1c1915;font-weight:600;">${escapeHtml(item.code)}</td>
        <td style="padding:14px 12px;border-bottom:1px solid #efe8dc;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#1c1915;">
          ${escapeHtml(item.name)}
          <div style="margin-top:3px;color:#8a8175;font-size:11px;letter-spacing:0.04em;">${escapeHtml(item.brand)}</div>
        </td>
        <td style="padding:14px 12px;border-bottom:1px solid #efe8dc;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#1c1915;text-align:center;">${item.quantity}</td>
        <td style="padding:14px 12px;border-bottom:1px solid #efe8dc;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#1c1915;text-align:right;">€${money(item.price)}</td>
        <td style="padding:14px 12px;border-bottom:1px solid #efe8dc;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#1c1915;text-align:right;font-weight:600;">€${money(line)}</td>
      </tr>`;
  }).join("");

  const commentBlock = details.comment
    ? `
      <tr>
        <td style="padding:0 36px 8px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf7f2;border-left:3px solid #b8956c;">
            <tr>
              <td style="padding:16px 18px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6;color:#4a433c;">
                <div style="font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:#b8956c;margin-bottom:6px;">Shënim · Note</div>
                ${escapeHtml(details.comment)}
              </td>
            </tr>
          </table>
        </td>
      </tr>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="sq">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Porosia #${escapeHtml(shortId)}</title>
</head>
<body style="margin:0;padding:0;background:#f3efe7;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">
    Porosia #${escapeHtml(shortId)} u pranua. Totali €${money(details.totalAmount)}.
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3efe7;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="640" cellpadding="0" cellspacing="0" style="width:100%;max-width:640px;background:#ffffff;border:1px solid #e6dccb;">
          <tr>
            <td style="height:4px;background:#b8956c;font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="background:#161410;padding:28px 36px 26px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="vertical-align:middle;">
                    <div style="font-family:Georgia,'Times New Roman',serif;font-size:22px;letter-spacing:0.22em;color:#f7f1e6;">AUTO SHABANI</div>
                    <div style="margin-top:8px;font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:#b8956c;">Pjesë automobilistike · B2B</div>
                  </td>
                  <td align="right" style="vertical-align:middle;">
                    <div style="display:inline-block;border:1px solid #b8956c;color:#f7f1e6;font-family:Georgia,'Times New Roman',serif;font-size:13px;letter-spacing:0.14em;padding:8px 10px;">AS</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:36px 36px 10px;">
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:0.2em;text-transform:uppercase;color:#b8956c;">Konfirmim porosie · Order confirmation</div>
              <h1 style="margin:12px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:32px;line-height:1.15;font-weight:normal;color:#1c1915;">Porosia u pranua</h1>
              <p style="margin:10px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#6f675e;">Your order has been received and is now with our team.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 36px 8px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#161410;">
                <tr>
                  <td style="padding:18px 20px;font-family:Arial,Helvetica,sans-serif;color:#f7f1e6;">
                    <div style="font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:#b8956c;">Numri i porosisë · Order</div>
                    <div style="margin-top:6px;font-family:Georgia,'Times New Roman',serif;font-size:26px;letter-spacing:0.08em;">#${escapeHtml(shortId)}</div>
                  </td>
                  <td align="right" style="padding:18px 20px;font-family:Arial,Helvetica,sans-serif;color:#f7f1e6;">
                    <div style="font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:#b8956c;">Totali</div>
                    <div style="margin-top:6px;font-family:Georgia,'Times New Roman',serif;font-size:26px;">€${money(details.totalAmount)}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 36px 6px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.7;color:#1c1915;">
              I nderuar ${escapeHtml(greetingName)},<br>
              Faleminderit. Porosia për <strong>${escapeHtml(company)}</strong> u regjistrua dhe po përgatitet.
              <div style="margin-top:6px;color:#6f675e;font-size:13px;">Thank you. The order for ${escapeHtml(company)} is registered and being prepared.</div>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 36px 20px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #efe8dc;border-bottom:1px solid #efe8dc;">
                <tr>
                  <td style="padding:14px 8px 14px 0;width:33%;vertical-align:top;font-family:Arial,Helvetica,sans-serif;">
                    <div style="font-size:10px;letter-spacing:0.14em;text-transform:uppercase;color:#8a8175;">Data · Date</div>
                    <div style="margin-top:4px;font-size:13px;color:#1c1915;">${escapeHtml(details.orderDate)}</div>
                  </td>
                  <td style="padding:14px 8px;width:34%;vertical-align:top;font-family:Arial,Helvetica,sans-serif;">
                    <div style="font-size:10px;letter-spacing:0.14em;text-transform:uppercase;color:#8a8175;">Pagesa · Payment</div>
                    <div style="margin-top:4px;font-size:13px;color:#1c1915;">${escapeHtml(payment.sq)}</div>
                    <div style="font-size:11px;color:#8a8175;">${escapeHtml(payment.en)}</div>
                  </td>
                  <td style="padding:14px 0 14px 8px;width:33%;vertical-align:top;font-family:Arial,Helvetica,sans-serif;">
                    <div style="font-size:10px;letter-spacing:0.14em;text-transform:uppercase;color:#8a8175;">Statusi</div>
                    <div style="margin-top:4px;font-size:13px;color:#1c1915;">Në pritje</div>
                    <div style="font-size:11px;color:#8a8175;">Pending</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          ${commentBlock}
          <tr>
            <td style="padding:8px 24px 0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr style="background:#faf7f2;">
                  <th align="left" style="padding:12px;font-family:Arial,Helvetica,sans-serif;font-size:10px;letter-spacing:0.12em;text-transform:uppercase;color:#8a8175;font-weight:600;">Kodi</th>
                  <th align="left" style="padding:12px;font-family:Arial,Helvetica,sans-serif;font-size:10px;letter-spacing:0.12em;text-transform:uppercase;color:#8a8175;font-weight:600;">Produkti</th>
                  <th align="center" style="padding:12px;font-family:Arial,Helvetica,sans-serif;font-size:10px;letter-spacing:0.12em;text-transform:uppercase;color:#8a8175;font-weight:600;">Sasia</th>
                  <th align="right" style="padding:12px;font-family:Arial,Helvetica,sans-serif;font-size:10px;letter-spacing:0.12em;text-transform:uppercase;color:#8a8175;font-weight:600;">Çmimi</th>
                  <th align="right" style="padding:12px;font-family:Arial,Helvetica,sans-serif;font-size:10px;letter-spacing:0.12em;text-transform:uppercase;color:#8a8175;font-weight:600;">Shuma</th>
                </tr>
                ${rows}
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 36px 28px;" align="right">
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:#8a8175;">Totali i porosisë</div>
              <div style="margin-top:4px;font-family:Georgia,'Times New Roman',serif;font-size:28px;color:#1c1915;">€${money(details.totalAmount)}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:0 36px 32px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf7f2;">
                <tr>
                  <td style="padding:20px 22px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.7;color:#4a433c;">
                    <div style="font-family:Georgia,'Times New Roman',serif;font-size:16px;color:#1c1915;margin-bottom:8px;">Çfarë ndodh më pas</div>
                    1. Ekipi ynë e shqyrton porosinë.<br>
                    2. Ju kontaktojmë nëse na duhet një sqarim.<br>
                    3. Dërgesa ndjek mënyrën e pagesës që zgjodhët.
                    <div style="margin-top:10px;color:#8a8175;font-size:12px;">We review the order, contact you if anything is unclear, then dispatch it according to the payment method you chose.</div>
                    ${details.address ? `<div style="margin-top:14px;"><strong style="color:#1c1915;">Adresa · Address</strong><br>${escapeHtml(details.address)}</div>` : ""}
                    ${details.phone ? `<div style="margin-top:8px;"><strong style="color:#1c1915;">Tel</strong> ${escapeHtml(details.phone)}</div>` : ""}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:0 36px;"><div style="height:1px;background:#e6dccb;font-size:0;line-height:0;">&nbsp;</div></td>
          </tr>
          <tr>
            <td style="padding:22px 36px 28px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#8a8175;">
              Ky mesazh konfirmon porosinë e hapur nga llogaria juaj Auto Shabani.
              <br>This message confirms the order placed from your Auto Shabani account.
              <br><span style="color:#b7aea3;">Ref ${escapeHtml(details.orderId)}</span>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const lines = [
    `AUTO SHABANI`,
    `Porosia #${shortId} u pranua / Order received`,
    ``,
    `I nderuar ${greetingName},`,
    `Totali: €${money(details.totalAmount)}`,
    `Data: ${details.orderDate}`,
    `Pagesa: ${payment.sq} (${payment.en})`,
    details.comment ? `Shënim: ${details.comment}` : "",
    ``,
    ...details.items.map((item) =>
      `${item.code}  ${item.name}  ${item.brand}  x${item.quantity}  €${money(item.price)}  €${money(item.quantity * item.price)}`
    ),
    ``,
    `Totali: €${money(details.totalAmount)}`,
    details.address ? `Adresa: ${details.address}` : "",
    details.phone ? `Tel: ${details.phone}` : "",
    ``,
    `Ref ${details.orderId}`,
  ].filter(Boolean);

  return {
    subject: `Auto Shabani — Porosia #${shortId} u konfirmua`,
    html,
    text: lines.join("\n"),
  };
}
