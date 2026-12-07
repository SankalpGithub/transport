import type { NextFunction, Request, Response } from "express";
import * as transactionService from "../service/transaction.service.js";
import type {
  CreateTransactionInput,
  TransactionCommodityInput,
  UpdateTransactionInput,
} from "../types/transaction.type.js";

const integerFields = [
  "gate_pass_no",
  "shop_id",
  "aay_wheat_permit_no",
  "aay_rice_permit_no",
  "phh_wheat_permit_no",
  "phh_rice_permit_no",
  "sugar_permit_no",
  "vehicle_id",
] as const;
const quantityFields = [
  "aay_wheat",
  "aay_rice",
  "phh_wheat",
  "phh_rice",
  "sugar",
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isInteger(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= -2147483648 &&
    value <= 2147483647
  );
}

function isValidDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value &&
    value.slice(0, 4) !== "0000"
  );
}

function parseQuantity(value: unknown): string | null {
  let raw: string;
  if (typeof value === "number") {
    const hundredths = value * 100;
    if (
      !Number.isFinite(value) ||
      value < 0 ||
      Math.abs(hundredths - Math.round(hundredths)) > 0.0000001
    ) {
      return null;
    }
    raw = (Math.round(hundredths) / 100).toFixed(2);
  } else if (typeof value === "string") {
    raw = value.trim();
  } else {
    return null;
  }

  if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(raw)) {
    return null;
  }

  const [whole, fraction = ""] = raw.split(".");
  if (Number(whole) > 9999999999) {
    return null;
  }

  return `${Number(whole)}.${fraction.padEnd(2, "0")}`;
}

function parseCommodities(value: unknown): TransactionCommodityInput[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const commodities: TransactionCommodityInput[] = [];
  const seen = new Set<number>();
  for (const item of value) {
    if (
      !isRecord(item) ||
      !isInteger(item.commodity_id) ||
      item.commodity_id <= 0 ||
      !isInteger(item.permit_no) ||
      item.permit_no < 0 ||
      seen.has(item.commodity_id)
    ) {
      return null;
    }
    const quantity = parseQuantity(item.quantity);
    if (quantity === null) return null;
    seen.add(item.commodity_id);
    commodities.push({
      commodity_id: item.commodity_id,
      permit_no: item.permit_no,
      quantity,
    });
  }
  return commodities;
}

function parseId(value: string | string[] | undefined): number | null {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) {
    return null;
  }

  const id = Number(value);
  return Number.isSafeInteger(id) && id <= 2147483647 ? id : null;
}

function parseCreateInput(body: unknown): CreateTransactionInput | null {
  if (!isRecord(body) || !isValidDate(body.date)) {
    return null;
  }

  const gatePassNo = body.gate_pass_no;
  const shopId = body.shop_id;
  const aayWheatPermitNo = body.aay_wheat_permit_no;
  const aayRicePermitNo = body.aay_rice_permit_no;
  const phhWheatPermitNo = body.phh_wheat_permit_no;
  const phhRicePermitNo = body.phh_rice_permit_no;
  const sugarPermitNo = body.sugar_permit_no;
  const vehicleId = body.vehicle_id;
  if (
    !isInteger(gatePassNo) ||
    !isInteger(shopId) ||
    shopId <= 0 ||
    !isInteger(aayWheatPermitNo) ||
    !isInteger(aayRicePermitNo) ||
    !isInteger(phhWheatPermitNo) ||
    !isInteger(phhRicePermitNo) ||
    !isInteger(sugarPermitNo) ||
    !isInteger(vehicleId) ||
    vehicleId <= 0
  ) {
    return null;
  }

  const aayWheat = parseQuantity(body.aay_wheat);
  const aayRice = parseQuantity(body.aay_rice);
  const phhWheat = parseQuantity(body.phh_wheat);
  const phhRice = parseQuantity(body.phh_rice);
  const sugar = parseQuantity(body.sugar);
  const commodities = parseCommodities(body.commodities);
  if (
    aayWheat === null ||
    aayRice === null ||
    phhWheat === null ||
    phhRice === null ||
    sugar === null ||
    commodities === null
  ) {
    return null;
  }

  return {
    gate_pass_no: gatePassNo,
    shop_id: shopId,
    aay_wheat_permit_no: aayWheatPermitNo,
    aay_wheat: aayWheat,
    aay_rice_permit_no: aayRicePermitNo,
    aay_rice: aayRice,
    phh_wheat_permit_no: phhWheatPermitNo,
    phh_wheat: phhWheat,
    phh_rice_permit_no: phhRicePermitNo,
    phh_rice: phhRice,
    sugar_permit_no: sugarPermitNo,
    sugar,
    vehicle_id: vehicleId,
    date: body.date,
    commodities,
  };
}

