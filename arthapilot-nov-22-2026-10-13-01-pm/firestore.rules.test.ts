/**
 * Security Rules Specification & Adversarial Test Matrix for ArthaPilot
 * Covers the Dirty Dozen payloads defined in security_spec.md against firestore.rules.
 */

export interface SecurityTestCase {
  id: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  actor: 'anonymous' | 'unverified' | 'owner' | 'other_user';
  expected: 'ALLOW' | 'DENY';
  payloadSummary: string;
}

export const DIRTY_DOZEN_SECURITY_CASES: SecurityTestCase[] = [
  {
    id: 'DD-01',
    collection: '/users/{uid}',
    operation: 'get',
    actor: 'anonymous',
    expected: 'DENY',
    payloadSummary: 'Unauthenticated read of business profile and bank details',
  },
  {
    id: 'DD-02',
    collection: '/users/{uid}/transactions/{txId}',
    operation: 'create',
    actor: 'unverified',
    expected: 'DENY',
    payloadSummary: 'Authenticated user with email_verified == false attempting write',
  },
  {
    id: 'DD-03',
    collection: '/users/{victimUid}/transactions/{txId}',
    operation: 'get',
    actor: 'other_user',
    expected: 'DENY',
    payloadSummary: 'Cross-tenant read attempt on another business owner ledger',
  },
  {
    id: 'DD-04',
    collection: '/users/{uid}',
    operation: 'list',
    actor: 'owner',
    expected: 'DENY',
    payloadSummary: 'Root users collection listing blocked to prevent enumeration',
  },
  {
    id: 'DD-05',
    collection: '/users/{uid}/transactions/{txId}',
    operation: 'create',
    actor: 'owner',
    expected: 'DENY',
    payloadSummary: 'Shadow field injection (e.g. role: "admin" or extra unexpected key)',
  },
  {
    id: 'DD-06',
    collection: '/users/{uid}/transactions/{txId}',
    operation: 'create',
    actor: 'owner',
    expected: 'DENY',
    payloadSummary: 'Negative or zero transaction amount (amount: -5000)',
  },
  {
    id: 'DD-07',
    collection: '/users/{uid}/transactions/{txId}',
    operation: 'create',
    actor: 'owner',
    expected: 'DENY',
    payloadSummary: 'Oversized description string (> 240 chars) or non-ISO date string',
  },
  {
    id: 'DD-08',
    collection: '/users/{uid}/transactions/{txId}',
    operation: 'create',
    actor: 'owner',
    expected: 'DENY',
    payloadSummary: 'Client-forged timestamp (createdAt != request.time)',
  },
  {
    id: 'DD-09',
    collection: '/users/{uid}/transactions/{txId}',
    operation: 'update',
    actor: 'owner',
    expected: 'DENY',
    payloadSummary: 'Attempt to mutate immutable ownerId or createdAt field',
  },
  {
    id: 'DD-10',
    collection: '/users/{uid}/invoices/{invId}',
    operation: 'update',
    actor: 'owner',
    expected: 'DENY',
    payloadSummary: 'Attempt to edit an invoice already locked in terminal Paid status',
  },
  {
    id: 'DD-11',
    collection: '/users/{uid}/invoices/{invId}',
    operation: 'update',
    actor: 'owner',
    expected: 'DENY',
    payloadSummary: 'Attempt to mark Paid while simultaneously altering line items',
  },
  {
    id: 'DD-12',
    collection: '/users/{uid}/transactions/bad..id/path',
    operation: 'create',
    actor: 'owner',
    expected: 'DENY',
    payloadSummary: 'Malformed document ID violating ^[a-zA-Z0-9_\\-]+$ or missing parent workspace',
  },
];
