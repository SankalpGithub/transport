export interface Vehicle {
  id: number;
  vehicle_make: string;
  vehicle_number: string;
  driver_name: string;
  driver_sign: string;
  load: string;
}

export interface CreateVehicleInput {
  vehicle_make: string;
  vehicle_number: string;
  driver_name: string;
  driver_sign: string;
  load: string;
}

export type UpdateVehicleInput = Partial<CreateVehicleInput>;