function parseUpdateInput(body: unknown): UpdateTransactionInput | null {
  if (!isRecord(body)) {
    return null;
  }

  const allowedFields: readonly string[] = [
    ...integerFields,
    ...quantityFields,
    "commodities",
    "date",
  ];
  const keys = Object.keys(body);
  if (
    keys.length === 0 ||
    keys.some((key) => !allowedFields.includes(key))
  ) {
    return null;
  }

  const input: UpdateTransactionInput = {};

  for (const field of integerFields) {
    const value = body[field];
    if (value === undefined) {
      continue;
    }
    if (!isInteger(value)) {
      return null;
    }
    input[field] = value;
  }

  for (const field of quantityFields) {
    const value = body[field];
    if (value === undefined) {
      continue;
    }
    const quantity = parseQuantity(value);
    if (quantity === null) {
      return null;
    }
    input[field] = quantity;
  }

  if (body.commodities !== undefined) {
    const commodities = parseCommodities(body.commodities);
    if (commodities === null) return null;
    input.commodities = commodities;
  }

  if (body.date !== undefined) {
    if (!isValidDate(body.date)) {
      return null;
    }
    input.date = body.date;
  }

  if (
    (input.shop_id !== undefined && input.shop_id <= 0) ||
    (input.vehicle_id !== undefined && input.vehicle_id <= 0)
  ) {
    return null;
  }

  return input;
}

async function hasValidVehicle(
  vehicleId: number | undefined,
  res: Response,
): Promise<boolean> {
  if (
    vehicleId !== undefined &&
    !(await transactionService.isKnownVehicleId(vehicleId))
  ) {
    res.status(400).json({
      success: false,
      message: "vehicle_id must match a registered vehicle",
    });
    return false;
  }
  return true;
}

async function hasValidCommodities(
  commodities: TransactionCommodityInput[] | undefined,
  res: Response,
): Promise<boolean> {
  if (
    commodities !== undefined &&
    !(await transactionService.areKnownCommodityIds(
      commodities.map((commodity) => commodity.commodity_id),
    ))
  ) {
    res.status(400).json({
      success: false,
      message: "Every commodity_id must match a registered commodity",
    });
    return false;
  }
  return true;
}

function sendInvalidRequest(res: Response, message: string): void {
  res.status(400).json({ success: false, message });
}

export async function createTransaction(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const input = parseCreateInput(req.body);
  if (!input) {
    sendInvalidRequest(
      res,
      "Provide integer permit and ID fields, quintals.kg quantities (for example 20.50), and date in YYYY-MM-DD format; total is calculated automatically",
    );
    return;
  }
  try {
    if (!(await hasValidVehicle(input.vehicle_id, res))) {
      return;
    }
    if (!(await hasValidCommodities(input.commodities, res))) {
      return;
    }
    const transaction = await transactionService.createTransaction(input);
    res.status(201).json({ success: true, data: transaction });
  } catch (error) {
    next(error);
  }
}

export async function getTransactions(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const transactions = await transactionService.getTransactions();
    res.status(200).json({ success: true, data: transactions });
  } catch (error) {
    next(error);
  }
}

export async function getTransactionById(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const id = parseId(req.params.id);
  if (id === null) {
    sendInvalidRequest(res, "Transaction id must be a positive integer");
    return;
  }

  try {
    const transaction = await transactionService.getTransactionById(id);
    if (!transaction) {
      res.status(404).json({ success: false, message: "Transaction not found" });
      return;
    }
    res.status(200).json({ success: true, data: transaction });
  } catch (error) {
    next(error);
  }
}

export async function updateTransaction(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const id = parseId(req.params.id);
  if (id === null) {
    sendInvalidRequest(res, "Transaction id must be a positive integer");
    return;
  }

  const input = parseUpdateInput(req.body);
  if (!input) {
    sendInvalidRequest(
      res,
      "Provide valid transaction fields; quantities must use quintals.kg format (for example 20.50); total is calculated automatically",
    );
    return;
  }
  try {
    if (!(await hasValidVehicle(input.vehicle_id, res))) {
      return;
    }
    if (!(await hasValidCommodities(input.commodities, res))) {
      return;
    }
    const transaction = await transactionService.updateTransaction(id, input);
    if (!transaction) {
      res.status(404).json({ success: false, message: "Transaction not found" });
      return;
    }
    res.status(200).json({ success: true, data: transaction });
  } catch (error) {
    next(error);
  }
}

export async function deleteTransaction(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const id = parseId(req.params.id);
  if (id === null) {
    sendInvalidRequest(res, "Transaction id must be a positive integer");
    return;
  }

  try {
    const deleted = await transactionService.deleteTransaction(id);
    if (!deleted) {
      res.status(404).json({ success: false, message: "Transaction not found" });
      return;
    }
    res.status(204).end();
  } catch (error) {
    next(error);
  }
}
