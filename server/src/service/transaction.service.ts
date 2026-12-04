import vehicles from "../data/vehicles.json" with { type: "json" };
import {
  createTransaction as createTransactionRepository,
  deleteTransaction as deleteTransactionRepository,
  getTransactionById as getTransactionByIdRepository,
  getTransactions as getTransactionsRepository,
  updateTransaction as updateTransactionRepository,
} from "../repository/transaction.repository.js";
import type {
  CreateTransactionInput,
  UpdateTransactionInput,
} from "../types/transaction.type.js";

const vehicleIds = new Set(vehicles.map((vehicle) => vehicle.id));

export function isKnownVehicleId(id: number): boolean {
  return vehicleIds.has(id);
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
