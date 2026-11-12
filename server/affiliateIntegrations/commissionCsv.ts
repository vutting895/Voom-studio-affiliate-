import type { AffiliateMarketplace } from "./providerStatus.ts";

export type CommissionOrderStatus =
  | "pending"
  | "approved"
  | "settled"
  | "cancelled"
  | "refunded"
  | "rejected";

export interface NormalizedCommissionRow {
  marketplace: AffiliateMarketplace;
  orderId: string;
  productId?: string;
  productName?: string;
  trackingId?: string;
  subId?: string;
  orderStatus: CommissionOrderStatus;
  orderedAt: string;
  updatedAt?: string;
  currency: string;
  commissionAmount: number;
  refundAmount: number;
}

export interface CommissionCsvIssue {
  row: number;
  code: string;
  message: string;
}

export interface CommissionCsvPreview {
  ok: boolean;
  marketplace: AffiliateMarketplace;
  rows: NormalizedCommissionRow[];
  errors: CommissionCsvIssue[];
  summary: {
    totalRows: number;
    acceptedRows: number;
    rejectedRows: number;
    duplicateRows: number;
  };
}

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_ROWS = 10_000;
const MAX_COLUMNS = 32;
const MAX_FIELD_LENGTH = 2_048;
const REQUIRED_HEADERS = [
  "order_id",
  "order_status",
  "ordered_at",
  "currency",
  "commission_amount",
] as const;
const ALLOWED_HEADERS = new Set([
  ...REQUIRED_HEADERS,
  "product_id",
  "product_name",
  "tracking_id",
  "sub_id",
  "updated_at",
  "refund_amount",
]);
const ORDER_STATUSES = new Set<CommissionOrderStatus>([
  "pending",
  "approved",
  "settled",
  "cancelled",
  "refunded",
  "rejected",
]);

class CsvParseError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
  }
}

/** Strict RFC-4180-style CSV reader with bounded rows, columns and field sizes. */
function parseCsvRecords(input: string): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let quoted = false;
  let quoteClosed = false;

  const pushField = () => {
    if (field.length > MAX_FIELD_LENGTH) {
      throw new CsvParseError("FIELD_TOO_LARGE", "A CSV field exceeds 2,048 characters.");
    }
    record.push(field);
    field = "";
    quoteClosed = false;
    if (record.length > MAX_COLUMNS) {
      throw new CsvParseError("TOO_MANY_COLUMNS", "CSV exceeds the 32-column limit.");
    }
  };

  const pushRecord = () => {
    pushField();
    if (record.some((value) => value.trim() !== "")) {
      records.push(record);
      if (records.length > MAX_ROWS + 1) {
        throw new CsvParseError("TOO_MANY_ROWS", "CSV exceeds the 10,000 data-row limit.");
      }
    }
    record = [];
  };

  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];

    if (quoted) {
      if (char === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
          quoteClosed = true;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (quoteClosed) {
      if (char === ",") {
        pushField();
      } else if (char === "\n" || char === "\r") {
        if (char === "\r" && input[i + 1] === "\n") i += 1;
        pushRecord();
      } else {
        throw new CsvParseError("INVALID_QUOTE_TRAILING_DATA", "Unexpected data after a closing quote.");
      }
      continue;
    }

    if (char === '"') {
      if (field.length !== 0) {
        throw new CsvParseError("INVALID_QUOTE_POSITION", "A quote may only begin an empty CSV field.");
      }
      quoted = true;
    } else if (char === ",") {
      pushField();
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && input[i + 1] === "\n") i += 1;
      pushRecord();
    } else {
      field += char;
      if (field.length > MAX_FIELD_LENGTH) {
        throw new CsvParseError("FIELD_TOO_LARGE", "A CSV field exceeds 2,048 characters.");
      }
    }
  }

  if (quoted) {
    throw new CsvParseError("UNCLOSED_QUOTE", "CSV contains an unclosed quoted field.");
  }
  if (field.length > 0 || record.length > 0 || quoteClosed) {
    pushRecord();
  }
  return records;
}

