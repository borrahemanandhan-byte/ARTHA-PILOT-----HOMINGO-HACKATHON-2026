import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  AppState,
  BusinessProfile,
  Customer,
  DateFilterKey,
  Invoice,
  LoanObligation,
  PageKey,
  ProductItem,
  RecurringItem,
  SavedLoanScenario,
  ToastMessage,
  Transaction,
} from '../types/finance';
import { createInitialDemoState } from '../data/demoData';
import { computeInvoiceTotals } from '../utils/financeEngine';
import {
  auth,
  buildCustomerPayload,
  buildInvoicePayload,
  buildLoanPayload,
  buildProductPayload,
  buildRecurringPayload,
  buildScenarioPayload,
  buildTransactionPayload,
  buildWorkspacePayload,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';

const STORAGE_KEY = 'arthapilot_state_v1';

export type CloudSyncStatus = 'local' | 'syncing' | 'synced' | 'needs_setup';

interface FinanceContextValue {
  state: AppState;
  activePage: PageKey;
  setActivePage: (page: PageKey) => void;
  dateFilter: DateFilterKey;
  setDateFilter: (filter: DateFilterKey) => void;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  toasts: ToastMessage[];
  addToast: (title: string, variant?: ToastMessage['variant'], description?: string) => void;
  dismissToast: (id: string) => void;
  tourActive: boolean;
  tourStep: number;
  startTour: () => void;
  stopTour: () => void;
  setTourStep: (step: number) => void;
  // Firebase Auth & Cloud Sync
  user: User | null;
  authReady: boolean;
  cloudSyncStatus: CloudSyncStatus;
  cloudBusy: boolean;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  initializeCloudWorkspace: (mode: 'fresh' | 'copy_demo') => Promise<void>;
  // CRUD mutations
  updateProfile: (patch: Partial<BusinessProfile>) => void;
  completeOnboarding: (profile: BusinessProfile, loadDemoTransactions: boolean) => void;
  enterDemoMode: () => void;
  resetDemoData: () => void;
  addTransaction: (tx: Omit<Transaction, 'id'>) => void;
  addTransactionsBulk: (txs: Omit<Transaction, 'id'>[]) => number;
  updateTransaction: (tx: Transaction) => void;
  deleteTransaction: (id: string) => void;
  addInvoice: (inv: Omit<Invoice, 'id'>) => Invoice;
  updateInvoice: (inv: Invoice) => void;
  deleteInvoice: (id: string) => void;
  markInvoicePaid: (id: string, recordIncomeTx: boolean) => void;
  addCustomer: (c: Omit<Customer, 'id'>) => Customer;
  deleteCustomer: (id: string) => void;
  addProduct: (p: Omit<ProductItem, 'id'>) => ProductItem;
  deleteProduct: (id: string) => void;
  addRecurringItem: (item: Omit<RecurringItem, 'id'>) => void;
  updateRecurringItem: (item: RecurringItem) => void;
  deleteRecurringItem: (id: string) => void;
  addLoanObligation: (loan: Omit<LoanObligation, 'id'>) => void;
  deleteLoanObligation: (id: string) => void;
  saveLoanScenario: (s: Omit<SavedLoanScenario, 'id'>) => void;
  deleteLoanScenario: (id: string) => void;
  getNextInvoiceNumber: () => string;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

function loadPersistedState(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed && parsed.profile && Array.isArray(parsed.transactions) && Array.isArray(parsed.invoices)) {
        return parsed;
      }
    }
  } catch {
    // Fallback cleanly to demo dataset
  }
  return createInitialDemoState();
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function clearUserSubcollections(uid: string): Promise<void> {
  const subcols = [
    'transactions',
    'invoices',
    'customers',
    'products',
    'recurringItems',
    'loans',
    'loanScenarios',
  ];
  for (const sub of subcols) {
    const q = query(collection(db, 'users', uid, sub), where('ownerId', '==', uid));
    const snap = await getDocs(q);
    const docs = snap.docs;
    for (let i = 0; i < docs.length; i += 400) {
      const batch = writeBatch(db);
      docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  }
}

async function seedCloudSubcollections(uid: string, source: AppState): Promise<void> {
  const ops: { path: string; data: Record<string, unknown> }[] = [];

  for (const tx of source.transactions) {
    const { id, ...rest } = tx;
    ops.push({ path: `users/${uid}/transactions/${id}`, data: buildTransactionPayload(uid, rest) });
  }
  for (const inv of source.invoices) {
    const { id, ...rest } = inv;
    ops.push({ path: `users/${uid}/invoices/${id}`, data: buildInvoicePayload(uid, rest) });
  }
  for (const c of source.customers) {
    const { id, ...rest } = c;
    ops.push({ path: `users/${uid}/customers/${id}`, data: buildCustomerPayload(uid, rest) });
  }
  for (const p of source.products) {
    const { id, ...rest } = p;
    ops.push({ path: `users/${uid}/products/${id}`, data: buildProductPayload(uid, rest) });
  }
  for (const r of source.recurringItems) {
    const { id, ...rest } = r;
    ops.push({ path: `users/${uid}/recurringItems/${id}`, data: buildRecurringPayload(uid, rest) });
  }
  for (const l of source.loans) {
    const { id, ...rest } = l;
    ops.push({ path: `users/${uid}/loans/${id}`, data: buildLoanPayload(uid, rest) });
  }
  for (const s of source.savedLoanScenarios) {
    const { id, ...rest } = s;
    ops.push({ path: `users/${uid}/loanScenarios/${id}`, data: buildScenarioPayload(uid, rest) });
  }

  for (let i = 0; i < ops.length; i += 400) {
    const batch = writeBatch(db);
    for (const op of ops.slice(i, i + 400)) {
      batch.set(doc(db, op.path), op.data);
    }
    await batch.commit();
  }
}

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>(() => loadPersistedState());
  const [activePage, setActivePage] = useState<PageKey>('dashboard');
  const [dateFilter, setDateFilter] = useState<DateFilterKey>('half_year');
  const [globalSearch, setGlobalSearch] = useState('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [tourActive, setTourActive] = useState(false);
  const [tourStep, setTourStep] = useState(0);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>('local');
  const [cloudBusy, setCloudBusy] = useState(false);
  const workspaceExistsRef = useRef(false);
  const stateRef = useRef<AppState>(state);
  stateRef.current = state;

  const isCloudActive = Boolean(user && user.emailVerified && cloudSyncStatus === 'synced');

  // Persist locally only when running in local/demo mode (cloud is authoritative when signed in)
  useEffect(() => {
    if (user) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors in restricted sandboxes
    }
  }, [state, user]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (title: string, variant: ToastMessage['variant'] = 'success', description?: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, variant }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  // Firebase Auth Listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        workspaceExistsRef.current = false;
        setCloudSyncStatus('local');
        setState(loadPersistedState());
      } else if (!firebaseUser.emailVerified) {
        workspaceExistsRef.current = false;
        setCloudSyncStatus('local');
        addToast(
          'Email verification required',
          'warning',
          'Please sign in with a verified Google account to sync cloud data.'
        );
      } else {
        setCloudSyncStatus('syncing');
      }
    });
    return () => unsub();
  }, [addToast]);

  // Firestore Real-Time Workspace & Subcollection Subscriptions
  useEffect(() => {
    if (!user || !user.emailVerified) return;

    const uid = user.uid;
    let subUnsubs: Unsubscribe[] = [];
    let active = true;

    const detachSubs = () => {
      subUnsubs.forEach((fn) => fn());
      subUnsubs = [];
    };

    const attachSubcollections = () => {
      if (subUnsubs.length > 0) return;

      const subscribeSub = <T,>(
        subName: string,
        mapper: (id: string, data: Record<string, unknown>) => T,
        apply: (items: T[]) => void
      ) => {
        const path = `users/${uid}/${subName}`;
        const q = query(collection(db, 'users', uid, subName), where('ownerId', '==', uid));
        const u = onSnapshot(
          q,
          (snap) => {
            if (!active) return;
            const list = snap.docs.map((d) => mapper(d.id, d.data() as Record<string, unknown>));
            apply(list);
          },
          (error) => {
            handleFirestoreError(error, OperationType.LIST, path);
          }
        );
        subUnsubs.push(u);
      };

      subscribeSub<Transaction>(
        'transactions',
        (id, d) => ({
          id,
          date: String(d.date || ''),
          description: String(d.description || ''),
          amount: Number(d.amount || 0),
          type: d.type === 'income' ? 'income' : 'expense',
          category: (d.category as Transaction['category']) || 'Other',
          paymentMethod: (d.paymentMethod as Transaction['paymentMethod']) || 'Bank Transfer',
          notes: typeof d.notes === 'string' ? d.notes : undefined,
          isRecurring: Boolean(d.isRecurring),
          invoiceId: typeof d.invoiceId === 'string' ? d.invoiceId : undefined,
        }),
        (items) => {
          items.sort((a, b) => b.date.localeCompare(a.date));
          setState((prev) => ({ ...prev, transactions: items }));
        }
      );

      subscribeSub<Invoice>(
        'invoices',
        (id, d) => ({
          id,
          invoiceNumber: String(d.invoiceNumber || ''),
          customerId: String(d.customerId || ''),
          customerName: String(d.customerName || ''),
          customerAddress: String(d.customerAddress || ''),
          customerGstin: typeof d.customerGstin === 'string' ? d.customerGstin : undefined,
          customerState: String(d.customerState || 'Maharashtra'),
          issueDate: String(d.issueDate || ''),
          dueDate: String(d.dueDate || ''),
          status: (d.status as Invoice['status']) || 'Pending',
          items: Array.isArray(d.items) ? (d.items as Invoice['items']) : [],
          notes: typeof d.notes === 'string' ? d.notes : undefined,
          paymentTerms: typeof d.paymentTerms === 'string' ? d.paymentTerms : undefined,
          paidDate: typeof d.paidDate === 'string' ? d.paidDate : undefined,
        }),
        (items) => {
          items.sort((a, b) => b.issueDate.localeCompare(a.issueDate));
          setState((prev) => ({ ...prev, invoices: items }));
        }
      );

      subscribeSub<Customer>(
        'customers',
        (id, d) => ({
          id,
          name: String(d.name || ''),
          contactPerson: String(d.contactPerson || ''),
          phone: String(d.phone || ''),
          email: String(d.email || ''),
          address: String(d.address || ''),
          state: String(d.state || 'Maharashtra'),
          stateCode: String(d.stateCode || '27'),
          gstin: typeof d.gstin === 'string' ? d.gstin : undefined,
        }),
        (items) => setState((prev) => ({ ...prev, customers: items }))
      );

      subscribeSub<ProductItem>(
        'products',
        (id, d) => ({
          id,
          name: String(d.name || ''),
          hsnCode: String(d.hsnCode || ''),
          unit: String(d.unit || 'Unit'),
          unitPrice: Number(d.unitPrice || 0),
          gstRate: Number(d.gstRate || 0),
          description: typeof d.description === 'string' ? d.description : undefined,
        }),
        (items) => setState((prev) => ({ ...prev, products: items }))
      );

      subscribeSub<RecurringItem>(
        'recurringItems',
        (id, d) => ({
          id,
          title: String(d.title || ''),
          type: d.type === 'income' ? 'income' : 'expense',
          category: (d.category as RecurringItem['category']) || 'Other',
          amount: Number(d.amount || 0),
          dayOfMonth: Number(d.dayOfMonth || 1),
          active: Boolean(d.active),
        }),
        (items) => {
          items.sort((a, b) => a.dayOfMonth - b.dayOfMonth);
          setState((prev) => ({ ...prev, recurringItems: items }));
        }
      );

      subscribeSub<LoanObligation>(
        'loans',
        (id, d) => ({
          id,
          lender: String(d.lender || ''),
          loanType: String(d.loanType || ''),
          principal: Number(d.principal || 0),
          annualRate: Number(d.annualRate || 0),
          tenureMonths: Number(d.tenureMonths || 12),
          monthlyEmi: Number(d.monthlyEmi || 0),
          remainingMonths: Number(d.remainingMonths || 0),
          nextDueDate: String(d.nextDueDate || ''),
        }),
        (items) => setState((prev) => ({ ...prev, loans: items }))
      );

      subscribeSub<SavedLoanScenario>(
        'loanScenarios',
        (id, d) => ({
          id,
          name: String(d.name || ''),
          loanType: String(d.loanType || ''),
          amount: Number(d.amount || 0),
          annualRate: Number(d.annualRate || 0),
          tenureMonths: Number(d.tenureMonths || 12),
          frequency: d.frequency === 'quarterly' ? 'quarterly' : 'monthly',
          prepaymentAmount: Number(d.prepaymentAmount || 0),
          monthlyEmi: Number(d.monthlyEmi || 0),
          totalInterest: Number(d.totalInterest || 0),
          totalRepayment: Number(d.totalRepayment || 0),
        }),
        (items) => setState((prev) => ({ ...prev, savedLoanScenarios: items }))
      );
    };

    const userPath = `users/${uid}`;
    const unsubUser = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (!active) return;
        if (!snap.exists()) {
          workspaceExistsRef.current = false;
          detachSubs();
          setCloudSyncStatus('needs_setup');
          return;
        }
        const d = snap.data() as Record<string, unknown>;
        workspaceExistsRef.current = true;
        setState((prev) => ({
          ...prev,
          profile: {
            businessName: String(d.businessName || ''),
            ownerName: String(d.ownerName || ''),
            category: String(d.category || ''),
            businessType: String(d.businessType || 'Proprietorship'),
            gstRegistered: Boolean(d.gstRegistered),
            gstin: String(d.gstin || ''),
            address: String(d.address || ''),
            city: String(d.city || ''),
            state: String(d.state || 'Maharashtra'),
            stateCode: String(d.stateCode || '27'),
            phone: String(d.phone || ''),
            email: String(d.email || ''),
            monthlyRevenueRange: String(d.monthlyRevenueRange || ''),
            monthlyExpenseEstimate: Number(d.monthlyExpenseEstimate || 0),
            financialGoals: Array.isArray(d.financialGoals)
              ? d.financialGoals.map((g) => String(g))
              : [],
            bankName: String(d.bankName || ''),
            accountNumber: String(d.accountNumber || ''),
            ifscCode: String(d.ifscCode || ''),
            upiId: String(d.upiId || ''),
            openingCashBalance: Number(d.openingCashBalance || 0),
            isDemo: Boolean(d.isDemo),
          },
          onboarded: Boolean(d.onboarded),
        }));
        setCloudSyncStatus('synced');
        attachSubcollections();
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, userPath);
      }
    );

    return () => {
      active = false;
      unsubUser();
      detachSubs();
    };
  }, [user]);

  const signInWithGoogle = useCallback(async () => {
    setCloudBusy(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user) {
        addToast(
          `Signed in as ${result.user.displayName || result.user.email}`,
          'success',
          'Connecting to your encrypted ArthaPilot cloud workspace.'
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.includes('popup-closed-by-user') && !msg.includes('cancelled-popup-request')) {
        addToast('Google Sign-In failed', 'error', msg);
      }
    } finally {
      setCloudBusy(false);
    }
  }, [addToast]);

  const signOutUser = useCallback(async () => {
    setCloudBusy(true);
    try {
      await signOut(auth);
      addToast('Signed out', 'info', 'Switched back to local browser workspace.');
    } catch (err) {
      addToast('Sign-out failed', 'error', err instanceof Error ? err.message : String(err));
    } finally {
      setCloudBusy(false);
    }
  }, [addToast]);

  const initializeCloudWorkspace = useCallback(
    async (mode: 'fresh' | 'copy_demo') => {
      if (!user || !user.emailVerified) return;
      if (mode === 'fresh') {
        setActivePage('onboarding');
        return;
      }
      setCloudBusy(true);
      const uid = user.uid;
      try {
        const demo = createInitialDemoState();
        const seededProfile: BusinessProfile = {
          ...demo.profile,
          ownerName: user.displayName || demo.profile.ownerName,
          email: user.email || demo.profile.email,
          isDemo: true,
        };
        // Step 1: Parent workspace document MUST be created first (Master Gate)
        await setDoc(doc(db, 'users', uid), buildWorkspacePayload(uid, seededProfile, true));
        // Step 2: Seed subcollections
        await seedCloudSubcollections(uid, demo);
        setDateFilter('half_year');
        setActivePage('dashboard');
        addToast(
          'Demo Business Synced to Cloud',
          'success',
          'Shree Lakshmi Traders is now saved in your private cloud account.'
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
      } finally {
        setCloudBusy(false);
      }
    },
    [user, addToast]
  );

  const updateProfile = useCallback(
    (patch: Partial<BusinessProfile>) => {
      const nextProfile: BusinessProfile = { ...stateRef.current.profile, ...patch };
      setState((prev) => ({
        ...prev,
        profile: { ...prev.profile, ...patch },
      }));

      if (user && user.emailVerified && workspaceExistsRef.current) {
        const uid = user.uid;
        const path = `users/${uid}`;
        const full = buildWorkspacePayload(uid, nextProfile, stateRef.current.onboarded);
        delete full.ownerId;
        delete full.createdAt;
        void updateDoc(doc(db, 'users', uid), full).catch((err) => {
          handleFirestoreError(err, OperationType.UPDATE, path);
        });
      }
      addToast('Business profile updated', 'success');
    },
    [user, addToast]
  );

  const completeOnboarding = useCallback(
    (profile: BusinessProfile, loadDemoTransactions: boolean) => {
      const finalProfile: BusinessProfile = { ...profile, isDemo: false };

      if (user && user.emailVerified) {
        const uid = user.uid;
        setCloudBusy(true);
        void (async () => {
          try {
            if (workspaceExistsRef.current) {
              await clearUserSubcollections(uid);
              const updateData = buildWorkspacePayload(uid, finalProfile, true);
              delete updateData.ownerId;
              delete updateData.createdAt;
              await updateDoc(doc(db, 'users', uid), updateData);
            } else {
              await setDoc(doc(db, 'users', uid), buildWorkspacePayload(uid, finalProfile, true));
              workspaceExistsRef.current = true;
            }

            if (loadDemoTransactions) {
              const base = createInitialDemoState();
              await seedCloudSubcollections(uid, base);
            }
            setActivePage('dashboard');
            addToast(
              `Cloud workspace ready: ${profile.businessName}`,
              'success',
              loadDemoTransactions
                ? 'Sample Indian SME ledger loaded to your cloud database.'
                : 'Clean ledger ready — import Tally/Bank CSV or add entries.'
            );
          } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
          } finally {
            setCloudBusy(false);
          }
        })();
        return;
      }

      if (loadDemoTransactions) {
        const base = createInitialDemoState();
        setState({
          ...base,
          profile: finalProfile,
          onboarded: true,
        });
      } else {
        setState({
          profile: finalProfile,
          transactions: [],
          customers: [],
          products: [],
          invoices: [],
          recurringItems: [],
          loans: [],
          savedLoanScenarios: [],
          onboarded: true,
        });
      }
      setActivePage('dashboard');
      addToast(`Welcome to ArthaPilot, ${profile.businessName}`, 'success', 'Your financial workspace is ready.');
    },
    [user, addToast]
  );

  const enterDemoMode = useCallback(() => {
    if (user && user.emailVerified) {
      void initializeCloudWorkspace('copy_demo');
      return;
    }
    const demo = createInitialDemoState();
    setState(demo);
    setDateFilter('half_year');
    setActivePage('dashboard');
    addToast(
      'Demo Business Loaded: Shree Lakshmi Traders',
      'info',
      '6 months of mathematically consistent INR data active.'
    );
  }, [user, initializeCloudWorkspace, addToast]);

  const resetDemoData = useCallback(() => {
    if (user && user.emailVerified) {
      const uid = user.uid;
      setCloudBusy(true);
      void (async () => {
        try {
          const demo = createInitialDemoState();
          const seededProfile: BusinessProfile = {
            ...demo.profile,
            ownerName: user.displayName || demo.profile.ownerName,
            email: user.email || demo.profile.email,
            isDemo: true,
          };
          if (workspaceExistsRef.current) {
            await clearUserSubcollections(uid);
            const patch = buildWorkspacePayload(uid, seededProfile, true);
            delete patch.ownerId;
            delete patch.createdAt;
            await updateDoc(doc(db, 'users', uid), patch);
          } else {
            await setDoc(doc(db, 'users', uid), buildWorkspacePayload(uid, seededProfile, true));
            workspaceExistsRef.current = true;
          }
          await seedCloudSubcollections(uid, demo);
          setDateFilter('half_year');
          addToast('Cloud demo data restored', 'success', 'Shree Lakshmi Traders dataset reset in Firestore.');
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
        } finally {
          setCloudBusy(false);
        }
      })();
      return;
    }

    const demo = createInitialDemoState();
    setState(demo);
    setDateFilter('half_year');
    addToast('Demo data restored', 'success', 'Shree Lakshmi Traders dataset reset to initial state.');
  }, [user, addToast]);

  const addTransaction = useCallback(
    (tx: Omit<Transaction, 'id'>) => {
      const id = `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const newTx: Transaction = { ...tx, id };

      if (isCloudActive && user) {
        const path = `users/${user.uid}/transactions/${id}`;
        void setDoc(doc(db, path), buildTransactionPayload(user.uid, tx)).catch((err) => {
          handleFirestoreError(err, OperationType.CREATE, path);
        });
      } else {
        setState((prev) => ({
          ...prev,
          transactions: [newTx, ...prev.transactions].sort((a, b) => b.date.localeCompare(a.date)),
        }));
      }
      addToast(`${tx.type === 'income' ? 'Income' : 'Expense'} recorded`, 'success', tx.description);
    },
    [isCloudActive, user, addToast]
  );

  const addTransactionsBulk = useCallback(
    (txs: Omit<Transaction, 'id'>[]) => {
      const existingKeys = new Set(
        stateRef.current.transactions.map((t) => `${t.date}|${t.amount}|${t.description.toLowerCase().trim()}`)
      );
      const fresh: Transaction[] = [];
      let seq = 0;
      for (const tx of txs) {
        const key = `${tx.date}|${tx.amount}|${tx.description.toLowerCase().trim()}`;
        if (!existingKeys.has(key)) {
          existingKeys.add(key);
          seq += 1;
          fresh.push({
            ...tx,
            id: `tx-csv-${Date.now()}-${seq}-${Math.random().toString(36).slice(2, 6)}`,
          });
        }
      }

      if (fresh.length === 0) return 0;

      if (isCloudActive && user) {
        const uid = user.uid;
        void (async () => {
          try {
            for (let i = 0; i < fresh.length; i += 400) {
              const batch = writeBatch(db);
              for (const item of fresh.slice(i, i + 400)) {
                const { id, ...rest } = item;
                batch.set(
                  doc(db, 'users', uid, 'transactions', id),
                  buildTransactionPayload(uid, rest)
                );
              }
              await batch.commit();
            }
          } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, `users/${uid}/transactions`);
          }
        })();
      } else {
        setState((prev) => ({
          ...prev,
          transactions: [...fresh, ...prev.transactions].sort((a, b) => b.date.localeCompare(a.date)),
        }));
      }
      return fresh.length;
    },
    [isCloudActive, user]
  );

  const updateTransaction = useCallback(
    (tx: Transaction) => {
      if (isCloudActive && user) {
        const path = `users/${user.uid}/transactions/${tx.id}`;
        const { id: _id, ...rest } = tx;
        const payload = buildTransactionPayload(user.uid, rest);
        delete payload.ownerId;
        delete payload.createdAt;
        if (!rest.notes || !rest.notes.trim()) payload.notes = deleteField();
        if (!rest.invoiceId || !rest.invoiceId.trim()) payload.invoiceId = deleteField();
        void updateDoc(doc(db, path), payload).catch((err) => {
          handleFirestoreError(err, OperationType.UPDATE, path);
        });
      } else {
        setState((prev) => ({
          ...prev,
          transactions: prev.transactions
            .map((item) => (item.id === tx.id ? tx : item))
            .sort((a, b) => b.date.localeCompare(a.date)),
        }));
      }
      addToast('Transaction updated', 'success');
    },
    [isCloudActive, user, addToast]
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      if (isCloudActive && user) {
        const path = `users/${user.uid}/transactions/${id}`;
        void deleteDoc(doc(db, path)).catch((err) => {
          handleFirestoreError(err, OperationType.DELETE, path);
        });
      } else {
        setState((prev) => ({
          ...prev,
          transactions: prev.transactions.filter((item) => item.id !== id),
        }));
      }
      addToast('Transaction deleted', 'info');
    },
    [isCloudActive, user, addToast]
  );

  const getNextInvoiceNumber = useCallback(() => {
    const prefix =
      state.profile.businessName
        .split(' ')
        .map((w) => w[0] || '')
        .join('')
        .toUpperCase()
        .slice(0, 3) || 'INV';
    const maxNum = state.invoices.reduce((max, inv) => {
      const m = inv.invoiceNumber.match(/(\d+)$/);
      return m ? Math.max(max, Number(m[1])) : max;
    }, 0);
    return `${prefix}/2026-27/${String(maxNum + 1).padStart(3, '0')}`;
  }, [state.invoices, state.profile.businessName]);

  const addInvoice = useCallback(
    (inv: Omit<Invoice, 'id'>) => {
      const id = `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const created: Invoice = { ...inv, id };
      if (isCloudActive && user) {
        const path = `users/${user.uid}/invoices/${id}`;
        void setDoc(doc(db, path), buildInvoicePayload(user.uid, inv)).catch((err) => {
          handleFirestoreError(err, OperationType.CREATE, path);
        });
      } else {
        setState((prev) => ({
          ...prev,
          invoices: [created, ...prev.invoices],
        }));
      }
      addToast(`GST Invoice ${created.invoiceNumber} created`, 'success');
      return created;
    },
    [isCloudActive, user, addToast]
  );

  const updateInvoice = useCallback(
    (inv: Invoice) => {
      const existing = stateRef.current.invoices.find((i) => i.id === inv.id);
      if (existing?.status === 'Paid') {
        addToast('Paid invoices are locked', 'warning', 'Paid GST invoices cannot be altered for audit safety.');
        return;
      }

      if (isCloudActive && user) {
        const path = `users/${user.uid}/invoices/${inv.id}`;
        const { id: _id, ...rest } = inv;
        const payload = buildInvoicePayload(user.uid, rest);
        delete payload.ownerId;
        delete payload.createdAt;
        if (!rest.customerGstin || !rest.customerGstin.trim()) payload.customerGstin = deleteField();
        if (!rest.notes || !rest.notes.trim()) payload.notes = deleteField();
        if (!rest.paymentTerms || !rest.paymentTerms.trim()) payload.paymentTerms = deleteField();
        delete payload.paidDate;
        void updateDoc(doc(db, path), payload).catch((err) => {
          handleFirestoreError(err, OperationType.UPDATE, path);
        });
      } else {
        setState((prev) => ({
          ...prev,
          invoices: prev.invoices.map((item) => (item.id === inv.id ? inv : item)),
        }));
      }
      addToast(`Invoice ${inv.invoiceNumber} updated`, 'success');
    },
    [isCloudActive, user, addToast]
  );

  const deleteInvoice = useCallback(
    (id: string) => {
      if (isCloudActive && user) {
        const path = `users/${user.uid}/invoices/${id}`;
        void deleteDoc(doc(db, path)).catch((err) => {
          handleFirestoreError(err, OperationType.DELETE, path);
        });
      } else {
        setState((prev) => ({
          ...prev,
          invoices: prev.invoices.filter((item) => item.id !== id),
        }));
      }
      addToast('Invoice removed', 'info');
    },
    [isCloudActive, user, addToast]
  );

  const markInvoicePaid = useCallback(
    (id: string, recordIncomeTx: boolean) => {
      const target = stateRef.current.invoices.find((i) => i.id === id);
      if (!target || target.status === 'Paid') return;
      const paidDate = stateRef.current.profile.isDemo ? '2026-11-20' : getTodayIso();

      if (isCloudActive && user) {
        const invPath = `users/${user.uid}/invoices/${id}`;
        void updateDoc(doc(db, invPath), {
          status: 'Paid',
          paidDate,
          updatedAt: serverTimestamp(),
        }).catch((err) => {
          handleFirestoreError(err, OperationType.UPDATE, invPath);
        });

        if (recordIncomeTx) {
          const totals = computeInvoiceTotals(target, stateRef.current.profile.state);
          const txId = `tx-inv-${Date.now()}`;
          const txPath = `users/${user.uid}/transactions/${txId}`;
          void setDoc(
            doc(db, txPath),
            buildTransactionPayload(user.uid, {
              date: paidDate,
              description: `Invoice ${target.invoiceNumber} — ${target.customerName}`,
              amount: Math.round(totals.grandTotal),
              type: 'income',
              category: 'Sales',
              paymentMethod: 'NEFT/RTGS',
              invoiceId: target.id,
            })
          ).catch((err) => {
            handleFirestoreError(err, OperationType.CREATE, txPath);
          });
        }
      } else {
        setState((prev) => {
          const updatedInvoices = prev.invoices.map((i) =>
            i.id === id ? { ...i, status: 'Paid' as const, paidDate } : i
          );
          let updatedTx = prev.transactions;
          if (recordIncomeTx) {
            const totals = computeInvoiceTotals(target, prev.profile.state);
            const tx: Transaction = {
              id: `tx-inv-${Date.now()}`,
              date: paidDate,
              description: `Invoice ${target.invoiceNumber} — ${target.customerName}`,
              amount: Math.round(totals.grandTotal),
              type: 'income',
              category: 'Sales',
              paymentMethod: 'NEFT/RTGS',
              invoiceId: target.id,
            };
            updatedTx = [tx, ...prev.transactions].sort((a, b) => b.date.localeCompare(a.date));
          }
          return {
            ...prev,
            invoices: updatedInvoices,
            transactions: updatedTx,
          };
        });
      }

      addToast(
        'Invoice marked as Paid',
        'success',
        recordIncomeTx ? 'Payment automatically logged to Transactions & Cash Balance.' : undefined
      );
    },
    [isCloudActive, user, addToast]
  );

  const addCustomer = useCallback(
    (c: Omit<Customer, 'id'>) => {
      const id = `cust-${Date.now()}`;
      const created: Customer = { ...c, id };
      if (isCloudActive && user) {
        const path = `users/${user.uid}/customers/${id}`;
        void setDoc(doc(db, path), buildCustomerPayload(user.uid, c)).catch((err) => {
          handleFirestoreError(err, OperationType.CREATE, path);
        });
      } else {
        setState((prev) => ({ ...prev, customers: [...prev.customers, created] }));
      }
      addToast(`Customer ${created.name} added`, 'success');
      return created;
    },
    [isCloudActive, user, addToast]
  );

  const deleteCustomer = useCallback(
    (id: string) => {
      if (isCloudActive && user) {
        const path = `users/${user.uid}/customers/${id}`;
        void deleteDoc(doc(db, path)).catch((err) => {
          handleFirestoreError(err, OperationType.DELETE, path);
        });
      } else {
        setState((prev) => ({ ...prev, customers: prev.customers.filter((c) => c.id !== id) }));
      }
      addToast('Customer deleted', 'info');
    },
    [isCloudActive, user, addToast]
  );

  const addProduct = useCallback(
    (p: Omit<ProductItem, 'id'>) => {
      const id = `prod-${Date.now()}`;
      const created: ProductItem = { ...p, id };
      if (isCloudActive && user) {
        const path = `users/${user.uid}/products/${id}`;
        void setDoc(doc(db, path), buildProductPayload(user.uid, p)).catch((err) => {
          handleFirestoreError(err, OperationType.CREATE, path);
        });
      } else {
        setState((prev) => ({ ...prev, products: [...prev.products, created] }));
      }
      addToast(`Product ${created.name} added`, 'success');
      return created;
    },
    [isCloudActive, user, addToast]
  );

  const deleteProduct = useCallback(
    (id: string) => {
      if (isCloudActive && user) {
        const path = `users/${user.uid}/products/${id}`;
        void deleteDoc(doc(db, path)).catch((err) => {
          handleFirestoreError(err, OperationType.DELETE, path);
        });
      } else {
        setState((prev) => ({ ...prev, products: prev.products.filter((p) => p.id !== id) }));
      }
      addToast('Product deleted', 'info');
    },
    [isCloudActive, user, addToast]
  );

  const addRecurringItem = useCallback(
    (item: Omit<RecurringItem, 'id'>) => {
      const id = `rec-${Date.now()}`;
      const created: RecurringItem = { ...item, id };
      if (isCloudActive && user) {
        const path = `users/${user.uid}/recurringItems/${id}`;
        void setDoc(doc(db, path), buildRecurringPayload(user.uid, item)).catch((err) => {
          handleFirestoreError(err, OperationType.CREATE, path);
        });
      } else {
        setState((prev) => ({
          ...prev,
          recurringItems: [...prev.recurringItems, created].sort((a, b) => a.dayOfMonth - b.dayOfMonth),
        }));
      }
      addToast(`Recurring bill "${item.title}" added`, 'success');
    },
    [isCloudActive, user, addToast]
  );

  const updateRecurringItem = useCallback(
    (item: RecurringItem) => {
      if (isCloudActive && user) {
        const path = `users/${user.uid}/recurringItems/${item.id}`;
        const { id: _id, ...rest } = item;
        const payload = buildRecurringPayload(user.uid, rest);
        delete payload.ownerId;
        delete payload.createdAt;
        void updateDoc(doc(db, path), payload).catch((err) => {
          handleFirestoreError(err, OperationType.UPDATE, path);
        });
      } else {
        setState((prev) => ({
          ...prev,
          recurringItems: prev.recurringItems.map((r) => (r.id === item.id ? item : r)),
        }));
      }
    },
    [isCloudActive, user]
  );

  const deleteRecurringItem = useCallback(
    (id: string) => {
      if (isCloudActive && user) {
        const path = `users/${user.uid}/recurringItems/${id}`;
        void deleteDoc(doc(db, path)).catch((err) => {
          handleFirestoreError(err, OperationType.DELETE, path);
        });
      } else {
        setState((prev) => ({
          ...prev,
          recurringItems: prev.recurringItems.filter((r) => r.id !== id),
        }));
      }
      addToast('Recurring obligation removed', 'info');
    },
    [isCloudActive, user, addToast]
  );

  const addLoanObligation = useCallback(
    (loan: Omit<LoanObligation, 'id'>) => {
      const id = `loan-${Date.now()}`;
      const created: LoanObligation = { ...loan, id };
      if (isCloudActive && user) {
        const path = `users/${user.uid}/loans/${id}`;
        void setDoc(doc(db, path), buildLoanPayload(user.uid, loan)).catch((err) => {
          handleFirestoreError(err, OperationType.CREATE, path);
        });
      } else {
        setState((prev) => ({ ...prev, loans: [...prev.loans, created] }));
      }
      addToast(`Active loan "${loan.lender}" added`, 'success');
    },
    [isCloudActive, user, addToast]
  );

  const deleteLoanObligation = useCallback(
    (id: string) => {
      if (isCloudActive && user) {
        const path = `users/${user.uid}/loans/${id}`;
        void deleteDoc(doc(db, path)).catch((err) => {
          handleFirestoreError(err, OperationType.DELETE, path);
        });
      } else {
        setState((prev) => ({ ...prev, loans: prev.loans.filter((l) => l.id !== id) }));
      }
      addToast('Loan obligation removed', 'info');
    },
    [isCloudActive, user, addToast]
  );

  const saveLoanScenario = useCallback(
    (s: Omit<SavedLoanScenario, 'id'>) => {
      const id = `scen-${Date.now()}`;
      const created: SavedLoanScenario = { ...s, id };
      if (isCloudActive && user) {
        const path = `users/${user.uid}/loanScenarios/${id}`;
        void setDoc(doc(db, path), buildScenarioPayload(user.uid, s)).catch((err) => {
          handleFirestoreError(err, OperationType.CREATE, path);
        });
      } else {
        setState((prev) => ({
          ...prev,
          savedLoanScenarios: [created, ...prev.savedLoanScenarios].slice(0, 4),
        }));
      }
      addToast(`Loan scenario "${s.name}" saved for comparison`, 'success');
    },
    [isCloudActive, user, addToast]
  );

  const deleteLoanScenario = useCallback(
    (id: string) => {
      if (isCloudActive && user) {
        const path = `users/${user.uid}/loanScenarios/${id}`;
        void deleteDoc(doc(db, path)).catch((err) => {
          handleFirestoreError(err, OperationType.DELETE, path);
        });
      } else {
        setState((prev) => ({
          ...prev,
          savedLoanScenarios: prev.savedLoanScenarios.filter((s) => s.id !== id),
        }));
      }
      addToast('Loan scenario removed', 'info');
    },
    [isCloudActive, user, addToast]
  );

  const startTour = useCallback(() => {
    setActivePage('dashboard');
    setTourStep(0);
    setTourActive(true);
  }, []);

  const stopTour = useCallback(() => {
    setTourActive(false);
  }, []);

  return (
    <FinanceContext.Provider
      value={{
        state,
        activePage,
        setActivePage,
        dateFilter,
        setDateFilter,
        globalSearch,
        setGlobalSearch,
        toasts,
        addToast,
        dismissToast,
        tourActive,
        tourStep,
        startTour,
        stopTour,
        setTourStep,
        user,
        authReady,
        cloudSyncStatus,
        cloudBusy,
        signInWithGoogle,
        signOutUser,
        initializeCloudWorkspace,
        updateProfile,
        completeOnboarding,
        enterDemoMode,
        resetDemoData,
        addTransaction,
        addTransactionsBulk,
        updateTransaction,
        deleteTransaction,
        addInvoice,
        updateInvoice,
        deleteInvoice,
        markInvoicePaid,
        addCustomer,
        deleteCustomer,
        addProduct,
        deleteProduct,
        addRecurringItem,
        updateRecurringItem,
        deleteRecurringItem,
        addLoanObligation,
        deleteLoanObligation,
        saveLoanScenario,
        deleteLoanScenario,
        getNextInvoiceNumber,
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
};

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance must be used inside FinanceProvider');
  return ctx;
}
