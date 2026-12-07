export interface Commodity {
  id: number;
  name: string;
  rate_per_kg: string;
}

export interface CreateCommodityInput {
  name: string;
  rate_per_kg: string;
}

export type UpdateCommodityInput = Partial<CreateCommodityInput>;
