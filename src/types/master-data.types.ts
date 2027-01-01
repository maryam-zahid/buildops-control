/* Module 4 master data returned by the services (LIVE). */

export type MaterialItem = {
  id: string;
  code: string;
  name: string;
  unit: string;
  category: string;
  isActive: boolean;
  createdAt: string;
};

export type SupplierItem = {
  id: string;
  code: string;
  name: string;
  category: string;
  city: string;
  contactName: string | null;
  phone: string;
  isActive: boolean;
  materials: { id: string; code: string; name: string; unit: string }[];
};

export type MaterialOption = { id: string; code: string; name: string; unit: string };
