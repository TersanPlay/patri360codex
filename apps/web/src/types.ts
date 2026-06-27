export type Role = "ADMIN" | "GESTOR" | "USUARIO";

export type PageMeta = {
  page: number;
  pageSize: number;
  total: number;
  pageCount: number;
};

export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
  position?: string | null;
  phone?: string | null;
  active?: boolean;
  mfaEnabled?: boolean;
};

export type PermissionGroup = {
  role: Role;
  permissions: string[];
};

export type Department = {
  id: string;
  name: string;
  code: string;
  type: string;
  manager?: string | null;
  location?: string | null;
  description?: string | null;
  active: boolean;
  _count?: { assets: number };
  stats?: {
    total: number;
    active: number;
    maintenance: number;
    retired: number;
    totalValue: number;
  };
};

export type AssetFile = {
  id: string;
  kind: string;
  category?: string | null;
  filename: string;
  url: string;
  mimeType: string;
  size: number;
  isPrimary?: boolean;
  createdAt: string;
};

export type AssetCategory = {
  id: string;
  tenantId?: string;
  name: string;
  code: string;
  description?: string | null;
  active: boolean;
  assetsCount?: number;
  nextCode?: string | null;
  nextSequence?: number | null;
  _count?: { assets: number };
  createdAt?: string;
  updatedAt?: string;
};

export type Movement = {
  id: string;
  type: string;
  reason: string;
  notes?: string | null;
  createdAt: string;
  fromDepartment?: Department | null;
  toDepartment?: Department | null;
  user?: { name: string; email?: string };
  asset?: Asset;
};

export type TransferRequest = {
  id: string;
  assetId: string;
  requestedById: string;
  reviewedById?: string | null;
  fromDepartmentId?: string | null;
  toDepartmentId: string;
  reason: string;
  notes?: string | null;
  status: "PENDENTE" | "APROVADA" | "REJEITADA" | "CANCELADA";
  reviewedAt?: string | null;
  reviewNotes?: string | null;
  createdAt: string;
  updatedAt: string;
  asset: Asset;
  requestedBy: Pick<User, "id" | "name" | "email">;
  reviewedBy?: Pick<User, "id" | "name" | "email"> | null;
  fromDepartment?: Department | null;
  toDepartment: Department;
};

export type MaintenanceFile = {
  id: string;
  filename: string;
  url: string;
  mimeType: string;
  size: number;
  createdAt: string;
};

export type Maintenance = {
  id: string;
  assetId: string;
  type: string;
  urgency: string;
  status: string;
  cost: number;
  dueDate?: string | null;
  technician?: string | null;
  description: string;
  resolution?: string | null;
  completedAt?: string | null;
  completedById?: string | null;
  createdAt?: string;
  updatedAt?: string;
  asset?: Asset;
  files?: MaintenanceFile[];
};

export type Asset = {
  id: string;
  code: string;
  name: string;
  categoryId?: string | null;
  category: string;
  categoryRef?: AssetCategory | null;
  description?: string | null;
  status: string;
  conservation: string;
  value: number;
  acquisitionDate?: string | null;
  serialNumber?: string | null;
  supplier?: string | null;
  brand?: string | null;
  model?: string | null;
  responsible?: string | null;
  location?: string | null;
  notes?: string | null;
  departmentId: string;
  department: Department;
  files?: AssetFile[];
  movements?: Movement[];
  maintenances?: Maintenance[];
};

export type InventoryItem = {
  id: string;
  situation: string;
  comment?: string | null;
  operationalConditions: string[];
  physicalConditions: string[];
  administrativeConditions: string[];
  technicalComplements: string[];
  checkedAt?: string | null;
  asset: Asset;
};

export type Inventory = {
  id: string;
  name: string;
  departmentId?: string | null;
  activeDepartmentKey?: string | null;
  department?: Pick<Department, "id" | "name"> | null;
  sequence?: number | null;
  status: string;
  startDate?: string;
  endDate?: string | null;
  notes?: string | null;
  responsible?: Pick<User, "id" | "name" | "email">;
  progress: { total: number; checked: number; percent: number };
  items: InventoryItem[];
};

export type GeneratedReport = {
  id: string;
  type: string;
  format: string;
  filename: string;
  filters?: string | null;
  createdAt: string;
  user?: { name: string };
};

export type ReportColumn = {
  key: string;
  label: string;
  width?: number;
  align?: "left" | "right" | "center";
};

export type ReportSummaryItem = {
  label: string;
  value: string | number | boolean | null;
};

export type ReportCategoryOption = Pick<AssetCategory, "id" | "name" | "code" | "active">;

export type GeneratedReportResponse = {
  title: string;
  report: GeneratedReport;
  columns: ReportColumn[];
  rows: Record<string, string | number | boolean | null>[];
  summary: ReportSummaryItem[];
  appliedFilters: { label: string; value: string }[];
};

export type ReportOptions = {
  departments: Pick<Department, "id" | "name">[];
  categories: string[];
  assetCategories?: ReportCategoryOption[];
  legacyCategories?: string[];
  auditActions: string[];
  auditEntities: string[];
};

export type Setting = {
  id: string;
  section: string;
  key: string;
  value: string;
};

export type BackupRecord = {
  id: string;
  filename: string;
  type: "MANUAL" | "AUTOMATICO" | "PRE_RESTORE" | string;
  status: "PROCESSANDO" | "SUCESSO" | "ERRO" | string;
  size: number;
  notes?: string | null;
  createdAt: string;
  completedAt?: string | null;
  user?: Pick<User, "name" | "email"> | null;
};

export type BackupSummary = {
  lastBackup?: BackupRecord | null;
  totalBackups: number;
  totalSize: number;
  totalSizeLabel: string;
  settings: {
    backupAutomatico?: string;
    backupHorario?: string;
    backupRetencao?: string;
  };
};

export type AuditLog = {
  id: string;
  action: string;
  entity: string;
  entityId?: string | null;
  metadata?: string | null;
  createdAt: string;
  sensitive?: boolean;
  user?: Pick<User, "id" | "name" | "email"> | null;
};

export type AuditFacets = {
  actions: string[];
  entities: string[];
  users: Pick<User, "id" | "name" | "email">[];
};

export type AuditResponse = {
  data: AuditLog[];
  meta: PageMeta;
  facets: AuditFacets;
};

export type SearchResult = {
  type: "asset" | "department" | "maintenance" | "transfer";
  id: string;
  title: string;
  subtitle: string;
  href: string;
};
