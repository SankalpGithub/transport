import type { NextFunction, Request, Response } from "express";
import * as commodityService from "../service/commodity.service.js";
import type {
  CreateCommodityInput,
  UpdateCommodityInput,
} from "../types/commodity.type.js";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseRate(value: unknown): string | null {
  if (
    (typeof value !== "string" && typeof value !== "number") ||
    !/^\d{1,8}(?:\.\d{1,2})?$/.test(String(value))
  ) {
    return null;
  }
  return Number(value).toFixed(2);
}

function parseId(value: string | string[] | undefined): number | null {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id <= 2147483647 ? id : null;
}

function parseCreateInput(body: unknown): CreateCommodityInput | null {
  if (!isRecord(body) || typeof body.name !== "string" || !body.name.trim()) {
    return null;
  }
  const rate = parseRate(body.rate_per_kg);
  if (rate === null) return null;
  return { name: body.name.trim(), rate_per_kg: rate };
}

function parseUpdateInput(body: unknown): UpdateCommodityInput | null {
  if (!isRecord(body)) return null;
  const keys = Object.keys(body);
  if (!keys.length || keys.some((key) => !["name", "rate_per_kg"].includes(key))) {
    return null;
  }
  const input: UpdateCommodityInput = {};
  if (body.name !== undefined) {
    if (typeof body.name !== "string" || !body.name.trim()) return null;
    input.name = body.name.trim();
  }
  if (body.rate_per_kg !== undefined) {
    const rate = parseRate(body.rate_per_kg);
    if (rate === null) return null;
    input.rate_per_kg = rate;
  }
  return input;
}

function sendInvalidRequest(res: Response, message: string): void {
  res.status(400).json({ success: false, message });
}

function isForeignKeyViolation(error: unknown): boolean {
  return isRecord(error) && error.code === "23503";
}

export async function createCommodity(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const input = parseCreateInput(req.body);
  if (!input) {
    sendInvalidRequest(res, "Provide a commodity name and a non-negative rate_per_kg with up to 2 decimals");
    return;
  }
  try {
    res.status(201).json({
      success: true,
      data: await commodityService.createCommodity(input),
    });
  } catch (error) {
    next(error);
  }
}

export async function getCommodities(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    res.status(200).json({
      success: true,
      data: await commodityService.getCommodities(),
    });
  } catch (error) {
    next(error);
  }
}

export async function getCommodityById(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const id = parseId(req.params.id);
  if (id === null) {
    sendInvalidRequest(res, "Commodity id must be a positive integer");
    return;
  }
  try {
    const commodity = await commodityService.getCommodityById(id);
    if (!commodity) {
      res.status(404).json({ success: false, message: "Commodity not found" });
      return;
    }
    res.status(200).json({ success: true, data: commodity });
  } catch (error) {
    next(error);
  }
}

export async function updateCommodity(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const id = parseId(req.params.id);
  if (id === null) {
    sendInvalidRequest(res, "Commodity id must be a positive integer");
    return;
  }
  const input = parseUpdateInput(req.body);
  if (!input) {
    sendInvalidRequest(res, "Provide a valid commodity name and/or rate_per_kg");
    return;
  }
  try {
    const commodity = await commodityService.updateCommodity(id, input);
    if (!commodity) {
      res.status(404).json({ success: false, message: "Commodity not found" });
      return;
    }
    res.status(200).json({ success: true, data: commodity });
  } catch (error) {
    next(error);
  }
}

export async function deleteCommodity(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const id = parseId(req.params.id);
  if (id === null) {
    sendInvalidRequest(res, "Commodity id must be a positive integer");
    return;
  }
  try {
    const deleted = await commodityService.deleteCommodity(id);
    if (!deleted) {
      res.status(404).json({ success: false, message: "Commodity not found" });
      return;
    }
    res.status(204).end();
  } catch (error) {
    if (isForeignKeyViolation(error)) {
      res.status(409).json({
        success: false,
        message: "This commodity is used by a transaction and cannot be deleted.",
      });
      return;
    }
    next(error);
  }
}
