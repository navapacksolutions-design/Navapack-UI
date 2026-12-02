import { api } from './api';

export interface InventoryMachine {
  id: string; name: string; department: string; type: string; processIds: string[]; active: boolean;
  manufacturer?: string; model_number?: string; serial_number?: string; location?: string; notes?: string;
}
export interface MachineRegister {
  machines: InventoryMachine[]; processes: { id: string; name: string }[]; canAdd: boolean; canEdit: boolean;
}
export async function fetchMachines() {
  return (await api.get<MachineRegister>('/machines/', { timeout: 15000 })).data;
}
export async function saveMachine(machine: Omit<InventoryMachine, 'id'>, id?: string) {
  return id ? (await api.patch<InventoryMachine>(`/machines/${id}/`, machine, { timeout: 15000 })).data
    : (await api.post<InventoryMachine>('/machines/', machine, { timeout: 15000 })).data;
}
