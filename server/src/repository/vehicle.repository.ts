import pool from "../config/db.js";
import type {
  CreateVehicleInput,
  UpdateVehicleInput,
  Vehicle,
} from "../types/vehicle.type.js";

const vehicleColumns =
  "vehicle_make, vehicle_number, driver_name, driver_sign, load";

export async function createVehicle(input: CreateVehicleInput): Promise<Vehicle> {
  const result = await pool.query<Vehicle>(
    `INSERT INTO vehicles (${vehicleColumns})
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, ${vehicleColumns}`,
    [
      input.vehicle_make,
      input.vehicle_number,
      input.driver_name,
      input.driver_sign,
      input.load,
    ],
  );

  return result.rows[0]!;
}

export async function getVehicles(): Promise<Vehicle[]> {
  const result = await pool.query<Vehicle>(
    `SELECT id, ${vehicleColumns}
     FROM vehicles
     ORDER BY id`,
  );

  return result.rows;
}

export async function getVehicleById(id: number): Promise<Vehicle | null> {
  const result = await pool.query<Vehicle>(
    `SELECT id, ${vehicleColumns}
     FROM vehicles
     WHERE id = $1`,
    [id],
  );

  return result.rows[0] ?? null;
}

export async function updateVehicle(
  id: number,
  input: UpdateVehicleInput,
): Promise<Vehicle | null> {
  const fields: Array<[keyof UpdateVehicleInput, string]> = [
    ["vehicle_make", "vehicle_make"],
    ["vehicle_number", "vehicle_number"],
    ["driver_name", "driver_name"],
    ["driver_sign", "driver_sign"],
    ["load", "load"],
  ];
  const updates = fields.filter(([key]) => input[key] !== undefined);

  if (updates.length === 0) {
    return getVehicleById(id);
  }

  const assignments = updates.map(
    ([, column], index) => `${column} = $${index + 1}`,
  );
  const values: Array<string | number> = updates.map(
    ([key]) => input[key]!,
  );
  values.push(id);

  const result = await pool.query<Vehicle>(
    `UPDATE vehicles
     SET ${assignments.join(", ")}
     WHERE id = $${values.length}
     RETURNING id, ${vehicleColumns}`,
    values,
  );

  return result.rows[0] ?? null;
}

export async function deleteVehicle(id: number): Promise<boolean> {
  const result = await pool.query("DELETE FROM vehicles WHERE id = $1", [id]);

  return result.rowCount !== null && result.rowCount > 0;
}
