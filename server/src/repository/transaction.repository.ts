import pool from "../config/db.js";
import type {
  CreateTransactionInput,
  Transaction,
  UpdateTransactionInput,
} from "../types/transaction.type.js";

const insertColumns = `gate_pass_no, shop_id, aay_wheat_permit_no, aay_wheat,
  aay_rice_permit_no, aay_rice, phh_wheat_permit_no, phh_wheat,
  phh_rice_permit_no, phh_rice, sugar_permit_no, sugar, vehicle_id, "date"`;
const returnedColumns = `gate_pass_no, shop_id, aay_wheat_permit_no, aay_wheat,
  aay_rice_permit_no, aay_rice, phh_wheat_permit_no, phh_wheat,
  phh_rice_permit_no, phh_rice, sugar_permit_no, sugar, total,
  vehicle_id, to_char("date", 'YYYY-MM-DD') AS "date"`;

export async function createTransaction(
  input: CreateTransactionInput,
): Promise<Transaction> {
  const result = await pool.query<Transaction>(
    `INSERT INTO transactions (${insertColumns})
     VALUES (${Array.from({ length: 14 }, (_, index) => `$${index + 1}`).join(", ")})
     RETURNING id, ${returnedColumns}`,
    [
      input.gate_pass_no,
      input.shop_id,
      input.aay_wheat_permit_no,
      input.aay_wheat,
      input.aay_rice_permit_no,
      input.aay_rice,
      input.phh_wheat_permit_no,
      input.phh_wheat,
      input.phh_rice_permit_no,
      input.phh_rice,
      input.sugar_permit_no,
      input.sugar,
      input.vehicle_id,
      input.date,
    ],
  );

  return result.rows[0]!;
}

export async function getTransactions(): Promise<Transaction[]> {
  const result = await pool.query<Transaction>(
    `SELECT id, ${returnedColumns}
     FROM transactions
     ORDER BY id`,
  );

  return result.rows;
}

export async function getTransactionById(
  id: number,
): Promise<Transaction | null> {
  const result = await pool.query<Transaction>(
    `SELECT id, ${returnedColumns}
     FROM transactions
     WHERE id = $1`,
    [id],
  );

  return result.rows[0] ?? null;
}

export async function updateTransaction(
  id: number,
  input: UpdateTransactionInput,
): Promise<Transaction | null> {
  const fields: Array<[keyof UpdateTransactionInput, string]> = [
    ["gate_pass_no", "gate_pass_no"],
    ["shop_id", "shop_id"],
    ["aay_wheat_permit_no", "aay_wheat_permit_no"],
    ["aay_wheat", "aay_wheat"],
    ["aay_rice_permit_no", "aay_rice_permit_no"],
    ["aay_rice", "aay_rice"],
    ["phh_wheat_permit_no", "phh_wheat_permit_no"],
    ["phh_wheat", "phh_wheat"],
    ["phh_rice_permit_no", "phh_rice_permit_no"],
    ["phh_rice", "phh_rice"],
    ["sugar_permit_no", "sugar_permit_no"],
    ["sugar", "sugar"],
    ["vehicle_id", "vehicle_id"],
    ["date", '"date"'],
  ];
  const updates = fields.filter(([key]) => input[key] !== undefined);

  if (updates.length === 0) {
    return getTransactionById(id);
  }

  const assignments = updates.map(
    ([, column], index) => `${column} = $${index + 1}`,
  );
  const values: Array<number | string> = updates.map(
    ([key]) => input[key]!,
  );
  values.push(id);

  const result = await pool.query<Transaction>(
    `UPDATE transactions
     SET ${assignments.join(", ")}
     WHERE id = $${values.length}
     RETURNING id, ${returnedColumns}`,
    values,
  );

  return result.rows[0] ?? null;
}

export async function deleteTransaction(id: number): Promise<boolean> {
  const result = await pool.query(
    "DELETE FROM transactions WHERE id = $1",
    [id],
  );

  return result.rowCount !== null && result.rowCount > 0;
}
