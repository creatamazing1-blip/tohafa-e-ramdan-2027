import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { copy, getTodayISO } from '../i18n';
import {
  DATE_REGEX,
  DonationCategory,
  DonationFormValues,
  DonationRecord,
  ExpenseFormValues,
  ExpenseRecord,
  Language,
} from '../types';

interface DonationModalProps {
  open: boolean;
  lang: Language;
  initialRecord: DonationRecord | null;
  submitting: boolean;
  errorText: string | null;
  onClose: () => void;
  onSubmit: (values: {
    donorName: string;
    amount: number;
    date: string;
    category: DonationCategory;
    description: string;
    isApproved: boolean;
  }) => Promise<void>;
}

export function DonationModal({
  open,
  lang,
  initialRecord,
  submitting,
  errorText,
  onClose,
  onSubmit,
}: DonationModalProps) {
  const t = copy[lang];
  const [form, setForm] = useState<DonationFormValues>({
    donorName: '',
    amount: '',
    date: getTodayISO(),
    category: 'online',
    description: '',
    isApproved: true,
  });
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setLocalError(null);
    if (initialRecord) {
      setForm({
        donorName: initialRecord.donorName,
        amount: String(initialRecord.amount),
        date: initialRecord.date,
        category: initialRecord.category,
        description: initialRecord.description,
        isApproved: initialRecord.isApproved,
      });
    } else {
      setForm({
        donorName: '',
        amount: '',
        date: getTodayISO(),
        category: 'online',
        description: '',
        isApproved: true,
      });
    }
  }, [open, initialRecord]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const donorName = form.donorName.trim().slice(0, 100);
    const description = form.description.trim().slice(0, 300);
    const amountRaw = form.amount.trim();
    const amountNum = Number(amountRaw);

    if (!donorName) {
      setLocalError(t.validationDonorName);
      return;
    }
    if (
      !/^\d+$/.test(amountRaw) ||
      !Number.isInteger(amountNum) ||
      amountNum < 1 ||
      amountNum > 10000000
    ) {
      setLocalError(t.validationAmount);
      return;
    }
    if (!DATE_REGEX.test(form.date)) {
      setLocalError(t.validationDate);
      return;
    }

    setLocalError(null);
    await onSubmit({
      donorName,
      amount: amountNum,
      date: form.date,
      category: form.category,
      description,
      isApproved: form.isApproved,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="donation-modal-title"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="w-full max-w-lg max-h-[90dvh] bg-white rounded-2xl border border-[#DCE5DF] shadow-xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#E5EAE7] bg-[#FAFBF9]">
          <h3 id="donation-modal-title" className="font-display text-xl font-semibold text-[#064E3B]">
            {initialRecord ? t.editDonation : t.addDonation}
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#4A5D53] hover:text-[#064E3B] hover:bg-[#ECF3EF] transition-colors cursor-pointer"
            aria-label={t.cancel}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form noValidate onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
            {(localError || errorText) && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
              >
                {localError || errorText}
              </div>
            )}

            <div>
              <label htmlFor="donor-name" className="block text-sm font-medium text-[#111D18] mb-1.5">
                {t.formDonorName} *
              </label>
              <input
                id="donor-name"
                type="text"
                required
                maxLength={100}
                value={form.donorName}
                onChange={(e) => {
                  setLocalError(null);
                  setForm((prev) => ({ ...prev, donorName: e.target.value }));
                }}
                placeholder={t.formDonorNamePlaceholder}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CED9D2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#064E3B] focus:border-[#064E3B]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="donation-amount" className="block text-sm font-medium text-[#111D18] mb-1.5">
                  {t.formAmount} *
                </label>
                <input
                  id="donation-amount"
                  type="number"
                  inputMode="numeric"
                  required
                  min={1}
                  max={10000000}
                  step={1}
                  value={form.amount}
                  onChange={(e) => {
                    setLocalError(null);
                    setForm((prev) => ({ ...prev, amount: e.target.value }));
                  }}
                  placeholder={t.formAmountPlaceholder}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-[#CED9D2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#064E3B] focus:border-[#064E3B]"
                />
              </div>

              <div>
                <label htmlFor="donation-date" className="block text-sm font-medium text-[#111D18] mb-1.5">
                  {t.formDate} *
                </label>
                <input
                  id="donation-date"
                  type="date"
                  required
                  value={form.date}
                  onChange={(e) => {
                    setLocalError(null);
                    setForm((prev) => ({ ...prev, date: e.target.value }));
                  }}
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-[#CED9D2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#064E3B] focus:border-[#064E3B]"
                />
              </div>
            </div>

            <div>
              <span className="block text-sm font-medium text-[#111D18] mb-1.5">
                {t.formCategory} *
              </span>
              <div className="grid grid-cols-2 gap-2 p-1 bg-[#F0F5F2] rounded-lg border border-[#DCE5DF]">
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, category: 'online' }))}
                  className={`min-h-[40px] px-4 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                    form.category === 'online'
                      ? 'bg-[#064E3B] text-white shadow-sm'
                      : 'text-[#4A5D53] hover:text-[#111D18]'
                  }`}
                >
                  {t.categoryOnline}
                </button>
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, category: 'cash' }))}
                  className={`min-h-[40px] px-4 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                    form.category === 'cash'
                      ? 'bg-[#064E3B] text-white shadow-sm'
                      : 'text-[#4A5D53] hover:text-[#111D18]'
                  }`}
                >
                  {t.categoryCash}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="donation-description" className="block text-sm font-medium text-[#111D18] mb-1.5">
                {t.formDescription}
              </label>
              <textarea
                id="donation-description"
                rows={2}
                maxLength={300}
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                placeholder={t.formDescriptionPlaceholder}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CED9D2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#064E3B] focus:border-[#064E3B] resize-none"
              />
            </div>

            <label className="flex items-center gap-3 pt-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={form.isApproved}
                onChange={(e) => setForm((prev) => ({ ...prev, isApproved: e.target.checked }))}
                className="w-4 h-4 rounded border-[#CED9D2] text-[#064E3B] focus:ring-[#064E3B]"
              />
              <span className="text-sm text-[#2C3E35]">{t.formApproved}</span>
            </label>
          </div>

          <div className="shrink-0 flex items-center justify-end gap-3 px-5 sm:px-6 py-4 border-t border-[#E5EAE7] bg-[#FAFBF9]">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="min-h-[44px] px-5 py-2 text-sm font-medium text-[#4A5D53] bg-white border border-[#CED9D2] rounded-lg hover:bg-[#F4F7F5] transition-colors cursor-pointer"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-5 py-2 text-sm font-medium text-white bg-[#064E3B] rounded-lg hover:bg-[#047857] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting ? t.saving : t.saveRecord}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ExpenseModalProps {
  open: boolean;
  lang: Language;
  initialRecord: ExpenseRecord | null;
  submitting: boolean;
  errorText: string | null;
  onClose: () => void;
  onSubmit: (values: {
    recipientName: string;
    amount: number;
    date: string;
    purpose: string;
  }) => Promise<void>;
}