function parseMoney(value: string, fieldName: string): number | null {
  const normalized = value.trim();
  if (!/^-?(?:0|[1-9]\d*)(?:\.\d{1,2})?$/.test(normalized)) return null;
  const amount = Number(normalized);
  if (!Number.isFinite(amount) || Math.abs(amount) > 1_000_000_000) return null;
  if (fieldName === "refund_amount" && amount < 0) return null;
  return amount;
}

function normalizeTimestamp(value: string): string | null {
  const normalized = value.trim();
  const match = normalized.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?(Z|([+-])(\d{2}):(\d{2}))$/,
  );
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  const daysInMonth = [
    31,
    year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28,
    31, 30, 31, 30, 31, 31, 30, 31, 30, 31,
  ][month - 1];

  if (
    month < 1 ||
    month > 12 ||
    !daysInMonth ||
    day < 1 ||
    day > daysInMonth ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return null;
  }

  if (match[8] !== "Z") {
    const offsetHour = Number(match[10]);
    const offsetMinute = Number(match[11]);
    if (
      offsetMinute > 59 ||
      offsetHour > 14 ||
      (offsetHour === 14 && offsetMinute !== 0)
    ) {
      return null;
    }
  }

  const time = Date.parse(normalized);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

/**
 * Parse a canonical, user-mapped CSV into a review-only preview.
 * This function performs no network calls and writes no data.
 */
