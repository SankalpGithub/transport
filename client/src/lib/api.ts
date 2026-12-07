export interface Shop {
  id: number;
  shop_number: number;
  name: string;
  address: string;
  owner_signature: string | null;
}

export interface ShopInput {
  shop_number: number;
  name: string;
  address: string;
  owner_signature: string | null;
}

export interface Transaction {
  id: number;
  gate_pass_no: number;
  shop_id: number;
  aay_wheat_permit_no: number;
  aay_wheat: string | number;
  aay_rice_permit_no: number;
  aay_rice: string | number;
  phh_wheat_permit_no: number;
  phh_wheat: string | number;
  phh_rice_permit_no: number;
  phh_rice: string | number;
  sugar_permit_no: number;
  sugar: string | number;
  total: string | number;
  vehicle_id: number;
  date: string;
  commodities: TransactionCommodity[];
}

export interface TransactionCommodity {
  commodity_id: number;
  name: string;
  rate_per_kg: string | number;
  permit_no: number;
  quantity: string | number;
}

export interface TransactionCommodityInput {
  commodity_id: number;
  permit_no: number;
  quantity: string;
}

export type TransactionInput = Omit<
  Transaction,
  | "id"
  | "total"
  | "aay_wheat"
  | "aay_rice"
  | "phh_wheat"
  | "phh_rice"
  | "sugar"
  | "commodities"
> & {
  aay_wheat: string;
  aay_rice: string;
  phh_wheat: string;
  phh_rice: string;
  sugar: string;
  commodities: TransactionCommodityInput[];
};

export interface Commodity {
  id: number;
  name: string;
  rate_per_kg: string | number;
}

export interface CommodityInput {
  name: string;
  rate_per_kg: string;
}

export interface Vehicle {
  id: number;
  vehicle_make: string;
  vehicle_number: string;
  driver_name: string;
  driver_sign: string;
  load: string;
}

export interface VehicleInput {
  vehicle_make: string;
  vehicle_number: string;
  driver_name: string;
  driver_sign: string;
  load: string;
}

export class ApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ApiError";
  }
}

type ApiResponse<T> = {
  data?: T;
  message?: string;
};

async function request<T>(
  path: string,
  init?: RequestInit,
): Promise<T | undefined> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        "ngrok-skip-browser-warning": "true",
        ...init?.headers,
      },
    });
  } catch {
    throw new ApiError("Could not reach the API. Is the server running?");
  }

  if (response.status === 204) return undefined;

  let body: ApiResponse<T>;
  try {
    body = (await response.json()) as ApiResponse<T>;
  } catch {
    if (!response.ok) {
      throw new ApiError(
        `Backend request failed (${response.status}). Check that the API server is running.`,
      );
    }
    throw new ApiError(
      `The API returned an invalid response (${response.status}).`,
    );
  }

  if (!response.ok) {
    throw new ApiError(body.message ?? `Request failed (${response.status}).`);
  }

  return body.data;
}

export async function getShops(): Promise<Shop[]> {
  return (await request<Shop[]>("/api/shops")) ?? [];
}

export async function getTransactions(): Promise<Transaction[]> {
  return (await request<Transaction[]>("/api/transactions")) ?? [];
}

export async function getVehicles(): Promise<Vehicle[]> {
  return (await request<Vehicle[]>("/api/vehicles")) ?? [];
}

export async function getCommodities(): Promise<Commodity[]> {
  return (await request<Commodity[]>("/api/commodities")) ?? [];
}

export function createCommodity(
  input: CommodityInput,
): Promise<Commodity | undefined> {
  return request<Commodity>("/api/commodities", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateCommodity(
  id: number,
  input: CommodityInput,
): Promise<Commodity | undefined> {
  return request<Commodity>(`/api/commodities/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function deleteCommodity(id: number): Promise<void> {
  return request<void>(`/api/commodities/${id}`, { method: "DELETE" }).then(
    () => undefined,
  );
}

export function createVehicle(input: VehicleInput): Promise<Vehicle | undefined> {
  return request<Vehicle>("/api/vehicles", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateVehicle(
  id: number,
  input: VehicleInput,
): Promise<Vehicle | undefined> {
  return request<Vehicle>(`/api/vehicles/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function deleteVehicle(id: number): Promise<void> {
  return request<void>(`/api/vehicles/${id}`, { method: "DELETE" }).then(
    () => undefined,
  );
}

export function createShop(input: ShopInput): Promise<Shop | undefined> {
  return request<Shop>("/api/shops", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateShop(
  id: number,
  input: ShopInput,
): Promise<Shop | undefined> {
  return request<Shop>(`/api/shops/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function deleteShop(id: number): Promise<void> {
  return request<void>(`/api/shops/${id}`, { method: "DELETE" }).then(
    () => undefined,
  );
}

export function createTransaction(
  input: TransactionInput,
): Promise<Transaction | undefined> {
  return request<Transaction>("/api/transactions", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateTransaction(
  id: number,
  input: TransactionInput,
): Promise<Transaction | undefined> {
  return request<Transaction>(`/api/transactions/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function deleteTransaction(id: number): Promise<void> {
  return request<void>(`/api/transactions/${id}`, { method: "DELETE" }).then(
    () => undefined,
  );
}
