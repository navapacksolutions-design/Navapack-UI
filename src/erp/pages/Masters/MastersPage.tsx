import { useSharedEntry, useSharedEntryAccess } from '@erp/context/SharedEntriesContext';
import { fetchMachines } from '@erp/lib/machinesApi';
import { UnitsManager } from './UnitsManager';
import { UsersManager } from './UsersManager';
import { useSearchParams } from 'react-router-dom';
import { GenerateQuotation } from '@erp/components/GenerateQuotation';
import { useCommercial } from '@erp/context/CommercialContext';
import { useModels } from '@erp/context/ModelsContext';
import { ModelManager } from './ModelManager';
import { useState } from "react";
import { MasterTable, type MasterColumn } from "@erp/pages/Masters/MasterTable";
import type { Customer, Department, Item, MasterUser, Model, Supplier } from "@erp/types";

type MasterKey = "units" | "items" | "models" | "customers" | "suppliers" | "departments" | "users";
type MasterData = Item | Model | Customer | Supplier | Department | MasterUser;

interface MasterConfig {
  label: string;
  columns: MasterColumn[];
  rows: MasterData[];
}

const CONFIG_COLUMNS: Record<MasterKey, MasterColumn[]> = {
  units: [],
  items: [
    { key: "name", label: "Name" },
    { key: "unit", label: "Unit" },
    { key: "category", label: "Category" },
  ],
  models: [
    { key: "name", label: "Name" },
    { key: "billOfMaterials", label: "Bill of Materials" },
    { key: "stages", label: "Stages", kind: "stages" },
  ],
  customers: [
    { key: "name", label: "Name" },
    { key: "contactPerson", label: "Contact Person", required: false },
    { key: "phone", label: "Phone", required: false },
    { key: "email", label: "Email", required: false },
    { key: "billingAddress", label: "Billing Address", required: false },
    { key: "deliveryAddress", label: "Delivery Address", required: false },
    { key: "tin", label: "TIN", required: false },
  ],
  suppliers: [
    { key: "name", label: "Name" },
    { key: "materialSupplied", label: "Material Supplied" },
    { key: "phone", label: "Phone" },
  ],
  departments: [
    { key: "name", label: "Name" },
    { key: "assignedProductionManager", label: "Assigned Production Manager" },
  ],
  users: [
    { key: "name", label: "Name" },
    { key: "email", label: "Email" },
    { key: "role", label: "Role" },
    { key: "department", label: "Department" },
  ],
};

export function MastersPage() {
  const [params] = useSearchParams();
  const initialSection = params.get('section') as MasterKey;
  const [selected, setSelected] = useState<MasterKey>(['units', 'departments'].includes(initialSection) ? initialSection : 'items');
  const [items, setItems] = useSharedEntry<Item[]>('master-items', []);
  const { models } = useModels();
  const { customers, saveCustomer, customersLoading, customersError } = useCommercial();
  const [suppliers, setSuppliers] = useSharedEntry<Supplier[]>('master-suppliers', []);
  const [departments, setDepartments] = useSharedEntry<Department[]>('master-departments', []);
  const departmentAccess = useSharedEntryAccess('master-departments');

  function departmentRow(row: Department) {
    const name = row.name.trim();
    if (!name || name.length > 150) throw new Error('Enter a department name up to 150 characters.');
    if (departments.some(d => d.id !== row.id && d.name.trim().toLowerCase() === name.toLowerCase())) throw new Error('A department with this name already exists.');
    return { ...row, name };
  }

  async function deleteDepartment(row: MasterData) {
    const department = row as Department;
    const { machines } = await fetchMachines();
    if (machines.some(m => m.departmentId === row.id || (!m.departmentId && m.department?.trim().toLowerCase() === department.name.trim().toLowerCase()))) throw new Error('Reassign the machines linked to this department before deleting it.');
    setDepartments(current => current.filter(d => d.id !== row.id));
  }

  const configs: Record<MasterKey, MasterConfig> = {
    units: { label: "Units", columns: [], rows: [] },
    items: { label: "Items", columns: CONFIG_COLUMNS.items, rows: items },
    models: { label: "Models", columns: CONFIG_COLUMNS.models, rows: models },
    customers: { label: "Customers", columns: CONFIG_COLUMNS.customers, rows: customers },
    suppliers: { label: "Suppliers", columns: CONFIG_COLUMNS.suppliers, rows: suppliers },
    departments: { label: "Departments", columns: CONFIG_COLUMNS.departments, rows: departments },
    users: { label: "Users", columns: CONFIG_COLUMNS.users, rows: [] },
  };

  async function addRow(row: MasterData) {
    if (selected === "items") setItems((current) => [...current, row as Item]);

    if (selected === "customers") await saveCustomer(row as Customer);
    if (selected === "suppliers") setSuppliers((current) => [...current, row as Supplier]);
    if (selected === "departments") { const saved = departmentRow(row as Department); setDepartments((current) => [...current, saved]); }
  }

  async function editRow(row: MasterData) {
    if (selected === "items") setItems((current) => current.map((item) => item.id === row.id ? row as Item : item));

    if (selected === "customers") await saveCustomer(row as Customer);
    if (selected === "suppliers") setSuppliers((current) => current.map((item) => item.id === row.id ? row as Supplier : item));
    if (selected === "departments") { const saved = departmentRow(row as Department); setDepartments((current) => current.map((item) => item.id === row.id ? saved : item)); }
  }

  const config = configs[selected];

  return (
    <div>{selected==='customers'&&<section className="mb-4 rounded-card border p-3"><h2 className="font-semibold">Customer quotation actions</h2>{customers.map(c=><p key={c.id}>{c.name} · <GenerateQuotation customerId={c.id}/></p>)}</section>}
      <h1 className="text-2xl font-semibold text-navy">Masters</h1>
      <p className="mt-1 text-sm text-gray-500">Manage the reference data used across NavaPack operations.</p>
      {selected === 'customers' && customersLoading && <p role="status">Loading saved customers…</p>}
      {selected === 'customers' && customersError && <p role="alert" className="text-red-700">{customersError}</p>}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[190px_minmax(0,1fr)]">
        <nav aria-label="Master data types" className="space-y-1">
          {Object.entries(configs).map(([key, item]) => {
            const masterKey = key as MasterKey;
            const active = selected === masterKey;
            return <button key={masterKey} type="button" onClick={() => setSelected(masterKey)} className={`flex w-full items-center rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors ${active ? "bg-navy/10 text-navy" : "text-gray-500 hover:bg-white hover:text-navy"}`}>{item.label}</button>;
          })}
        </nav>

        {selected === "users" ? <UsersManager /> : selected === "units" ? <UnitsManager /> : selected === "models" ? <ModelManager /> : <MasterTable
          title={config.label}
          columns={config.columns}
          rows={config.rows}
          onAdd={addRow}
          onEdit={editRow}
          onDelete={selected === 'departments' && departmentAccess.writable ? deleteDepartment : undefined}
          editable={selected !== 'departments' || departmentAccess.writable}
        />}
      </div>
    </div>
  );
}
