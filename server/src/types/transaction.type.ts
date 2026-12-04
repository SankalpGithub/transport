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
}

export type CreateTransactionInput = Omit<Transaction, "id" | "total">;

export type UpdateTransactionInput = Partial<CreateTransactionInput>;
