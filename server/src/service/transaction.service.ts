import {
  createTransaction as createTransactionRepository,
  deleteTransaction as deleteTransactionRepository,
  getTransactionById as getTransactionByIdRepository,
  getTransactions as getTransactionsRepository,
  updateTransaction as updateTransactionRepository,
} from "../repository/transaction.repository.js";
import { getVehicleById } from "../repository/vehicle.repository.js";
import { getCommodityById } from "../repository/commodity.repository.js";
import type {
  CreateTransactionInput,
  UpdateTransactionInput,
} from "../types/transaction.type.js";

export async function isKnownVehicleId(id: number): Promise<boolean> {
  return (await getVehicleById(id)) !== null;
}

export async function areKnownCommodityIds(ids: number[]): Promise<boolean> {
  const commodities = await Promise.all(ids.map((id) => getCommodityById(id)));
  return commodities.every((commodity) => commodity !== null);
}

export function createTransaction(input: CreateTransactionInput) {
  return createTransactionRepository(input);
}

export function getTransactions() {
  return getTransactionsRepository();
}

export function getTransactionById(id: number) {
  return getTransactionByIdRepository(id);
}

export function updateTransaction(
  id: number,
  input: UpdateTransactionInput,
) {
  return updateTransactionRepository(id, input);
}

export function deleteTransaction(id: number) {
  return deleteTransactionRepository(id);
}
