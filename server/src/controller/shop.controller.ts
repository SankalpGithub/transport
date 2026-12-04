import type { NextFunction, Request, Response } from "express";
import * as shopService from "../service/shop.service.js";
import type {
  CreateShopInput,
  UpdateShopInput,
} from "../types/shop.type.js";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isShopNumber(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value > 0 &&
    value <= 2147483647
  );
}

function parseId(value: string | string[] | undefined): number | null {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) {
    return null;
  }

  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
}

function parseCreateInput(body: unknown): CreateShopInput | null {
  if (
    !isRecord(body) ||
    !isShopNumber(body.shop_number) ||
    !isNonEmptyString(body.name) ||
    !isNonEmptyString(body.address) ||
    (body.owner_signature !== undefined &&
      body.owner_signature !== null &&
      typeof body.owner_signature !== "string")
  ) {
    return null;
  }

  return {
    shop_number: body.shop_number,
    name: body.name,
    address: body.address,
    owner_signature: body.owner_signature ?? null,
  };
}

function parseUpdateInput(body: unknown): UpdateShopInput | null {
  if (!isRecord(body)) {
    return null;
  }

  const allowedFields = [
    "shop_number",
    "name",
    "address",
    "owner_signature",
  ] as const;
  const keys = Object.keys(body);

  if (
    keys.length === 0 ||
    keys.some((key) => !allowedFields.includes(key as (typeof allowedFields)[number]))
  ) {
    return null;
  }

  const input: UpdateShopInput = {};

  for (const key of allowedFields) {
    const value = body[key];
    if (value === undefined) {
      continue;
    }

    if (key === "owner_signature") {
      if (value !== null && typeof value !== "string") {
        return null;
      }
      input.owner_signature = value;
    } else if (key === "shop_number") {
      if (!isShopNumber(value)) {
        return null;
      }
      input.shop_number = value;
    } else {
      if (!isNonEmptyString(value)) {
        return null;
      }
      input[key] = value;
    }
  }

  return input;
}

function sendInvalidRequest(res: Response, message: string): void {
  res.status(400).json({ success: false, message });
}

export async function createShop(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const input = parseCreateInput(req.body);
  if (!input) {
    sendInvalidRequest(
      res,
      "shop_number must be a positive integer; name and address are required; owner_signature must be a string or null",
    );
    return;
  }

  try {
    const shop = await shopService.createShop(input);
    res.status(201).json({ success: true, data: shop });
  } catch (error) {
    next(error);
  }
}

export async function getShops(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const shops = await shopService.getShops();
    res.status(200).json({ success: true, data: shops });
  } catch (error) {
    next(error);
  }
}

export async function getShopById(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const id = parseId(req.params.id);
  if (id === null) {
    sendInvalidRequest(res, "Shop id must be a positive integer");
    return;
  }

  try {
    const shop = await shopService.getShopById(id);
    if (!shop) {
      res.status(404).json({ success: false, message: "Shop not found" });
      return;
    }
    res.status(200).json({ success: true, data: shop });
  } catch (error) {
    next(error);
  }
}

export async function updateShop(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const id = parseId(req.params.id);
  if (id === null) {
    sendInvalidRequest(res, "Shop id must be a positive integer");
    return;
  }

  const input = parseUpdateInput(req.body);
  if (!input) {
    sendInvalidRequest(
      res,
      "Provide one or more valid shop fields to update",
    );
    return;
  }

  try {
    const shop = await shopService.updateShop(id, input);
    if (!shop) {
      res.status(404).json({ success: false, message: "Shop not found" });
      return;
    }
    res.status(200).json({ success: true, data: shop });
  } catch (error) {
    next(error);
  }
}

export async function deleteShop(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const id = parseId(req.params.id);
  if (id === null) {
    sendInvalidRequest(res, "Shop id must be a positive integer");
    return;
  }

  try {
    const deleted = await shopService.deleteShop(id);
    if (!deleted) {
      res.status(404).json({ success: false, message: "Shop not found" });
      return;
    }
    res.status(204).end();
  } catch (error) {
    next(error);
  }
}
