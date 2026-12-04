export interface Shop {
  id: number;
  shop_number: number;
  name: string;
  address: string;
  owner_signature: string | null;
}

export interface CreateShopInput {
  shop_number: number;
  name: string;
  address: string;
  owner_signature?: string | null;
}

export type UpdateShopInput = Partial<CreateShopInput>;
