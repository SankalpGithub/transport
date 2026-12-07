export interface Transaction {
  id: number;
  gate_pass_no: number;
  shop_id: number;
  aay_wheat_permit_no: number;
  aay_wheat: string;
  aay_rice_permit_no: number;
  aay_rice: string;
  phh_wheat_permit_no: number;
  phh_wheat: string;
  phh_rice_permit_no: number;
  phh_rice: string;
  sugar_permit_no: number;
  sugar: string;
  total: string;
  vehicle_id: number;
  date: string;
  commodities: TransactionCommodity[];
}

export interface TransactionCommodity {
  commodity_id: number;
  name: string;
  rate_per_kg: string;
  permit_no: number;
  quantity: string;
}

export interface TransactionCommodityInput {
  commodity_id: number;
  permit_no: number;
  quantity: string;
}

export type CreateTransactionInput = Omit<
  Transaction,
  "id" | "total" | "commodities"
> & {
  commodities: TransactionCommodityInput[];
};

export type UpdateTransactionInput = Partial<
  Omit<CreateTransactionInput, "commodities">
> & {
  commodities?: TransactionCommodityInput[];
};