export function ExpenseModal({
  open,
  lang,
  initialRecord,
  submitting,
  errorText,
  onClose,
  onSubmit,
}: ExpenseModalProps) {
  const t = copy[lang];
  const [form, setForm] = useState<ExpenseFormValues>({
    recipientName: '',
    amount: '',
    date: getTodayISO(),
    purpose: '',
  });
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setLocalError(null);
    if (initialRecord) {
      setForm({
        recipientName: initialRecord.recipientName,
        amount: String(initialRecord.amount),
        date: initialRecord.date,
        purpose: initialRecord.purpose,
      });
    } else {
      setForm({
        recipientName: '',
        amount: '',
        date: getTodayISO(),
        purpose: '',
      });
    }
  }, [open, initialRecord]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const recipientName = form.recipientName.trim().slice(0, 100);
    const purpose = form.purpose.trim().slice(0, 300);
    const amountRaw = form.amount.trim();
    const amountNum = Number(amountRaw);

    if (!recipientName) {
      setLocalError(t.validationRecipientName);
      return;
    }
    if (!purpose) {
      setLocalError(t.validationPurpose);
      return;
    }
    if (
      !/^\d+$/.test(amountRaw) ||
      !Number.isInteger(amountNum) ||
      amountNum < 1 ||
      amountNum > 10000000
    ) {
      setLocalError(t.validationAmount);
      return;
    }
    if (!DATE_REGEX.test(form.date)) {
      setLocalError(t.validationDate);
      return;
    }

    setLocalError(null);
    await onSubmit({
      recipientName,
      amount: amountNum,
      date: form.date,
      purpose,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="expense-modal-title"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="w-full max-w-lg max-h-[90dvh] bg-white rounded-2xl border border-[#DCE5DF] shadow-xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#E5EAE7] bg-[#FAFBF9]">
          <h3 id="expense-modal-title" className="font-display text-xl font-semibold text-[#064E3B]">
            {initialRecord ? t.editExpense : t.addExpense}
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#4A5D53] hover:text-[#064E3B] hover:bg-[#ECF3EF] transition-colors cursor-pointer"
            aria-label={t.cancel}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form noValidate onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
            {(localError || errorText) && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
              >
                {localError || errorText}
              </div>
            )}

            <div>
              <label htmlFor="recipient-name" className="block text-sm font-medium text-[#111D18] mb-1.5">
                {t.formRecipientName} *
              </label>
              <input
                id="recipient-name"
                type="text"
                required
                maxLength={100}
                value={form.recipientName}
                onChange={(e) => {
                  setLocalError(null);
                  setForm((prev) => ({ ...prev, recipientName: e.target.value }));
                }}
                placeholder={t.formRecipientNamePlaceholder}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CED9D2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#064E3B] focus:border-[#064E3B]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="expense-amount" className="block text-sm font-medium text-[#111D18] mb-1.5">
                  {t.formAmount} *
                </label>
                <input
                  id="expense-amount"
                  type="number"
                  inputMode="numeric"
                  required
                  min={1}
                  max={10000000}
                  step={1}
                  value={form.amount}
                  onChange={(e) => {
                    setLocalError(null);
                    setForm((prev) => ({ ...prev, amount: e.target.value }));
                  }}
                  placeholder={t.formAmountPlaceholder}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-[#CED9D2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#064E3B] focus:border-[#064E3B]"
                />
              </div>

              <div>
                <label htmlFor="expense-date" className="block text-sm font-medium text-[#111D18] mb-1.5">
                  {t.formDate} *
                </label>
                <input
                  id="expense-date"
                  type="date"
                  required
                  value={form.date}
                  onChange={(e) => {
                    setLocalError(null);
                    setForm((prev) => ({ ...prev, date: e.target.value }));
                  }}
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-[#CED9D2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#064E3B] focus:border-[#064E3B]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="expense-purpose" className="block text-sm font-medium text-[#111D18] mb-1.5">
                {t.formPurpose} *
              </label>
              <textarea
                id="expense-purpose"
                rows={3}
                required
                maxLength={300}
                value={form.purpose}
                onChange={(e) => {
                  setLocalError(null);
                  setForm((prev) => ({ ...prev, purpose: e.target.value }));
                }}
                placeholder={t.formPurposePlaceholder}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CED9D2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#064E3B] focus:border-[#064E3B] resize-none"
              />
            </div>
          </div>

          <div className="shrink-0 flex items-center justify-end gap-3 px-5 sm:px-6 py-4 border-t border-[#E5EAE7] bg-[#FAFBF9]">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="min-h-[44px] px-5 py-2 text-sm font-medium text-[#4A5D53] bg-white border border-[#CED9D2] rounded-lg hover:bg-[#F4F7F5] transition-colors cursor-pointer"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-5 py-2 text-sm font-medium text-white bg-[#064E3B] rounded-lg hover:bg-[#047857] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting ? t.saving : t.saveRecord}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ConfirmDeleteModalProps {
  open: boolean;
  lang: Language;
  bodyText: string;
  deleting: boolean;
  errorText: string | null;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}

export function ConfirmDeleteModal({
  open,
  lang,
  bodyText,
  deleting,
  errorText,
  onCancel,
  onConfirm,
}: ConfirmDeleteModalProps) {
  const t = copy[lang];

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleting) onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, deleting, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
      onClick={() => !deleting && onCancel()}
    >
      <div
        className="w-full max-w-md bg-white rounded-2xl border border-[#DCE5DF] shadow-xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="delete-modal-title" className="font-display text-xl font-semibold text-[#111D18] mb-2">
          {t.deleteConfirmTitle}
        </h3>
        {errorText && (
          <div
            role="alert"
            className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
          >
            {errorText}
          </div>
        )}
        <p className="text-sm text-[#4A5D53] leading-relaxed mb-6">{bodyText}</p>
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="min-h-[44px] px-5 py-2 text-sm font-medium text-[#4A5D53] bg-white border border-[#CED9D2] rounded-lg hover:bg-[#F4F7F5] transition-colors cursor-pointer"
          >
            {t.cancel}
          </button>
          <button
            type="button"
            onClick={() => void onConfirm()}
            disabled={deleting}
            className="min-h-[44px] px-5 py-2 text-sm font-medium text-white bg-red-700 rounded-lg hover:bg-red-800 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {deleting ? t.deleting : t.confirmDelete}
          </button>
        </div>
      </div>
    </div>
  );
}
