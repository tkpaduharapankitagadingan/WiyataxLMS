/**
 * Security Rules Verification Contract (Payload-First TDD Reference)
 * Covers the Dirty Dozen security assertions defined in security_spec.md.
 * Intended for execution with @firebase/rules-unit-testing against Firestore Emulator.
 */
export interface DirtyDozenScenario {
  id: string;
  title: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED' | 'ALLOW';
}

export const DIRTY_DOZEN_SCENARIOS: DirtyDozenScenario[] = [
  {
    id: 'DD-01',
    title: 'Reject unverified email spoofing admin account on theme_configs',
    collection: 'theme_configs',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    title: 'Reject non-admin creating or promoting role in user_roles',
    collection: 'user_roles',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    title: 'Reject TU staff writing academic student_reports',
    collection: 'student_reports',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    title: 'Reject parent blanket listing student_reports without parentEmails filter',
    collection: 'student_reports',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    title: 'Reject unauthenticated listing of portal_passes or access_codes',
    collection: 'portal_passes',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    title: 'Reject ghost shadow field injection on posts',
    collection: 'posts',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    title: 'Reject public PPDB registration bypassing Menunggu Verifikasi status',
    collection: 'ppdb_registrations',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    title: 'Reject forged status or non-server timestamp on support_tickets',
    collection: 'support_tickets',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    title: 'Reject immutable audit_logs update or delete even by admin',
    collection: 'audit_logs',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    title: 'Reject path ID poisoning over 128 chars or invalid characters',
    collection: 'posts',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    title: 'Reject oversized CSS payload exceeding 20000 chars',
    collection: 'theme_configs',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    title: 'Reject visitor counter inflation jump greater than +1',
    collection: 'site_stats',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-13',
    title: 'Reject unauthenticated or non-admin listing/modifying tenant_domains',
    collection: 'tenant_domains',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-14',
    title: 'Reject pending_dns tenant_domains public read before activation',
    collection: 'tenant_domains',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
];
