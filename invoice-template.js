(function () {
  "use strict";

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getValue(obj, ...keys) {
    for (const key of keys) {
      const value = obj && obj[key];
      if (value !== undefined && value !== null && value !== "") {
        return value;
      }
    }
    return "";
  }

  function money(value) {
    return Number(value || 0).toLocaleString("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2
    });
  }

  function addressText(value) {
    if (typeof value === "string") return value;

    return [
      value && value.line1,
      value && value.line2,
      value && value.city,
      value && value.state,
      value && value.postal_code
    ].filter(Boolean).join(", ");
  }

  function draftDate(inv) {
    let raw = inv.created_at;
    if (raw === undefined || raw === null || raw === "") return "Date unavailable";

    // Accept Firestore Timestamps (Admin app) as well as strings / numbers / Dates.
    if (raw && typeof raw.toDate === "function") {
      raw = raw.toDate();
    }

    const d = new Date(raw);
    if (isNaN(d.getTime())) return "Date unavailable";
    return d.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
  }

  function renderInvoice(inv) {
    inv = inv || {};

    // "active" is the current final status; "issued" is accepted for older records.
    const issued = ["active", "issued"].includes(
      String(inv.status || "").toLowerCase()
    );
    const customer = inv.customer_snapshot || {};
    const address = addressText(inv.address_snapshot || "");
    const items = Array.isArray(inv.items_snapshot)
      ? inv.items_snapshot
      : [];

    const rows = items.map(function (item) {
      const name = getValue(item, "product_name", "name", "title") || "Item";
      const quantity = Number(getValue(item, "quantity", "qty") || 0);
      const unit = getValue(item, "unit") || "pcs";
      const rate = Number(getValue(item, "unit_price", "price") || 0);
      const amount = Number(
        getValue(item, "line_total", "total", "amount") || quantity * rate
      );

      return `
        <tr>
          <td>${escapeHtml(name)}</td>
          <td class="right">${quantity} ${escapeHtml(unit)}</td>
          <td class="right">${money(rate)}</td>
          <td class="right">${money(amount)}</td>
        </tr>
      `;
    }).join("");

    const subtotal = Number(inv.subtotal || 0);
    const discount = Number(inv.discount || 0);
    const delivery = Number(inv.delivery_charge || 0);
    const tax = Number(inv.tax_amount || 0);
    const total = Number(inv.grand_total ?? inv.total ?? 0);

    const invoiceNumber = issued
      ? (inv.invoice_number || inv.order_id || "")
      : "DRAFT-" + (inv.order_id || "ORDER");

    const invoiceDate = issued
      ? (inv.invoice_date || draftDate(inv))
      : draftDate(inv);

    return `
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Iyarkai Invoice</title>

  <style>
    * {
      box-sizing: border-box;
    }

    body {
      font-family: Arial, sans-serif;
      color: #183719;
      margin: 28px;
      font-size: 14px;
    }

    h1 {
      margin: 0;
      color: #2a8a0c;
      font-size: 28px;
    }

    h2 {
      margin-top: 24px;
    }

    small {
      color: #60725b;
    }

    .meta {
      display: flex;
      gap: 20px;
      margin: 24px 0;
    }

    .box {
      border: 1px solid #dce7d5;
      padding: 12px;
      border-radius: 8px;
      flex: 1;
      line-height: 1.7;
      overflow-wrap: anywhere;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      margin: 20px 0;
    }

    th,
    td {
      padding: 10px 8px;
      border-bottom: 1px solid #dce7d5;
      text-align: left;
    }

    th {
      background: #eef8e8;
    }

    .right {
      text-align: right;
    }

    .totals {
      margin-left: auto;
      width: 280px;
      max-width: 100%;
    }

    .totals div {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding: 5px;
    }

    .grand {
      font-size: 18px;
      font-weight: bold;
      border-top: 2px solid #2a8a0c;
      margin-top: 6px;
      padding-top: 10px;
    }

    .foot {
      margin-top: 32px;
      color: #60725b;
      font-size: 12px;
    }

    @media print {
      body {
        margin: 12mm;
      }

      .meta {
        break-inside: avoid;
      }

      tr {
        break-inside: avoid;
      }
    }

    @media (max-width: 600px) {
      body {
        margin: 14px;
      }

      .meta {
        flex-direction: column;
        gap: 10px;
      }

      th,
      td {
        padding: 7px 5px;
        font-size: 12px;
      }
    }
  </style>
</head>

<body>
  <h1>Iyarkai</h1>
  <small>Dry Fruits and Foods</small>

  <h2>${issued ? "Tax / Final Invoice" : "Draft Invoice"}</h2>

  <div class="meta">
    <div class="box">
      <b>Bill to</b><br>
      ${escapeHtml(getValue(customer, "name", "customer_name") || "Customer")}<br>
      ${escapeHtml(getValue(customer, "phone", "mobile_number"))}<br>
      ${escapeHtml(getValue(customer, "email"))}<br>
      ${escapeHtml(address)}
    </div>

    <div class="box">
      <b>${issued ? "Invoice number:" : "Draft reference:"}</b>
      ${escapeHtml(invoiceNumber)}<br>

      <b>${issued ? "Invoice date:" : "Draft date:"}</b>
      ${escapeHtml(invoiceDate)}<br>

      <b>Order ID:</b>
      ${escapeHtml(inv.order_id || "")}<br>

      <b>Status:</b>
      ${issued ? "Final" : "Draft"}
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Item</th>
        <th class="right">Qty</th>
        <th class="right">Rate</th>
        <th class="right">Amount</th>
      </tr>
    </thead>

    <tbody>
      ${rows || '<tr><td colspan="4">Invoice item details are not available.</td></tr>'}
    </tbody>
  </table>

  <div class="totals">
    <div>
      <span>Subtotal</span>
      <b>${money(subtotal)}</b>
    </div>

    <div>
      <span>Discount</span>
      <b>− ${money(discount)}</b>
    </div>

    <div>
      <span>Delivery</span>
      <b>${money(delivery)}</b>
    </div>

    <div>
      <span>Tax</span>
      <b>${money(tax)}</b>
    </div>

    <div class="grand">
      <span>Total</span>
      <b>${money(total)}</b>
    </div>
  </div>

  <div class="foot">
    ${
      issued
        ? "This invoice has been finalized."
        : "Draft reference and draft date are shown for tracking only. The invoice will become active after order confirmation."
    }
  </div>
</body>
</html>
    `;
  }

  // Shared export used by the Customer app and the Admin portal.
  window.IyarkaiInvoice = {
    render: renderInvoice
  };
})();
