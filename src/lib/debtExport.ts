import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { formatEur, type DebtReport } from '@/lib/debt';
import { methodLabel, type DebtCopy } from '@/lib/debtCopy';

export function exportDebtExcel(report: DebtReport, copy: DebtCopy) {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([
    [copy.from, report.from],
    [copy.to, report.to],
    [copy.outstanding, report.total_outstanding],
    [copy.paymentsReceived, report.payments_received],
    [copy.purchasesInRange, report.purchases_on_credit],
    [copy.openInvoices, report.open_invoices],
    [copy.overdueDebt, report.overdue],
  ]), 'Summary');
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(report.highest_debts.map((row) => ({
    [copy.customerCode]: row.customer_code,
    [copy.customer]: row.full_name,
    [copy.phone]: row.phone,
    [copy.outstandingDebt]: row.outstanding,
  }))), 'Debts');
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(report.settled_customers.map((row) => ({
    [copy.customerCode]: row.customer_code,
    [copy.customer]: row.full_name,
    [copy.phone]: row.phone,
    [copy.totalPurchases]: row.total_purchases,
    [copy.totalPaid]: row.total_paid,
  }))), 'Settled');
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(report.payments.map((row) => ({
    [copy.date]: row.payment_date,
    [copy.customer]: row.full_name,
    [copy.customerCode]: row.customer_code,
    [copy.amount]: row.amount,
    [copy.method]: methodLabel(copy, row.payment_method),
    [copy.reference]: row.reference_number || '',
  }))), 'Payments');
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(report.monthly.map((row) => ({
    [copy.month]: row.month,
    [copy.purchases]: row.purchases,
    [copy.payments]: row.payments,
    [copy.balanceAfter]: row.outstanding_after,
  }))), 'Monthly');
  XLSX.writeFile(book, `auto-shabani-debts-${report.from}-${report.to}.xlsx`);
}

export function exportDebtPdf(report: DebtReport, copy: DebtCopy) {
  const doc = new jsPDF({ orientation: 'landscape' });
  doc.setFontSize(16);
  doc.text(copy.title, 14, 16);
  doc.setFontSize(10);
  doc.text(`${report.from} – ${report.to}`, 14, 24);
  autoTable(doc, {
    startY: 30,
    head: [[copy.outstanding, copy.paymentsReceived, copy.purchasesInRange, copy.openInvoices, copy.overdueDebt]],
    body: [[
      formatEur(report.total_outstanding),
      formatEur(report.payments_received),
      formatEur(report.purchases_on_credit),
      String(report.open_invoices),
      formatEur(report.overdue),
    ]],
  });
  autoTable(doc, {
    head: [[copy.customerCode, copy.customer, copy.phone, copy.outstandingDebt]],
    body: report.highest_debts.map((row) => [row.customer_code, row.full_name, row.phone, formatEur(row.outstanding)]),
  });
  autoTable(doc, {
    head: [[copy.date, copy.customer, copy.amount, copy.method, copy.reference]],
    body: report.payments.map((row) => [
      row.payment_date,
      row.full_name,
      formatEur(row.amount),
      methodLabel(copy, row.payment_method),
      row.reference_number || '',
    ]),
  });
  doc.save(`auto-shabani-debts-${report.from}-${report.to}.pdf`);
}
