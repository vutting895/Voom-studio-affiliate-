import assert from "node:assert/strict";
import { test } from "node:test";
import { previewCommissionCsv } from "../server/affiliateIntegrations/commissionCsv.ts";

const header = "order_id,order_status,ordered_at,currency,commission_amount,product_id,tracking_id,refund_amount";
const goodRow = 'ORD-1001,settled,2026-11-11T12:30:00+07:00,THB,25.50,SKU-9,sub-a,0';

test("previews a valid Shopee commission CSV without writing data", () => {
  const result = previewCommissionCsv(header + "\n" + goodRow, "shopee");
  assert.equal(result.ok, true);
  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0].marketplace, "shopee");
  assert.equal(result.rows[0].commissionAmount, 25.5);
  assert.equal(result.rows[0].orderedAt, "2026-11-11T05:30:00.000Z");
});

test("supports Lazada as a separate affiliate source", () => {
  const result = previewCommissionCsv(header + "\n" + goodRow, "lazada");
  assert.equal(result.rows[0].marketplace, "lazada");
});

test("rejects TikTok Shop or other marketplace sources", () => {
  const result = previewCommissionCsv(header + "\n" + goodRow, "tiktok" as never);
  assert.equal(result.ok, false);
  assert.equal(result.errors[0].code, "MARKETPLACE_NOT_ALLOWED");
});

test("rejects rows without an explicit timezone", () => {
  const row = goodRow.replace("2026-11-11T12:30:00+07:00", "2026-11-11T12:30:00");
  const result = previewCommissionCsv(header + "\n" + row, "shopee");
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((issue) => issue.code === "INVALID_ORDERED_AT"));
});

test("rejects impossible calendar dates, clock times and timezone offsets", () => {
  const invalidDates = [
    "2026-02-30T12:30:00Z",
    "2026-13-11T12:30:00Z",
    "2026-11-11T25:30:00Z",
    "2026-11-11T12:30:00+14:30",
    "2026-11-11T12:30:00+25:00",
  ];

  for (const timestamp of invalidDates) {
    const row = goodRow.replace("2026-11-11T12:30:00+07:00", timestamp);
    const result = previewCommissionCsv(header + "\\n" + row, "shopee");
    assert.equal(result.ok, false, timestamp);
    assert.ok(
      result.errors.some((issue) => issue.code === "INVALID_ORDERED_AT"),
      timestamp,
    );
  }
});

test("rejects duplicate order/product/tracking rows to prevent double counting", () => {
  const result = previewCommissionCsv(header + "\n" + goodRow + "\n" + goodRow, "shopee");
  assert.equal(result.rows.length, 1);
  assert.equal(result.summary.duplicateRows, 1);
  assert.ok(result.errors.some((issue) => issue.code === "DUPLICATE_ORDER_LINE"));
});

test("rejects unsupported or duplicate headers", () => {
  const unsupported = previewCommissionCsv(header + ",access_token\n" + goodRow + ",secret", "shopee");
  assert.equal(unsupported.errors[0].code, "UNKNOWN_HEADER");
  const duplicate = previewCommissionCsv(header + ",order_id\n" + goodRow + ",ORD-2", "shopee");
  assert.equal(duplicate.errors[0].code, "DUPLICATE_HEADER");
});

test("handles quoted commas, escaped quotes and quoted newlines", () => {
  const csv = "order_id,order_status,ordered_at,currency,commission_amount,product_name\n" +
    'ORD-2,approved,2026-11-11T12:30:00Z,THB,5.00,"Pot, ""Premium""\nThai made"';
  const result = previewCommissionCsv(csv, "lazada");
  assert.equal(result.ok, true);
  assert.equal(result.rows[0].productName, 'Pot, "Premium"\nThai made');
});

test("rejects malformed quotes, invalid money and oversized files", () => {
  const malformed = previewCommissionCsv(header + '\n"ORD-1,settled', "shopee");
  assert.equal(malformed.errors[0].code, "UNCLOSED_QUOTE");
  const invalidMoney = previewCommissionCsv(header + "\n" + goodRow.replace("25.50", "NaN"), "shopee");
  assert.ok(invalidMoney.errors.some((issue) => issue.code === "INVALID_COMMISSION_AMOUNT"));
  const oversized = previewCommissionCsv("x".repeat(5 * 1024 * 1024 + 1), "shopee");
  assert.equal(oversized.errors[0].code, "FILE_TOO_LARGE");
});
