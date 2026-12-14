import type { Role } from '@/lib/types';
import {
  RiHome5Line as LayoutDashboard,
  RiBuilding2Line as Building2,
  RiGroupLine as Users,
  RiFileShield2Line as FileCheck2,
  RiFileList3Line as ClipboardList,
  RiIdCardLine as IdCard,
  RiSettings4Line as Settings,
  RiShieldCheckLine as ShieldCheck,
  RiArchiveLine as Archive,
  RiStackLine as Catalogs,
  RiFileAddLine as NewRequest,
  RiAlertLine as AlertTriangle,
  RiFileTextLine as FileText,
  RiHistoryLine as History,
} from '@remixicon/react';

export interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

const allGroups: Record<Role, NavGroup[]> = {
  ADMIN_GENERAL: [
    {
      label: 'General',
      items: [
        { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
      ],
    },
    {
      label: 'Administración',
      items: [
        { label: 'Empresas', href: '/companies', icon: Building2 },
        { label: 'Usuarios', href: '/users', icon: Users },
        { label: 'Firmantes autorizados', href: '/authorized-signers', icon: ShieldCheck },
        { label: 'Catálogos', href: '/catalogs', icon: Catalogs },
        { label: 'Configuración', href: '/settings', icon: Settings },
      ],
    },
    {
      label: 'Operación',
      items: [
        { label: 'Solicitudes', href: '/requests', icon: ClipboardList },
        { label: 'Bandeja de revisión', href: '/reviews', icon: FileCheck2 },
        { label: 'Emisión de carnés', href: '/issuance', icon: IdCard },
        { label: 'Custodia', href: '/custody', icon: Archive },
        { label: 'Alertas operativas', href: '/alerts', icon: AlertTriangle },
        { label: 'Reportes', href: '/reports', icon: FileText },
        { label: 'Auditoría', href: '/audit', icon: History },
      ],
    },
  ],
  ADMIN_EMPRESA: [
    {
      label: 'General',
      items: [
        { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
      ],
    },
    {
      label: 'Gestión',
      items: [
        { label: 'Usuarios', href: '/users', icon: Users },
        { label: 'Firmantes autorizados', href: '/authorized-signers', icon: ShieldCheck },
      ],
    },
    {
      label: 'Operación',
      items: [
        { label: 'Solicitudes', href: '/requests', icon: ClipboardList },
        { label: 'Nueva solicitud', href: '/requests/new', icon: NewRequest },
        { label: 'Reportes', href: '/reports', icon: FileText },
      ],
    },
  ],
  SOLICITANTE: [
    {
      label: 'General',
      items: [
        { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
      ],
    },
    {
      label: 'Operación',
      items: [
        { label: 'Mis solicitudes', href: '/requests', icon: ClipboardList },
        { label: 'Nueva solicitud', href: '/requests/new', icon: NewRequest },
      ],
    },
  ],
  REVISOR: [
    {
      label: 'General',
      items: [
        { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
      ],
    },
    {
      label: 'Operación',
      items: [
        { label: 'Bandeja de revisión', href: '/reviews', icon: FileCheck2 },
        { label: 'Solicitudes', href: '/requests', icon: ClipboardList },
      ],
    },
  ],
  JEFE_DOCUMENTOS: [
    {
      label: 'General',
      items: [
        { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
      ],
    },
    {
      label: 'Operación',
      items: [
        { label: 'Bandeja de revisión', href: '/reviews', icon: FileCheck2 },
        { label: 'Solicitudes', href: '/requests', icon: ClipboardList },
        { label: 'Emisión de carnés', href: '/issuance', icon: IdCard },
      ],
    },
  ],
  EMISOR_CARNE: [
    {
      label: 'General',
      items: [
        { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
      ],
    },
    {
      label: 'Operación',
      items: [
        { label: 'Emisión de carnés', href: '/issuance', icon: IdCard },
        { label: 'Custodia', href: '/custody', icon: Archive },
        { label: 'Solicitudes', href: '/requests', icon: ClipboardList },
      ],
    },
  ],
};

export function getNavGroups(role: Role): NavGroup[] {
  return allGroups[role] ?? allGroups.ADMIN_GENERAL;
}
