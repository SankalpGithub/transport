import pool from "../config/db.js";
import type {
  CreateShopInput,
  Shop,
  UpdateShopInput,
} from "../types/shop.type.js";

export async function createShop(input: CreateShopInput): Promise<Shop> {
  const result = await pool.query<Shop>(
    `INSERT INTO shops (shop_number, name, address, owner_signature)
     VALUES ($1, $2, $3, $4)
     RETURNING id, shop_number, name, address, owner_signature`,
    [
      input.shop_number,
      input.name,
      input.address,
      input.owner_signature ?? null,
    ],
  );

  return result.rows[0]!;
}

export async function getShops(): Promise<Shop[]> {
  const result = await pool.query<Shop>(
    `SELECT id, shop_number, name, address, owner_signature
     FROM shops
     ORDER BY id`,
  );

  return result.rows;
}

export async function getShopById(id: number): Promise<Shop | null> {
  const result = await pool.query<Shop>(
    `SELECT id, shop_number, name, address, owner_signature
     FROM shops
     WHERE id = $1`,
    [id],
  );

  return result.rows[0] ?? null;
}

export async function updateShop(
  id: number,
  input: UpdateShopInput,
): Promise<Shop | null> {
  const fields: Array<[keyof UpdateShopInput, string]> = [
    ["shop_number", "shop_number"],
    ["name", "name"],
    ["address", "address"],
    ["owner_signature", "owner_signature"],
  ];
  const updates = fields.filter(([key]) => input[key] !== undefined);

  if (updates.length === 0) {
    return getShopById(id);
  }

  const assignments = updates.map(
    ([, column], index) => `${column} = $${index + 1}`,
  );
  const values: Array<string | number | null> = updates.map(
    ([key]) => input[key] ?? null,
  );
  values.push(id);

  const result = await pool.query<Shop>(
    `UPDATE shops
     SET ${assignments.join(", ")}
     WHERE id = $${values.length}
     RETURNING id, shop_number, name, address, owner_signature`,
    values,
  );

  return result.rows[0] ?? null;
}

export async function deleteShop(id: number): Promise<boolean> {
  const result = await pool.query("DELETE FROM shops WHERE id = $1", [id]);

  return result.rowCount !== null && result.rowCount > 0;
}
