import type { NextFunction, Request, Response } from "express";
import * as vehicleService from "../service/vehicle.service.js";
import type {
  CreateVehicleInput,
  UpdateVehicleInput,
} from "../types/vehicle.type.js";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function parseId(value: string | string[] | undefined): number | null {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) {
    return null;
  }

  const id = Number(value);
  return Number.isSafeInteger(id) && id <= 2147483647 ? id : null;
}

function parseCreateInput(body: unknown): CreateVehicleInput | null {
  if (
    !isRecord(body) ||
    !isNonEmptyString(body.vehicle_make) ||
    !isNonEmptyString(body.vehicle_number) ||
    (body.driver_name !== undefined && typeof body.driver_name !== "string") ||
    (body.driver_sign !== undefined && typeof body.driver_sign !== "string") ||
    (body.load !== undefined && typeof body.load !== "string")
  ) {
    return null;
  }

  return {
    vehicle_make: body.vehicle_make.trim(),
    vehicle_number: body.vehicle_number.trim(),
    driver_name: typeof body.driver_name === "string" ? body.driver_name.trim() : "",
    driver_sign: typeof body.driver_sign === "string" ? body.driver_sign.trim() : "",
    load: typeof body.load === "string" ? body.load.trim() : "",
  };
}

function parseUpdateInput(body: unknown): UpdateVehicleInput | null {
  if (!isRecord(body)) {
    return null;
  }

  const allowedFields = [
    "vehicle_make",
    "vehicle_number",
    "driver_name",
    "driver_sign",
    "load",
  ] as const;
  const keys = Object.keys(body);

  if (
    keys.length === 0 ||
    keys.some((key) => !allowedFields.includes(key as (typeof allowedFields)[number]))
  ) {
    return null;
  }

  const input: UpdateVehicleInput = {};

  for (const key of allowedFields) {
    const value = body[key];
    if (value === undefined) {
      continue;
    }
    if (key === "vehicle_make" || key === "vehicle_number") {
      if (!isNonEmptyString(value)) {
        return null;
      }
      input[key] = value.trim();
    } else {
      if (typeof value !== "string") {
        return null;
      }
      input[key] = value.trim();
    }
  }

  return input;
}

function sendInvalidRequest(res: Response, message: string): void {
  res.status(400).json({ success: false, message });
}

function isForeignKeyViolation(error: unknown): boolean {
  return isRecord(error) && error.code === "23503";
}

export async function createVehicle(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const input = parseCreateInput(req.body);
  if (!input) {
    sendInvalidRequest(
      res,
      "vehicle_make and vehicle_number are required; driver_name, driver_sign, and load must be strings",
    );
    return;
  }

  try {
    const vehicle = await vehicleService.createVehicle(input);
    res.status(201).json({ success: true, data: vehicle });
  } catch (error) {
    next(error);
  }
}

export async function getVehicles(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const vehicles = await vehicleService.getVehicles();
    res.status(200).json({ success: true, data: vehicles });
  } catch (error) {
    next(error);
  }
}

export async function getVehicleById(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const id = parseId(req.params.id);
  if (id === null) {
    sendInvalidRequest(res, "Vehicle id must be a positive integer");
    return;
  }

  try {
    const vehicle = await vehicleService.getVehicleById(id);
    if (!vehicle) {
      res.status(404).json({ success: false, message: "Vehicle not found" });
      return;
    }
    res.status(200).json({ success: true, data: vehicle });
  } catch (error) {
    next(error);
  }
}

export async function updateVehicle(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const id = parseId(req.params.id);
  if (id === null) {
    sendInvalidRequest(res, "Vehicle id must be a positive integer");
    return;
  }

  const input = parseUpdateInput(req.body);
  if (!input) {
    sendInvalidRequest(res, "Provide one or more valid vehicle fields to update");
    return;
  }

  try {
    const vehicle = await vehicleService.updateVehicle(id, input);
    if (!vehicle) {
      res.status(404).json({ success: false, message: "Vehicle not found" });
      return;
    }
    res.status(200).json({ success: true, data: vehicle });
  } catch (error) {
    next(error);
  }
}

export async function deleteVehicle(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const id = parseId(req.params.id);
  if (id === null) {
    sendInvalidRequest(res, "Vehicle id must be a positive integer");
    return;
  }

  try {
    const deleted = await vehicleService.deleteVehicle(id);
    if (!deleted) {
      res.status(404).json({ success: false, message: "Vehicle not found" });
      return;
    }
    res.status(204).end();
  } catch (error) {
    if (isForeignKeyViolation(error)) {
      res.status(409).json({
        success: false,
        message: "This vehicle is assigned to a transaction and cannot be deleted.",
      });
      return;
    }
    next(error);
  }
}
