import {
  createCommodity as createCommodityRepository,
  deleteCommodity as deleteCommodityRepository,
  getCommodityById as getCommodityByIdRepository,
  getCommodities as getCommoditiesRepository,
  updateCommodity as updateCommodityRepository,
} from "../repository/commodity.repository.js";
import type {
  CreateCommodityInput,
  UpdateCommodityInput,
} from "../types/commodity.type.js";

export function createCommodity(input: CreateCommodityInput) {
  return createCommodityRepository(input);
}

export function getCommodities() {
  return getCommoditiesRepository();
}

export function getCommodityById(id: number) {
  return getCommodityByIdRepository(id);
}

export function updateCommodity(id: number, input: UpdateCommodityInput) {
  return updateCommodityRepository(id, input);
}

export function deleteCommodity(id: number) {
  return deleteCommodityRepository(id);
}