export function previewCommissionCsv(
  csv: string,
  marketplace: AffiliateMarketplace,
): CommissionCsvPreview {
  const empty = (errors: CommissionCsvIssue[] = []): CommissionCsvPreview => ({
    ok: false,
    marketplace,
    rows: [],
    errors,
    summary: { totalRows: 0, acceptedRows: 0, rejectedRows: 0, duplicateRows: 0 },
  });

  if (marketplace !== "shopee" && marketplace !== "lazada") {
    return empty([{ row: 0, code: "MARKETPLACE_NOT_ALLOWED", message: "Only Shopee and Lazada are supported affiliate sources." }]);
  }
  if (typeof csv !== "string" || csv.trim() === "") {
    return empty([{ row: 0, code: "EMPTY_FILE", message: "CSV content is empty." }]);
  }
  if (Buffer.byteLength(csv, "utf8") > MAX_BYTES) {
    return empty([{ row: 0, code: "FILE_TOO_LARGE", message: "CSV exceeds the 5 MB limit." }]);
  }

  let records: string[][];
  try {
    records = parseCsvRecords(csv.replace(/^\uFEFF/, ""));
  } catch (error) {
    const issue = error instanceof CsvParseError
      ? { row: 0, code: error.code, message: error.message }
      : { row: 0, code: "CSV_PARSE_FAILED", message: "CSV could not be parsed." };
    return empty([issue]);
  }

  if (records.length < 2) {
    return empty([{ row: 0, code: "HEADER_OR_ROWS_MISSING", message: "CSV must contain a header and at least one data row." }]);
  }

  const headers = records[0].map((value) => value.trim().toLowerCase());
  if (headers.some((header) => !header)) {
    return empty([{ row: 1, code: "EMPTY_HEADER", message: "CSV contains an empty column header." }]);
  }
  if (new Set(headers).size !== headers.length) {
    return empty([{ row: 1, code: "DUPLICATE_HEADER", message: "CSV contains duplicate column headers." }]);
  }

  const unknown = headers.filter((header) => !ALLOWED_HEADERS.has(header));
  if (unknown.length) {
    return empty([{ row: 1, code: "UNKNOWN_HEADER", message: "Unsupported columns: " + unknown.join(", ") }]);
  }
  const missing = REQUIRED_HEADERS.filter((header) => !headers.includes(header));
  if (missing.length) {
    return empty([{ row: 1, code: "MISSING_REQUIRED_HEADER", message: "Missing required columns: " + missing.join(", ") }]);
  }

  const index = new Map(headers.map((header, position) => [header, position]));
  const read = (record: string[], key: string) => {
    const position = index.get(key);
    return position === undefined ? "" : (record[position] ?? "").trim();
  };

  const rows: NormalizedCommissionRow[] = [];
  const errors: CommissionCsvIssue[] = [];
  const seen = new Set<string>();
  let duplicateRows = 0;
  const dataRecords = records.slice(1);

  dataRecords.forEach((record, offset) => {
    const rowNumber = offset + 2;
    if (record.length !== headers.length) {
      errors.push({ row: rowNumber, code: "COLUMN_COUNT_MISMATCH", message: "Row has a different number of columns than the header." });
      return;
    }

    const orderId = read(record, "order_id");
    const statusValue = read(record, "order_status").toLowerCase() as CommissionOrderStatus;
    const orderedAt = normalizeTimestamp(read(record, "ordered_at"));
    const updatedAtValue = read(record, "updated_at");
    const updatedAt = updatedAtValue ? normalizeTimestamp(updatedAtValue) : undefined;
    const currency = read(record, "currency").toUpperCase();
    const commissionAmount = parseMoney(read(record, "commission_amount"), "commission_amount");
    const refundAmountValue = read(record, "refund_amount");
    const refundAmount = refundAmountValue ? parseMoney(refundAmountValue, "refund_amount") : 0;

    const rowIssues: CommissionCsvIssue[] = [];
    if (!orderId || orderId.length > 128) rowIssues.push({ row: rowNumber, code: "INVALID_ORDER_ID", message: "order_id is required and must be at most 128 characters." });
    if (!ORDER_STATUSES.has(statusValue)) rowIssues.push({ row: rowNumber, code: "INVALID_ORDER_STATUS", message: "order_status must be pending, approved, settled, cancelled, refunded or rejected." });
    if (!orderedAt) rowIssues.push({ row: rowNumber, code: "INVALID_ORDERED_AT", message: "ordered_at must be ISO 8601 with an explicit timezone." });
    if (updatedAtValue && !updatedAt) rowIssues.push({ row: rowNumber, code: "INVALID_UPDATED_AT", message: "updated_at must be ISO 8601 with an explicit timezone." });
    if (!/^[A-Z]{3}$/.test(currency)) rowIssues.push({ row: rowNumber, code: "INVALID_CURRENCY", message: "currency must be a three-letter currency code." });
    if (commissionAmount === null) rowIssues.push({ row: rowNumber, code: "INVALID_COMMISSION_AMOUNT", message: "commission_amount must be a numeric amount with at most two decimals." });
    if (refundAmount === null) rowIssues.push({ row: rowNumber, code: "INVALID_REFUND_AMOUNT", message: "refund_amount must be zero or a positive amount with at most two decimals." });

    const productId = read(record, "product_id");
    const trackingId = read(record, "tracking_id");
    const duplicateKey = [orderId, productId, trackingId].join("\u001f");
    if (orderId && seen.has(duplicateKey)) {
      duplicateRows += 1;
      rowIssues.push({ row: rowNumber, code: "DUPLICATE_ORDER_LINE", message: "Duplicate order/product/tracking row; exclude or reconcile it before importing." });
    }

    if (rowIssues.length) {
      errors.push(...rowIssues);
      return;
    }

    seen.add(duplicateKey);
    rows.push({
      marketplace,
      orderId,
      ...(productId ? { productId } : {}),
      ...(read(record, "product_name") ? { productName: read(record, "product_name") } : {}),
      ...(trackingId ? { trackingId } : {}),
      ...(read(record, "sub_id") ? { subId: read(record, "sub_id") } : {}),
      orderStatus: statusValue,
      orderedAt: orderedAt!,
      ...(updatedAt ? { updatedAt } : {}),
      currency,
      commissionAmount: commissionAmount!,
      refundAmount: refundAmount!,
    });
  });

  return {
    ok: errors.length === 0 && rows.length > 0,
    marketplace,
    rows,
    errors,
    summary: {
      totalRows: dataRecords.length,
      acceptedRows: rows.length,
      rejectedRows: dataRecords.length - rows.length,
      duplicateRows,
    },
  };
}
