import {
  createShop as createShopRepository,
  deleteShop as deleteShopRepository,
  getShopById as getShopByIdRepository,
  getShops as getShopsRepository,
  updateShop as updateShopRepository,
} from "../repository/shop.repository.js";
import type {
  CreateShopInput,
  UpdateShopInput,
} from "../types/shop.type.js";

export function createShop(input: CreateShopInput) {
  return createShopRepository(input);
}

export function getShops() {
  return getShopsRepository();
}

export function getShopById(id: number) {
  return getShopByIdRepository(id);
}

export function updateShop(id: number, input: UpdateShopInput) {
  return updateShopRepository(id, input);
}

export function deleteShop(id: number) {
  return deleteShopRepository(id);
}
