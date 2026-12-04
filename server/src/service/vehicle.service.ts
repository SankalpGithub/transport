import {
  createVehicle as createVehicleRepository,
  deleteVehicle as deleteVehicleRepository,
  getVehicleById as getVehicleByIdRepository,
  getVehicles as getVehiclesRepository,
  updateVehicle as updateVehicleRepository,
} from "../repository/vehicle.repository.js";
import type {
  CreateVehicleInput,
  UpdateVehicleInput,
} from "../types/vehicle.type.js";

export function createVehicle(input: CreateVehicleInput) {
  return createVehicleRepository(input);
}

export function getVehicles() {
  return getVehiclesRepository();
}

export function getVehicleById(id: number) {
  return getVehicleByIdRepository(id);
}

export function updateVehicle(id: number, input: UpdateVehicleInput) {
  return updateVehicleRepository(id, input);
}

export function deleteVehicle(id: number) {
  return deleteVehicleRepository(id);
}
