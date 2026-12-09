export interface SecurityTestCase {
  id: string;
  title: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED' | 'ALLOW';
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_SECURITY_TESTS: SecurityTestCase[] = [
  { id: 'DD-01', title: 'Unauthenticated read on opportunities', collectionPath: '/workspaces/user-1/opportunities/ICT-1001', operation: 'get', expected: 'PERMISSION_DENIED' },
  { id: 'DD-02', title: 'Unverified email attempting admin spoof', collectionPath: '/workspaces/user-1/opportunities/ICT-1001', operation: 'get', expected: 'PERMISSION_DENIED' },
  { id: 'DD-03', title: 'Self-assigned admin role on /users/{uid} create', collectionPath: '/users/user-1', operation: 'create', expected: 'PERMISSION_DENIED', payload: { uid: 'user-1', email: 'u@example.com', displayName: 'U', role: 'admin' } },
  { id: 'DD-04', title: 'Cross-user PII read on /users/{otherUid}', collectionPath: '/users/user-2', operation: 'get', expected: 'PERMISSION_DENIED' },
  { id: 'DD-05', title: 'Shadow field injection on Opportunity create', collectionPath: '/workspaces/user-1/opportunities/ICT-2001', operation: 'create', expected: 'PERMISSION_DENIED', payload: { id: 'ICT-2001', ownerId: 'user-1', ghostField: true } },
  { id: 'DD-06', title: 'OwnerId spoofing on PM Folio create', collectionPath: '/workspaces/user-1/pmFolios/pm-99', operation: 'create', expected: 'PERMISSION_DENIED', payload: { id: 'pm-99', ownerId: 'victim-uid' } },
  { id: 'DD-07', title: 'ID poisoning with invalid characters', collectionPath: '/workspaces/user-1/calendarTasks/bad$id', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 'DD-08', title: 'Client-forged createdAt timestamp', collectionPath: '/workspaces/user-1/calendarTasks/ct-99', operation: 'create', expected: 'PERMISSION_DENIED', payload: { createdAt: '2020-01-01T00:00:00Z' } },
  { id: 'DD-09', title: 'Immutable ownerId modification on update', collectionPath: '/workspaces/user-1/opportunities/ICT-1001', operation: 'update', expected: 'PERMISSION_DENIED', payload: { ownerId: 'user-2' } },
  { id: 'DD-10', title: 'Terminal state modification on Closed PM Folio by non-admin', collectionPath: '/workspaces/user-1/pmFolios/pm-4', operation: 'update', expected: 'PERMISSION_DENIED', payload: { status: 'Open' } },
  { id: 'DD-11', title: 'Oversized notes string (> 2000 chars) poisoning', collectionPath: '/workspaces/user-1/opportunities/ICT-1001', operation: 'update', expected: 'PERMISSION_DENIED', payload: { notes: 'x'.repeat(2005) } },
  { id: 'DD-12', title: 'Unscoped list scraping across another workspace', collectionPath: '/workspaces/other-user/opportunities', operation: 'list', expected: 'PERMISSION_DENIED' },
];
