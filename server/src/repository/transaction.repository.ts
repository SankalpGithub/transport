import pool from "../config/db.js";
import type { PoolClient } from "pg";
import type {
  CreateTransactionInput,
  Transaction,
  TransactionCommodityInput,
  UpdateTransactionInput,
} from "../types/transaction.type.js";

const insertColumns = `gate_pass_no, shop_id, aay_wheat_permit_no, aay_wheat,
  aay_rice_permit_no, aay_rice, phh_wheat_permit_no, phh_wheat,
  phh_rice_permit_no, phh_rice, sugar_permit_no, sugar, vehicle_id, "date"`;
const returnedColumns = `t.gate_pass_no, t.shop_id, t.aay_wheat_permit_no, t.aay_wheat,
  t.aay_rice_permit_no, t.aay_rice, t.phh_wheat_permit_no, t.phh_wheat,
  t.phh_rice_permit_no, t.phh_rice, t.sugar_permit_no, t.sugar,
  CASE WHEN EXISTS (
    SELECT 1 FROM transaction_commodities tc WHERE tc.transaction_id = t.id
  ) THEN (
    SELECT COALESCE(SUM(tc.quantity), 0)
    FROM transaction_commodities tc WHERE tc.transaction_id = t.id
  ) ELSE t.total END AS total,
  t.vehicle_id, to_char(t."date", 'YYYY-MM-DD') AS "date",
  COALESCE((
    SELECT json_agg(json_build_object(
      'commodity_id', c.id,
      'name', c.name,
      'rate_per_kg', c.rate_per_kg,
      'permit_no', tc.permit_no,
      'quantity', tc.quantity
    ) ORDER BY c.id)
    FROM transaction_commodities tc
    JOIN commodities c ON c.id = tc.commodity_id
    WHERE tc.transaction_id = t.id
  ), '[]'::json) AS commodities`;

async function replaceCommodities(
  client: PoolClient,
  transactionId: number,
  commodities: TransactionCommodityInput[],
): Promise<void> {
  await client.query(
    "DELETE FROM transaction_commodities WHERE transaction_id = $1",
    [transactionId],
  );
  for (const commodity of commodities) {
    await client.query(
      `INSERT INTO transaction_commodities
         (transaction_id, commodity_id, permit_no, quantity)
       VALUES ($1, $2, $3, $4)`,
      [
        transactionId,
        commodity.commodity_id,
        commodity.permit_no,
        commodity.quantity,
      ],
    );
  }
}

async function getTransactionByIdWithClient(
  client: PoolClient,
  id: number,
): Promise<Transaction | null> {
  const result = await client.query<Transaction>(
    `SELECT t.id, ${returnedColumns}
     FROM transactions t
     WHERE t.id = $1`,
    [id],
  );
  return result.rows[0] ?? null;
}

export async function createTransaction(
  input: CreateTransactionInput,
): Promise<Transaction> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query<{ id: number }>(
      `INSERT INTO transactions (${insertColumns})
       VALUES (${Array.from({ length: 14 }, (_, index) => `$${index + 1}`).join(", ")})
       RETURNING id`,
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
    const id = result.rows[0]!.id;
    await replaceCommodities(client, id, input.commodities);
    const transaction = await getTransactionByIdWithClient(client, id);
    if (!transaction) throw new Error("Created transaction could not be loaded");
    await client.query("COMMIT");
    return transaction;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function getTransactions(): Promise<Transaction[]> {
  const result = await pool.query<Transaction>(
    `SELECT t.id, ${returnedColumns}
     FROM transactions t
     ORDER BY t.id`,
  );

  return result.rows;
}

export async function getTransactionById(
  id: number,
): Promise<Transaction | null> {
  const result = await pool.query<Transaction>(
    `SELECT t.id, ${returnedColumns}
     FROM transactions t
     WHERE t.id = $1`,
    [id],
  );

  return result.rows[0] ?? null;
}

export async function updateTransaction(
  id: number,
  input: UpdateTransactionInput,
): Promise<Transaction | null> {
  const fields: Array<
    [Exclude<keyof UpdateTransactionInput, "commodities">, string]
  > = [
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
  if (updates.length === 0 && input.commodities === undefined) {
    return getTransactionById(id);
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const existing = await client.query(
      "SELECT id FROM transactions WHERE id = $1 FOR UPDATE",
      [id],
    );
    if (existing.rowCount === 0) {
      await client.query("ROLLBACK");
      return null;
    }

    if (updates.length) {
      const assignments = updates.map(
        ([, column], index) => `${column} = $${index + 1}`,
      );
      const values: Array<number | string> = updates.map(
        ([key]) => input[key]!,
      );
      values.push(id);
      const result = await client.query(
        `UPDATE transactions
         SET ${assignments.join(", ")}
         WHERE id = $${values.length}`,
        values,
      );
      if (result.rowCount === 0) throw new Error("Transaction disappeared during update");
    }

    if (input.commodities !== undefined) {
      await replaceCommodities(client, id, input.commodities);
    }
    const transaction = await getTransactionByIdWithClient(client, id);
    await client.query("COMMIT");
    return transaction;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function deleteTransaction(id: number): Promise<boolean> {
  const result = await pool.query(
    "DELETE FROM transactions WHERE id = $1",
    [id],
  );

  return result.rowCount !== null && result.rowCount > 0;
}
