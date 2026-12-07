import pool from "../config/db.js";
import type {
  Commodity,
  CreateCommodityInput,
  UpdateCommodityInput,
} from "../types/commodity.type.js";

export async function createCommodity(
  input: CreateCommodityInput,
): Promise<Commodity> {
  const result = await pool.query<Commodity>(
    `INSERT INTO commodities (name, rate_per_kg)
     VALUES ($1, $2)
     RETURNING id, name, rate_per_kg`,
    [input.name, input.rate_per_kg],
  );
  return result.rows[0]!;
}

export async function getCommodities(): Promise<Commodity[]> {
  const result = await pool.query<Commodity>(
    "SELECT id, name, rate_per_kg FROM commodities ORDER BY id",
  );
  return result.rows;
}

export async function getCommodityById(id: number): Promise<Commodity | null> {
  const result = await pool.query<Commodity>(
    "SELECT id, name, rate_per_kg FROM commodities WHERE id = $1",
    [id],
  );
  return result.rows[0] ?? null;
}

export async function updateCommodity(
  id: number,
  input: UpdateCommodityInput,
): Promise<Commodity | null> {
  const fields: Array<[keyof UpdateCommodityInput, string]> = [
    ["name", "name"],
    ["rate_per_kg", "rate_per_kg"],
  ];
  const updates = fields.filter(([key]) => input[key] !== undefined);
  if (!updates.length) return getCommodityById(id);

  const assignments = updates.map(
    ([, column], index) => `${column} = $${index + 1}`,
  );
  const values: string[] = updates.map(([key]) => input[key]!);
  values.push(String(id));

  const result = await pool.query<Commodity>(
    `UPDATE commodities
     SET ${assignments.join(", ")}
     WHERE id = $${values.length}
     RETURNING id, name, rate_per_kg`,
    values,
  );
  return result.rows[0] ?? null;
}

export async function deleteCommodity(id: number): Promise<boolean> {
  const result = await pool.query("DELETE FROM commodities WHERE id = $1", [id]);
  return result.rowCount !== null && result.rowCount > 0;
}
