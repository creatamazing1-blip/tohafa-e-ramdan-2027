import { useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  AlertTriangle,
  Check,
  Edit3,
  Eye,
  EyeOff,
  LogIn,
  LogOut,
  Menu,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import { copy, formatDateDisplay, formatINR } from './i18n';
import { IslamicArchDivider, IslamicStarIcon } from './components/IslamicOrnament';
import {
  ConfirmDeleteModal,
  DonationModal,
  ExpenseModal,
} from './components/RecordModals';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  DonationCategory,
  DonationRecord,
  ExpenseRecord,
  FUNDRAISING_TARGET,
  Language,
} from './types';

const HERO_COURTYARD_IMG = `${import.meta.env.BASE_URL}images/islamic_courtyard_detail_1796671593285.jpg`;
const MOTORCYCLE_SHOWCASE_IMG = `${import.meta.env.BASE_URL}images/motorcycle_gift_hero_1796671593659.jpg`;

type DonationFilter = 'all' | 'cash' | 'online' | 'approved' | 'hidden';

export default function App() {
  const [lang, setLang] = useState<Language>('en');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Auth & Admin state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Live Firestore collections
  const [donations, setDonations] = useState<DonationRecord[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [donationsLoaded, setDonationsLoaded] = useState(false);
  const [expensesLoaded, setExpensesLoaded] = useState(false);

  // Filters & Search
  const [donationFilter, setDonationFilter] = useState<DonationFilter>('all');
  const [donationSearch, setDonationSearch] = useState('');
  const [expenseSearch, setExpenseSearch] = useState('');

  // Image fallback tracking
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [vehicleImgFailed, setVehicleImgFailed] = useState(false);

  // Modals & CRUD state
  const [donationModalOpen, setDonationModalOpen] = useState(false);
  const [editingDonation, setEditingDonation] = useState<DonationRecord | null>(null);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<
    | { type: 'donation'; record: DonationRecord }
    | { type: 'expense'; record: ExpenseRecord }
    | null
  >(null);
  const [mutating, setMutating] = useState(false);
  const [writeError, setWriteError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const t = copy[lang];

  useEffect(() => {
    document.documentElement.lang = lang === 'hi' ? 'hi' : 'en';
  }, [lang]);

  useEffect(() => {
    if (!successNotice) return;
    const timer = window.setTimeout(() => setSuccessNotice(null), 6000);
    return () => window.clearTimeout(timer);
  }, [successNotice]);

  // Listen to Firebase Auth state & resolve verified admin status
  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!active) return;
      setUser(currentUser);

      if (!currentUser || !currentUser.emailVerified) {
        setIsAdmin(false);
        setAuthReady(true);
        return;
      }

      if (currentUser.email === ADMIN_BOOTSTRAP_EMAIL) {
        setIsAdmin(true);
        setAuthReady(true);
        return;
      }

      try {
        const adminDoc = await getDoc(doc(db, 'admins', currentUser.uid));
        if (active) {
          setIsAdmin(adminDoc.exists());
        }
      } catch {
        if (active) {
          setIsAdmin(false);
        }
      } finally {
        if (active) {
          setAuthReady(true);
        }
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Real-time Firestore listener for Donations
  useEffect(() => {
    if (!authReady) return;

    const donationsRef = collection(db, 'donations');
    const donationsQuery = isAdmin
      ? query(donationsRef, limit(250))
      : query(donationsRef, where('isApproved', '==', true), limit(250));

    const unsubscribe = onSnapshot(
      donationsQuery,
      (snapshot) => {
        const rows: DonationRecord[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            donorName: String(data.donorName || ''),
            amount: Number(data.amount || 0),
            date: String(data.date || ''),
            category: data.category === 'cash' ? 'cash' : 'online',
            description: String(data.description || ''),
            isApproved: Boolean(data.isApproved),
            createdBy: String(data.createdBy || ''),
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
          };
        });
        rows.sort((a, b) => b.date.localeCompare(a.date));
        setDonations(rows);
        setDonationsLoaded(true);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'donations');
      }
    );

    return unsubscribe;
  }, [authReady, isAdmin]);

  // Real-time Firestore listener for Expenses
  useEffect(() => {
    if (!authReady) return;

    const expensesQuery = query(
      collection(db, 'expenses'),
      where('amount', '>', 0),
      limit(250)
    );

    const unsubscribe = onSnapshot(
      expensesQuery,
      (snapshot) => {
        const rows: ExpenseRecord[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            recipientName: String(data.recipientName || ''),
            amount: Number(data.amount || 0),
            date: String(data.date || ''),
            purpose: String(data.purpose || ''),
            createdBy: String(data.createdBy || ''),
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
          };
        });
        rows.sort((a, b) => b.date.localeCompare(a.date));
        setExpenses(rows);
        setExpensesLoaded(true);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'expenses');
      }
    );

    return unsubscribe;
  }, [authReady]);

  // Automatic real-time financial calculations
  const metrics = useMemo(() => {
    const approved = donations.filter((d) => d.isApproved);
    const cashDonations = approved
      .filter((d) => d.category === 'cash')
      .reduce((sum, d) => sum + d.amount, 0);
    const onlineDonations = approved
      .filter((d) => d.category === 'online')
      .reduce((sum, d) => sum + d.amount, 0);
    const totalDonations = cashDonations + onlineDonations;
    const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
    const remainingBalance = totalDonations - totalExpenses;
    const rawPercent = (totalDonations / FUNDRAISING_TARGET) * 100;
    const progressPercent = Math.max(0, Math.min(100, rawPercent));
    const remainingToGoal = Math.max(0, FUNDRAISING_TARGET - totalDonations);

    return {
      approvedCount: approved.length,
      hiddenCount: donations.length - approved.length,
      expenseCount: expenses.length,
      totalDonations,
      cashDonations,
      onlineDonations,
      totalExpenses,
      remainingBalance,
      rawPercent,
      progressPercent,
      remainingToGoal,
    };
  }, [donations, expenses]);

  const filteredDonations = useMemo(() => {
    const term = donationSearch.trim().toLowerCase();
    return donations.filter((item) => {
      if (!isAdmin && !item.isApproved) return false;
      if (donationFilter === 'cash' && item.category !== 'cash') return false;
      if (donationFilter === 'online' && item.category !== 'online') return false;
      if (donationFilter === 'approved' && !item.isApproved) return false;
      if (donationFilter === 'hidden' && item.isApproved) return false;
      if (term) {
        const hay = `${item.donorName} ${item.description} ${item.date}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [donations, donationFilter, donationSearch, isAdmin]);

  const filteredExpenses = useMemo(() => {
    const term = expenseSearch.trim().toLowerCase();
    if (!term) return expenses;
    return expenses.filter((item) => {
      const hay = `${item.recipientName} ${item.purpose} ${item.date}`.toLowerCase();
      return hay.includes(term);
    });
  }, [expenses, expenseSearch]);

  // Auth handlers
  const handleSignIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      setMobileMenuOpen(false);
    } catch {
      setAuthError(t.authError);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signOut(auth);
      setDonationFilter('all');
      setMobileMenuOpen(false);
    } finally {
      setAuthBusy(false);
    }
  };

  // Admin CRUD handlers
  const handleSaveDonation = async (values: {
    donorName: string;
    amount: number;
    date: string;
    category: DonationCategory;
    description: string;
    isApproved: boolean;
  }) => {
    if (!user || !isAdmin) return;
    setMutating(true);
    setWriteError(null);

    try {
      if (editingDonation) {
        const path = `donations/${editingDonation.id}`;
        try {
          await updateDoc(doc(db, 'donations', editingDonation.id), {
            donorName: values.donorName,
            amount: values.amount,
            date: values.date,
            category: values.category,
            description: values.description,
            isApproved: values.isApproved,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      } else {
        const path = 'donations';
        try {
          await addDoc(collection(db, 'donations'), {
            donorName: values.donorName,
            amount: values.amount,
            date: values.date,
            category: values.category,
            description: values.description,
            isApproved: values.isApproved,
            createdBy: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      }
      const wasEditing = Boolean(editingDonation);
      setDonationModalOpen(false);
      setEditingDonation(null);
      setSuccessNotice(wasEditing ? t.donationUpdatedSuccess : t.donationSavedSuccess);
    } catch {
      setWriteError(t.writeError);
    } finally {
      setMutating(false);
    }
  };

  const handleToggleDonationApproval = async (record: DonationRecord) => {
    if (!user || !isAdmin) return;
    const path = `donations/${record.id}`;
    try {
      await updateDoc(doc(db, 'donations', record.id), {
        isApproved: !record.isApproved,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleSaveExpense = async (values: {
    recipientName: string;
    amount: number;
    date: string;
    purpose: string;
  }) => {
    if (!user || !isAdmin) return;
    setMutating(true);
    setWriteError(null);

    try {
      if (editingExpense) {
        const path = `expenses/${editingExpense.id}`;
        try {
          await updateDoc(doc(db, 'expenses', editingExpense.id), {
            recipientName: values.recipientName,
            amount: values.amount,
            date: values.date,
            purpose: values.purpose,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      } else {
        const path = 'expenses';
        try {
          await addDoc(collection(db, 'expenses'), {
            recipientName: values.recipientName,
            amount: values.amount,
            date: values.date,
            purpose: values.purpose,
            createdBy: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      }
      const wasEditing = Boolean(editingExpense);
      setExpenseModalOpen(false);
      setEditingExpense(null);
      setSuccessNotice(wasEditing ? t.expenseUpdatedSuccess : t.expenseSavedSuccess);
    } catch {
      setWriteError(t.writeError);
    } finally {
      setMutating(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !isAdmin) return;
    setMutating(true);
    setDeleteError(null);
    try {
      const deletedType = deleteTarget.type;
      if (deletedType === 'donation') {
        const path = `donations/${deleteTarget.record.id}`;
        try {
          await deleteDoc(doc(db, 'donations', deleteTarget.record.id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, path);
        }
      } else {
        const path = `expenses/${deleteTarget.record.id}`;
        try {
          await deleteDoc(doc(db, 'expenses', deleteTarget.record.id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, path);
        }
      }
      setDeleteTarget(null);
      setSuccessNotice(
        deletedType === 'expense' ? t.expenseDeletedSuccess : t.donationDeletedSuccess
      );
    } catch {
      setDeleteError(t.deleteError);
    } finally {
      setMutating(false);
    }
  };

  const ledgerLoading = !donationsLoaded || !expensesLoaded;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFBF9] text-[#111D18]">
      {/* Top Bar: Strict 3-Zone Contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#DCE5DF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 sm:gap-6 lg:gap-8">
          {/* Zone 1: Single-line Brand Title */}
          <a
            href="#overview"
            className="font-display text-base sm:text-xl font-bold tracking-tight text-[#064E3B] whitespace-nowrap truncate min-w-0"
          >
            {t.brand}
          </a>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label="Primary"
            className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#3D5247]"
          >
            <a
              href="#overview"
              className="hover:text-[#064E3B] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {t.navOverview}
            </a>
            <a
              href="#showcase"
              className="hover:text-[#064E3B] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {t.navShowcase}
            </a>
            <a
              href="#donations"
              className="hover:text-[#064E3B] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {t.navDonations}
            </a>
            <a
              href="#expenses"
              className="hover:text-[#064E3B] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {t.navExpenses}
            </a>
          </nav>

          {/* Zone 3: Single Primary Action + Mobile Menu Trigger */}
          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                disabled={authBusy}
                className="hidden sm:inline-flex items-center gap-2 min-h-[40px] px-4 py-2 text-xs font-medium text-[#064E3B] bg-[#ECF3EF] border border-[#C7DBD0] rounded-lg hover:bg-[#DFECE4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t.adminSignOut}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleSignIn()}
                disabled={authBusy}
                className="hidden sm:inline-flex items-center gap-2 min-h-[40px] px-4 py-2 text-xs font-medium text-white bg-[#064E3B] rounded-lg hover:bg-[#047857] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{authBusy ? t.signingIn : t.adminSignIn}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#064E3B] hover:bg-[#ECF3EF] transition-colors cursor-pointer"
              aria-label="Toggle navigation"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#E5EAE7] bg-white px-4 py-4 space-y-3">
            <nav className="flex flex-col space-y-1">
              <a
                href="#overview"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] px-3 flex items-center text-sm font-medium text-[#111D18] rounded-lg hover:bg-[#F2F6F3]"
              >
                {t.navOverview}
              </a>
              <a
                href="#showcase"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] px-3 flex items-center text-sm font-medium text-[#111D18] rounded-lg hover:bg-[#F2F6F3]"
              >
                {t.navShowcase}
              </a>
              <a
                href="#donations"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] px-3 flex items-center text-sm font-medium text-[#111D18] rounded-lg hover:bg-[#F2F6F3]"
              >
                {t.navDonations}
              </a>
              <a
                href="#expenses"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] px-3 flex items-center text-sm font-medium text-[#111D18] rounded-lg hover:bg-[#F2F6F3]"
              >
                {t.navExpenses}
              </a>
            </nav>

            <div className="pt-2 border-t border-[#E5EAE7] flex items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 bg-[#F0F5F2] rounded-lg border border-[#DCE5DF]">
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`min-h-[36px] px-3 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    lang === 'en' ? 'bg-[#064E3B] text-white' : 'text-[#4A5D53]'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setLang('hi')}
                  className={`min-h-[36px] px-3 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    lang === 'hi' ? 'bg-[#064E3B] text-white' : 'text-[#4A5D53]'
                  }`}
                >
                  हिन्दी
                </button>
              </div>

              {user ? (
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  disabled={authBusy}
                  className="min-h-[44px] px-4 py-2 text-xs font-medium text-[#064E3B] bg-[#ECF3EF] border border-[#C7DBD0] rounded-lg cursor-pointer"
                >
                  {t.adminSignOut}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSignIn()}
                  disabled={authBusy}
                  className="min-h-[44px] px-4 py-2 text-xs font-medium text-white bg-[#064E3B] rounded-lg cursor-pointer"
                >
                  {authBusy ? t.signingIn : t.adminSignIn}
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Hero & Progress Section */}
        <section id="overview" className="islamic-lattice-bg border-b border-[#E5EAE7]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-12 sm:pt-10 sm:pb-16">
            {/* Hero Toolbar: Bilingual Language Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
              <div className="flex items-center gap-2.5 text-sm font-medium text-[#B45309]">
                <IslamicStarIcon className="w-4 h-4 shrink-0" />
                <span>{t.heroEyebrow}</span>
              </div>

              <div
                role="group"
                aria-label={t.langLabel}
                className="inline-flex items-center gap-1 p-1 bg-white rounded-lg border border-[#DCE5DF] shadow-2xs"
              >
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`min-h-[36px] px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    lang === 'en'
                      ? 'bg-[#064E3B] text-white'
                      : 'text-[#4A5D53] hover:text-[#111D18]'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setLang('hi')}
                  className={`min-h-[36px] px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    lang === 'hi'
                      ? 'bg-[#064E3B] text-white'
                      : 'text-[#4A5D53] hover:text-[#111D18]'
                  }`}
                >
                  हिन्दी
                </button>
              </div>
            </div>

            {authError && (
              <div className="mb-6 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 flex items-center justify-between">
                <span>{authError}</span>
                <button
                  type="button"
                  onClick={() => setAuthError(null)}
                  className="text-red-700 hover:text-red-900 p-1 cursor-pointer"
                  aria-label="Dismiss"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Balanced 2-Column Hero Split */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div className="lg:col-span-7 flex flex-col justify-between bg-white border border-[#DCE5DF] rounded-2xl p-6 sm:p-8 lg:p-10 shadow-2xs">
                <div>
                  <h1 className="font-display text-[clamp(2.1rem,4vw,3.5rem)] leading-[1.1] font-bold tracking-tight text-[#064E3B] mb-4">
                    {t.heroTitle}
                  </h1>
                  <p className="text-base sm:text-lg text-[#3D5247] leading-relaxed max-w-2xl mb-7">
                    {t.heroSubtitle}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 mb-8">
                    <a
                      href="#donations"
                      className="min-h-[44px] inline-flex items-center justify-center px-6 py-2.5 text-sm font-medium text-white bg-[#064E3B] rounded-lg hover:bg-[#047857] transition-colors whitespace-nowrap shrink-0"
                    >
                      {t.heroPrimaryCta}
                    </a>
                    <a
                      href="#showcase"
                      className="min-h-[44px] inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium text-[#064E3B] bg-[#F2F6F3] border border-[#DCE5DF] rounded-lg hover:bg-[#E7EFEA] transition-colors whitespace-nowrap shrink-0"
                    >
                      {t.heroSecondaryCta}
                    </a>
                  </div>
                </div>

                {/* Real-Time Progress Card */}
                <div className="pt-6 border-t border-[#E5EAE7]">
                  <div className="flex flex-wrap items-end justify-between gap-4 mb-3">
                    <div>
                      <p className="text-xs font-medium text-[#4A5D53] mb-1">
                        {t.raisedLabel}
                      </p>
                      <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#064E3B] tabular-nums">
                        {formatINR(metrics.totalDonations)}
                        <span className="text-sm font-sans font-normal text-[#4A5D53] ml-2">
                          / {t.targetValueFormatted}
                        </span>
                      </p>
                    </div>

                    <div className="text-left sm:text-right">
                      <p className="text-xs font-medium text-[#4A5D53] mb-1">
                        {t.progressLabel}
                      </p>
                      <p className="font-mono text-xl sm:text-2xl font-semibold text-[#B45309] tabular-nums">
                        {metrics.rawPercent.toFixed(1)}%
                      </p>
                    </div>
                  </div>

                  {/* Progress Track */}
                  <div
                    className="w-full h-3.5 bg-[#ECF3EF] rounded-full overflow-hidden border border-[#DCE5DF]"
                    role="progressbar"
                    aria-valuenow={Math.round(metrics.progressPercent)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={t.progressLabel}
                  >
                    <div
                      className="h-full bg-gradient-to-r from-[#064E3B] via-[#047857] to-[#C59B27] transition-all duration-300"
                      style={{ width: `${metrics.progressPercent}%` }}
                    />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A5D53]">
                    <span>
                      {t.targetLabel}: <strong className="font-mono text-[#111D18] tabular-nums">{t.targetValueFormatted}</strong>
                    </span>
                    <span className="font-mono tabular-nums">
                      {metrics.remainingToGoal === 0
                        ? t.targetReached
                        : `${t.remainingToGoal}: ${formatINR(metrics.remainingToGoal)}`}
                    </span>
                  </div>
                </div>
              </div>

              {/* Right Column: Serene Islamic Architectural Frame */}
              <div className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-[#DCE5DF] bg-[#064E3B] min-h-[280px] lg:min-h-full shadow-2xs">
                {!heroImgFailed ? (
                  <img
                    src={HERO_COURTYARD_IMG}
                    alt="TOHAFA E RAMDAN 2027 Islamic courtyard arch in green, white, and gold"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover min-h-[280px]"
                  />
                ) : (
                  <div className="w-full h-full min-h-[280px] bg-gradient-to-br from-[#064E3B] via-[#065F46] to-[#047857] flex flex-col items-center justify-center p-8 text-center text-white">
                    <IslamicStarIcon className="w-14 h-14 text-[#F3D58D] mb-4" />
                    <p className="font-display text-2xl font-semibold">{t.brand}</p>
                    <p className="text-sm text-[#DCE5DF] mt-1">{t.targetValueFormatted}</p>
                  </div>
                )}

                <div className="absolute inset-x-0 bottom-0 p-6 bg-gradient-to-t from-[#042F24]/95 via-[#042F24]/60 to-transparent text-white">
                  <p className="text-xs font-medium text-[#F3D58D] mb-1">
                    {t.targetLabel} · {t.targetValueFormatted}
                  </p>
                  <p className="font-display text-lg font-semibold leading-snug">
                    {t.brand}
                  </p>
                </div>
              </div>
            </div>

            {/* Full-Width 5-Column Financial KPI Strip */}
            <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              <div className="bg-white border border-[#DCE5DF] rounded-xl p-5">
                <p className="text-xs font-medium text-[#4A5D53] mb-2">{t.raisedLabel}</p>
                <p className="font-mono text-xl sm:text-2xl font-semibold text-[#064E3B] tabular-nums">
                  {formatINR(metrics.totalDonations)}
                </p>
                <p className="mt-1.5 text-xs text-[#5E7166] tabular-nums">
                  {metrics.approvedCount} {t.approvedDonorsCount}
                </p>
              </div>

              <div className="bg-white border border-[#DCE5DF] rounded-xl p-5">
                <p className="text-xs font-medium text-[#4A5D53] mb-2">{t.cashDonations}</p>
                <p className="font-mono text-xl sm:text-2xl font-semibold text-[#111D18] tabular-nums">
                  {formatINR(metrics.cashDonations)}
                </p>
                <p className="mt-1.5 text-xs text-[#5E7166]">{t.categoryCash}</p>
              </div>

              <div className="bg-white border border-[#DCE5DF] rounded-xl p-5">
                <p className="text-xs font-medium text-[#4A5D53] mb-2">{t.onlineDonations}</p>
                <p className="font-mono text-xl sm:text-2xl font-semibold text-[#111D18] tabular-nums">
                  {formatINR(metrics.onlineDonations)}
                </p>
                <p className="mt-1.5 text-xs text-[#5E7166]">{t.categoryOnline}</p>
              </div>

              <div className="bg-white border border-[#DCE5DF] rounded-xl p-5">
                <p className="text-xs font-medium text-[#4A5D53] mb-2">{t.totalExpenses}</p>
                <p className="font-mono text-xl sm:text-2xl font-semibold text-[#9A3412] tabular-nums">
                  {formatINR(metrics.totalExpenses)}
                </p>
                <p className="mt-1.5 text-xs text-[#5E7166] tabular-nums">
                  {metrics.expenseCount} {t.expenseEntriesCount}
                </p>
              </div>

              <div
                className={`col-span-2 sm:col-span-2 lg:col-span-1 rounded-xl p-5 border ${
                  metrics.remainingBalance < 0
                    ? 'bg-red-900 border-red-900 text-white'
                    : 'bg-[#064E3B] border-[#064E3B] text-white'
                }`}
              >
                <p
                  className={`text-xs font-medium mb-2 ${
                    metrics.remainingBalance < 0 ? 'text-red-100' : 'text-[#CDE2D7]'
                  }`}
                >
                  {t.remainingBalance}
                </p>
                <p
                  className={`font-mono text-xl sm:text-2xl font-semibold tabular-nums ${
                    metrics.remainingBalance < 0 ? 'text-white' : 'text-[#F6DF9F]'
                  }`}
                >
                  {formatINR(metrics.remainingBalance)}
                </p>
                <p
                  className={`mt-1.5 text-xs tabular-nums ${
                    metrics.remainingBalance < 0 ? 'text-red-100 font-medium' : 'text-[#CDE2D7]'
                  }`}
                >
                  {metrics.remainingBalance < 0
                    ? t.deficitLabel
                    : `${metrics.rawPercent.toFixed(1)}% · ${t.targetValueFormatted}`}
                </p>
              </div>
            </div>

            {metrics.remainingBalance < 0 && (
              <div
                role="alert"
                className="mt-4 p-4 rounded-xl bg-red-50 border border-red-200 text-sm font-medium text-red-900 flex items-start gap-3"
              >
                <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
                <span>
                  {t.negativeBalanceWarning.replace(
                    '{amount}',
                    formatINR(Math.abs(metrics.remainingBalance))
                  )}
                </span>
              </div>
            )}
          </div>
        </section>
        {/* Our Purpose Section */}
        <section id="our-purpose" className="py-16 sm:py-20 bg-[#F7F5EF] border-b border-[#E5EAE7]">
          <div className="max-w-4xl mx-auto px-5 sm:px-8 text-center">
            <p className="text-xs sm:text-sm tracking-[0.25em] uppercase font-semibold text-[#A47B32] mb-4">
              {lang === 'hi' ? 'मोहब्बत और एहतराम का नज़राना' : 'A TOKEN OF LOVE & RESPECT'}
            </p>

            <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#064E3B] mb-6">
              {lang === 'hi' ? 'हमारी ओर से एक प्यारा-सा तोहफ़ा' : 'A Special Gift From All of Us'}
            </h2>

            <div className="w-16 h-0.5 bg-[#C49A48] mx-auto mb-7" />

                        <div className="mb-7 mt-2">
              <p className="font-display text-xl sm:text-3xl font-bold tracking-wide text-[#B08A3E]">
                {lang === 'hi' ? 'हाफ़िज़ निसार साहब ईशाअती' : 'Hafiz Nisar Sahab Isha-ati'}
              </p>
              <div className="w-12 h-0.5 bg-[#C49A48] mx-auto mt-3" />
            </div>
            <p className="text-base sm:text-lg leading-8 text-[#43564B]">
              {lang === 'hi'
                ? 'कुछ ख़िदमतें ऐसी होती हैं, जो वक़्त के साथ भुलाई नहीं जातीं, बल्कि दिलों में हमेशा ज़िंदा रहती हैं। नूरानी मस्जिद, कारकिन में 10 से अधिक वर्षों तक तरावीह की इमामत करने वाले हमारे अज़ीज़ की ख़िदमत के प्रति शुक्रिया और मोहब्बत का इज़हार करते हुए, हम सब मिलकर रमज़ान 2027 में उन्हें एक ख़ास तोहफ़ा पेश करना चाहते हैं। यह तोहफ़ा हमारी सामूहिक मोहब्बत, एहतराम और दिली दुआओं की एक छोटी-सी निशानी है।'
                : 'Some acts of service are never forgotten; they remain alive in our hearts. In appreciation of his service, we are coming together to present him with a special gift in Ramadan 2027. This gift is a small expression of our collective love, respect and heartfelt gratitude.'}
            </p>
          </div>
        </section>
        {/* Motorcycle / Scooter Gift Showcase Section */}
        <section id="showcase" className="py-12 sm:py-16 bg-white border-b border-[#E5EAE7]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 rounded-2xl overflow-hidden border border-[#DCE5DF] bg-[#F0F5F2] min-h-[260px]">
                {!vehicleImgFailed ? (
                  <img
                    src={MOTORCYCLE_SHOWCASE_IMG}
                    alt="Two-wheeler motorcycle and scooter presentation for TOHAFA E RAMDAN 2027"
                    referrerPolicy="no-referrer"
                    onError={() => setVehicleImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full min-h-[260px] bg-gradient-to-br from-[#ECF3EF] to-[#DCE5DF] flex flex-col items-center justify-center p-8 text-center">
                    <IslamicStarIcon className="w-12 h-12 text-[#064E3B] mb-3" />
                    <p className="font-display text-xl font-semibold text-[#064E3B]">
                      {t.showcaseTitle}
                    </p>
                  </div>
                )}
              </div>

              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-xs font-medium text-[#B45309] mb-2">
                  {t.showcaseEyebrow} · {t.targetValueFormatted}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#064E3B] mb-4">
                  {t.showcaseTitle}
                </h2>
                <p className="text-base text-[#3D5247] leading-relaxed mb-6">
                  {t.showcaseDesc}
                </p>

                <IslamicArchDivider />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4">
                  <div>
                    <h3 className="text-sm font-semibold text-[#064E3B] mb-1.5">
                      01. {t.showcasePoint1Title}
                    </h3>
                    <p className="text-sm text-[#4A5D53] leading-relaxed">
                      {t.showcasePoint1Desc}
                    </p>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#064E3B] mb-1.5">
                      02. {t.showcasePoint2Title}
                    </h3>
                    <p className="text-sm text-[#4A5D53] leading-relaxed">
                      {t.showcasePoint2Desc}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Role & Verification Banner */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10">
          {isAdmin ? (
            <div className="bg-[#ECF3EF] border border-[#BFD8CA] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-[#064E3B] mt-0.5 shrink-0" />
                <div>
                  <h3 className="text-sm font-semibold text-[#064E3B]">
                    {t.adminBannerTitle}
                  </h3>
                  <p className="text-sm text-[#2C4739] mt-0.5">{t.adminBannerDesc}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setEditingDonation(null);
                    setWriteError(null);
                    setDonationModalOpen(true);
                  }}
                  className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#064E3B] rounded-lg hover:bg-[#047857] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{t.addDonation}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingExpense(null);
                    setWriteError(null);
                    setExpenseModalOpen(true);
                  }}
                  className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#064E3B] bg-white border border-[#BFD8CA] rounded-lg hover:bg-[#F7FAF8] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{t.addExpense}</span>
                </button>
              </div>
            </div>
          ) : user ? (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-amber-900">
                {t.nonAdminNoticeTitle}
              </h3>
              <p className="text-sm text-amber-800 mt-1">
                {t.nonAdminNoticeDesc.replace('{email}', user.email || '')}
              </p>
            </div>
          ) : (
            <div className="text-xs text-[#4A5D53] flex items-center gap-2">
              <IslamicStarIcon className="w-3.5 h-3.5 text-[#B45309] shrink-0" />
              <span>{t.publicReadOnlyNote}</span>
            </div>
          )}

          {successNotice && (
            <div
              role="status"
              aria-live="polite"
              className="mt-4 p-4 rounded-xl bg-[#ECF3EF] border border-[#047857]/30 text-sm font-medium text-[#064E3B] flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5">
                <Check className="w-4 h-4 text-[#047857] shrink-0" />
                <span>{successNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setSuccessNotice(null)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#064E3B] hover:bg-[#DCE8E1] transition-colors cursor-pointer"
                aria-label={t.cancel}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </section>

        {/* Donations Ledger Section */}
        <section id="donations" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
          <div className="bg-white border border-[#DCE5DF] rounded-2xl overflow-hidden shadow-2xs">
            <div className="p-6 sm:p-7 border-b border-[#E5EAE7] flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#064E3B]">
                  {t.donationsTitle}
                </h2>
                <p className="text-sm text-[#4A5D53] mt-1">{t.donationsSubtitle}</p>
              </div>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingDonation(null);
                    setWriteError(null);
                    setDonationModalOpen(true);
                  }}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#064E3B] rounded-lg hover:bg-[#047857] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{t.addDonation}</span>
                </button>
              )}
            </div>

            {/* Filter & Search Toolbar */}
            <div className="px-6 py-4 bg-[#FAFBF9] border-b border-[#E5EAE7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1 p-1 bg-white rounded-lg border border-[#DCE5DF]">
                {(['all', 'cash', 'online'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setDonationFilter(tab)}
                    className={`min-h-[36px] px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      donationFilter === tab
                        ? 'bg-[#064E3B] text-white'
                        : 'text-[#4A5D53] hover:text-[#111D18]'
                    }`}
                  >
                    {tab === 'all'
                      ? t.filterAll
                      : tab === 'cash'
                        ? t.filterCash
                        : t.filterOnline}
                  </button>
                ))}
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => setDonationFilter('approved')}
                      className={`min-h-[36px] px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        donationFilter === 'approved'
                          ? 'bg-[#064E3B] text-white'
                          : 'text-[#4A5D53] hover:text-[#111D18]'
                      }`}
                    >
                      {t.filterApproved}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDonationFilter('hidden')}
                      className={`min-h-[36px] px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        donationFilter === 'hidden'
                          ? 'bg-[#064E3B] text-white'
                          : 'text-[#4A5D53] hover:text-[#111D18]'
                      }`}
                    >
                      {t.filterHidden} ({metrics.hiddenCount})
                    </button>
                  </>
                )}
              </div>

              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-[#5E7166] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={donationSearch}
                  onChange={(e) => setDonationSearch(e.target.value)}
                  placeholder={t.searchDonationsPlaceholder}
                  className="w-full min-h-[40px] pl-9 pr-3 py-2 text-sm bg-white border border-[#CED9D2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#064E3B]"
                />
              </div>
            </div>

            {ledgerLoading ? (
              <div className="p-10 text-center text-sm text-[#4A5D53]">
                {t.loadingLedger}
              </div>
            ) : filteredDonations.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#4A5D53]">
                {isAdmin ? t.emptyDonationsAdmin : t.emptyDonations}
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E5EAE7] text-xs font-medium text-[#4A5D53] bg-[#FAFBF9]">
                        <th className="py-3.5 px-6">{t.colDonor}</th>
                        <th className="py-3.5 px-4">{t.colDate}</th>
                        <th className="py-3.5 px-4">{t.colCategory}</th>
                        <th className="py-3.5 px-4">{t.colDescription}</th>
                        {isAdmin && <th className="py-3.5 px-4">{t.colStatus}</th>}
                        <th className="py-3.5 px-6 text-right">{t.colAmount}</th>
                        {isAdmin && <th className="py-3.5 px-6 text-right">{t.colActions}</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF2EF] text-sm">
                      {filteredDonations.map((item) => (
                        <tr key={item.id} className="hover:bg-[#FAFBF9] transition-colors">
                          <td className="py-4 px-6 font-medium text-[#111D18]">
                            {item.donorName}
                          </td>
                          <td className="py-4 px-4 font-mono text-xs text-[#4A5D53] tabular-nums whitespace-nowrap">
                            {formatDateDisplay(item.date, lang)}
                          </td>
                          <td className="py-4 px-4 text-xs font-medium text-[#2C4739] whitespace-nowrap">
                            {item.category === 'cash' ? t.categoryCash : t.categoryOnline}
                          </td>
                          <td className="py-4 px-4 text-[#4A5D53] max-w-xs truncate">
                            {item.description || '—'}
                          </td>
                          {isAdmin && (
                            <td className="py-4 px-4 text-xs whitespace-nowrap">
                              <span
                                className={
                                  item.isApproved
                                    ? 'text-[#064E3B] font-medium'
                                    : 'text-[#B45309] font-medium'
                                }
                              >
                                {item.isApproved ? t.statusApproved : t.statusHidden}
                              </span>
                            </td>
                          )}
                          <td className="py-4 px-6 text-right font-mono font-semibold text-[#064E3B] tabular-nums whitespace-nowrap">
                            {formatINR(item.amount)}
                          </td>
                          {isAdmin && (
                            <td className="py-4 px-6 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => void handleToggleDonationApproval(item)}
                                  className="min-h-[34px] px-2.5 py-1 text-xs font-medium text-[#4A5D53] border border-[#DCE5DF] rounded-md hover:bg-[#F0F5F2] inline-flex items-center gap-1 cursor-pointer"
                                  title={item.isApproved ? t.actionHide : t.actionApprove}
                                >
                                  {item.isApproved ? (
                                    <EyeOff className="w-3.5 h-3.5" />
                                  ) : (
                                    <Eye className="w-3.5 h-3.5" />
                                  )}
                                  <span>{item.isApproved ? t.actionHide : t.actionApprove}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingDonation(item);
                                    setWriteError(null);
                                    setDonationModalOpen(true);
                                  }}
                                  className="min-h-[34px] px-2.5 py-1 text-xs font-medium text-[#064E3B] border border-[#DCE5DF] rounded-md hover:bg-[#ECF3EF] inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>{t.actionEdit}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteTarget({ type: 'donation', record: item })
                                  }
                                  className="min-h-[34px] px-2.5 py-1 text-xs font-medium text-red-700 border border-red-200 rounded-md hover:bg-red-50 inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>{t.actionDelete}</span>
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Stacked Cards */}
                <div className="md:hidden divide-y divide-[#EEF2EF]">
                  {filteredDonations.map((item) => (
                    <div key={item.id} className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-[#111D18] text-base break-words">
                            {item.donorName}
                          </p>
                          <p className="text-xs text-[#4A5D53] mt-0.5">
                            <span className="font-mono tabular-nums">
                              {formatDateDisplay(item.date, lang)}
                            </span>
                            <span aria-hidden="true"> · </span>
                            <span>
                              {item.category === 'cash' ? t.categoryCash : t.categoryOnline}
                            </span>
                            {isAdmin && (
                              <>
                                <span aria-hidden="true"> · </span>
                                <span
                                  className={
                                    item.isApproved ? 'text-[#064E3B]' : 'text-[#B45309]'
                                  }
                                >
                                  {item.isApproved ? t.statusApproved : t.statusHidden}
                                </span>
                              </>
                            )}
                          </p>
                        </div>
                        <p className="font-mono text-base font-semibold text-[#064E3B] tabular-nums shrink-0">
                          {formatINR(item.amount)}
                        </p>
                      </div>

                      {item.description && (
                        <p className="text-sm text-[#4A5D53] leading-relaxed break-words">
                          {item.description}
                        </p>
                      )}

                      {isAdmin && (
                        <div className="pt-2 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleToggleDonationApproval(item)}
                            className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-[#4A5D53] border border-[#DCE5DF] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            {item.isApproved ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Check className="w-3.5 h-3.5" />
                            )}
                            <span>{item.isApproved ? t.actionHide : t.actionApprove}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingDonation(item);
                              setWriteError(null);
                              setDonationModalOpen(true);
                            }}
                            className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-[#064E3B] border border-[#DCE5DF] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>{t.actionEdit}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({ type: 'donation', record: item })
                            }
                            className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-red-700 border border-red-200 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{t.actionDelete}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </section>

        {/* Expenses Ledger Section */}
        <section id="expenses" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
          <div className="bg-white border border-[#DCE5DF] rounded-2xl overflow-hidden shadow-2xs">
            <div className="p-6 sm:p-7 border-b border-[#E5EAE7] flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#064E3B]">
                  {t.expensesTitle}
                </h2>
                <p className="text-sm text-[#4A5D53] mt-1">{t.expensesSubtitle}</p>
              </div>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingExpense(null);
                    setWriteError(null);
                    setExpenseModalOpen(true);
                  }}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#064E3B] rounded-lg hover:bg-[#047857] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{t.addExpense}</span>
                </button>
              )}
            </div>

            <div className="px-6 py-4 bg-[#FAFBF9] border-b border-[#E5EAE7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-[#4A5D53]">
                {t.totalExpenses}:{' '}
                <strong className="font-mono text-[#9A3412] tabular-nums">
                  {formatINR(metrics.totalExpenses)}
                </strong>
                <span aria-hidden="true"> · </span>
                {t.remainingBalance}:{' '}
                <strong
                  className={`font-mono tabular-nums ${
                    metrics.remainingBalance < 0 ? 'text-red-700' : 'text-[#064E3B]'
                  }`}
                >
                  {formatINR(metrics.remainingBalance)}
                </strong>
              </div>

              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-[#5E7166] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={expenseSearch}
                  onChange={(e) => setExpenseSearch(e.target.value)}
                  placeholder={t.searchExpensesPlaceholder}
                  className="w-full min-h-[40px] pl-9 pr-3 py-2 text-sm bg-white border border-[#CED9D2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#064E3B]"
                />
              </div>
            </div>

            {ledgerLoading ? (
              <div className="p-10 text-center text-sm text-[#4A5D53]">
                {t.loadingLedger}
              </div>
            ) : filteredExpenses.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#4A5D53]">
                {isAdmin ? t.emptyExpensesAdmin : t.emptyExpenses}
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E5EAE7] text-xs font-medium text-[#4A5D53] bg-[#FAFBF9]">
                        <th className="py-3.5 px-6">{t.colRecipient}</th>
                        <th className="py-3.5 px-4">{t.colDate}</th>
                        <th className="py-3.5 px-4">{t.colPurpose}</th>
                        <th className="py-3.5 px-6 text-right">{t.colAmount}</th>
                        {isAdmin && <th className="py-3.5 px-6 text-right">{t.colActions}</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF2EF] text-sm">
                      {filteredExpenses.map((item) => (
                        <tr key={item.id} className="hover:bg-[#FAFBF9] transition-colors">
                          <td className="py-4 px-6 font-medium text-[#111D18]">
                            {item.recipientName}
                          </td>
                          <td className="py-4 px-4 font-mono text-xs text-[#4A5D53] tabular-nums whitespace-nowrap">
                            {formatDateDisplay(item.date, lang)}
                          </td>
                          <td className="py-4 px-4 text-[#4A5D53] max-w-md">
                            {item.purpose}
                          </td>
                          <td className="py-4 px-6 text-right font-mono font-semibold text-[#9A3412] tabular-nums whitespace-nowrap">
                            {formatINR(item.amount)}
                          </td>
                          {isAdmin && (
                            <td className="py-4 px-6 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingExpense(item);
                                    setWriteError(null);
                                    setExpenseModalOpen(true);
                                  }}
                                  className="min-h-[34px] px-2.5 py-1 text-xs font-medium text-[#064E3B] border border-[#DCE5DF] rounded-md hover:bg-[#ECF3EF] inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>{t.actionEdit}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteTarget({ type: 'expense', record: item })
                                  }
                                  className="min-h-[34px] px-2.5 py-1 text-xs font-medium text-red-700 border border-red-200 rounded-md hover:bg-red-50 inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>{t.actionDelete}</span>
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Stacked Cards */}
                <div className="md:hidden divide-y divide-[#EEF2EF]">
                  {filteredExpenses.map((item) => (
                    <div key={item.id} className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-[#111D18] text-base break-words">
                            {item.recipientName}
                          </p>
                          <p className="text-xs font-mono text-[#4A5D53] mt-0.5 tabular-nums">
                            {formatDateDisplay(item.date, lang)}
                          </p>
                        </div>
                        <p className="font-mono text-base font-semibold text-[#9A3412] tabular-nums shrink-0">
                          {formatINR(item.amount)}
                        </p>
                      </div>

                      <p className="text-sm text-[#4A5D53] leading-relaxed break-words">
                        {item.purpose}
                      </p>

                      {isAdmin && (
                        <div className="pt-2 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingExpense(item);
                              setWriteError(null);
                              setExpenseModalOpen(true);
                            }}
                            className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-[#064E3B] border border-[#DCE5DF] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>{t.actionEdit}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({ type: 'expense', record: item })
                            }
                            className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-red-700 border border-red-200 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{t.actionDelete}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="bg-[#064E3B] text-white border-t border-[#043D2E]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <p className="font-display text-lg font-semibold text-[#F6DF9F]">
                {t.footerTitle}
              </p>
              <p className="text-xs text-[#CDE2D7] mt-1">{t.footerNote}</p>
            </div>
            <div className="flex flex-wrap items-center gap-6 text-xs text-[#CDE2D7]">
              <a href="#overview" className="hover:text-white transition-colors">
                {t.navOverview}
              </a>
              <a href="#showcase" className="hover:text-white transition-colors">
                {t.navShowcase}
              </a>
              <a href="#donations" className="hover:text-white transition-colors">
                {t.navDonations}
              </a>
              <a href="#expenses" className="hover:text-white transition-colors">
                {t.navExpenses}
              </a>
            </div>
          </div>

          <div className="mt-6 pt-6 border-t border-[#C59B27]/25 flex flex-col items-center text-center">
            <div className="flex items-center gap-3 mb-2 w-40 justify-center" aria-hidden="true">
              <div className="h-px flex-1 bg-gradient-to-r from-transparent to-[#C59B27]/60" />
              <IslamicStarIcon className="w-3.5 h-3.5 text-[#F6DF9F]" />
              <div className="h-px flex-1 bg-gradient-to-l from-transparent to-[#C59B27]/60" />
            </div>
            <p className="text-xs text-[#CDE2D7] tracking-wide">
              Designed &amp; Developed by
            </p>
            <p className="font-display text-lg sm:text-xl font-semibold tracking-wide text-[#F6DF9F] mt-0.5">
              Aavezz Mirza
            </p>
          </div>
        </div>
      </footer>

      {/* Admin Modals */}
      <DonationModal
        open={donationModalOpen}
        lang={lang}
        initialRecord={editingDonation}
        submitting={mutating}
        errorText={writeError}
        onClose={() => {
          setDonationModalOpen(false);
          setEditingDonation(null);
        }}
        onSubmit={handleSaveDonation}
      />

      <ExpenseModal
        open={expenseModalOpen}
        lang={lang}
        initialRecord={editingExpense}
        submitting={mutating}
        errorText={writeError}
        onClose={() => {
          setExpenseModalOpen(false);
          setEditingExpense(null);
        }}
        onSubmit={handleSaveExpense}
      />

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        lang={lang}
        bodyText={
          deleteTarget?.type === 'donation'
            ? t.deleteDonationConfirmBody.replace('{name}', deleteTarget.record.donorName)
            : deleteTarget?.type === 'expense'
              ? t.deleteExpenseConfirmBody.replace('{name}', deleteTarget.record.recipientName)
              : ''
        }
        deleting={mutating}
        errorText={deleteError}
        onCancel={() => {
          setDeleteError(null);
          setDeleteTarget(null);
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
