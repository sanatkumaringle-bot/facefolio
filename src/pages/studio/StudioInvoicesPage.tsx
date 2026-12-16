import React, { useEffect, useMemo, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import {
  CheckCircle2,
  Copy,
  FileDown,
  MessageCircle,
  Plus,
  Receipt,
  Trash2,
} from 'lucide-react';
import { MOCK_EVENTS } from '../../data/mockData';
import {
  MotionCard,
  PageTransition,
  StatusBadge,
  formatInr,
} from '../../components/ui/DesignPrimitives';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { fetchStudioEvents } from '../../services/eventsFirestore';
import {
  buildUpiPaymentLink,
  exportStudioInvoicePdf,
  fetchStudioInvoices,
  saveStudioInvoice,
} from '../../services/studioWorkspace';
import {
  InvoiceItem,
  InvoiceRecord,
  InvoiceStatus,
  WeddingEvent,
} from '../../types';

export const StudioInvoicesPage: React.FC = () => {
  const { user, profile } = useAuth();
  const ownerId = profile?.id || user?.uid || '';
  const studioName = profile?.studioName || 'Atelier Aarav Photography';
  const { showToast } = useToast();

  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [events, setEvents] = useState<WeddingEvent[]>([]);
  const [saving, setSaving] = useState(false);

  // Builder state
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [invoiceNumber, setInvoiceNumber] = useState(
    `FF-2026-${Math.floor(120 + Math.random() * 800)}`
  );
  const [eventId, setEventId] = useState('evt-sharma-wedding');
  const [eventTitle, setEventTitle] = useState('Priya & Rohan — Sharma Wedding');
  const [clientName, setClientName] = useState('Rajesh Sharma');
  const [clientPhone, setClientPhone] = useState('+91 98204 11408');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [isGst, setIsGst] = useState(true);
  const [gstin, setGstin] = useState('27AABCU9603R1ZM');
  const [upiId, setUpiId] = useState('atelieraarav@okicici');
  const [status, setStatus] = useState<InvoiceStatus>('sent');
  const [notes, setNotes] = useState(
    'Thank you for trusting us with your wedding memories.'
  );
  const [items, setItems] = useState<InvoiceItem[]>([
    { label: 'Wedding Candid + Editorial Coverage (3 Days)', qty: 1, rate: 135000 },
    { label: 'Handcrafted Linen Layflat Album (80 Spreads)', qty: 1, rate: 25000 },
  ]);

  useEffect(() => {
    let active = true;
    async function load() {
      const [loadedInvoices, loadedEvents] = await Promise.all([
        fetchStudioInvoices(ownerId),
        ownerId ? fetchStudioEvents(ownerId) : Promise.resolve(MOCK_EVENTS),
      ]);
      if (!active) return;
      setInvoices(loadedInvoices);
      setEvents(loadedEvents.length > 0 ? loadedEvents : MOCK_EVENTS);
    }
    void load();
    return () => {
      active = false;
    };
  }, [ownerId]);

  const subtotal = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + Math.max(0, item.qty) * Math.max(0, item.rate),
        0
      ),
    [items]
  );

  const gstAmount = useMemo(
    () => (isGst ? Math.round(subtotal * 0.18) : 0),
    [isGst, subtotal]
  );

  const grandTotal = subtotal + gstAmount;

  const upiLink = useMemo(
    () =>
      buildUpiPaymentLink({
        upiId,
        studioName,
        amount: grandTotal,
        note: `${invoiceNumber} ${eventTitle}`,
      }),
    [upiId, studioName, grandTotal, invoiceNumber, eventTitle]
  );

  const currentDraftInvoice: InvoiceRecord = {
    id: editingId || invoiceNumber,
    invoiceNumber,
    ownerId,
    eventId,
    eventTitle,
    clientName,
    clientPhone,
    date,
    items,
    subtotal,
    isGst,
    gst: gstAmount,
    gstin: isGst ? gstin : '',
    total: grandTotal,
    upiId,
    upiMethod: 'UPI Payment Link',
    notes,
    status,
  };

  const handleSelectEvent = (selectedId: string) => {
    setEventId(selectedId);
    const found = events.find((e) => e.id === selectedId);
    if (found) {
      setEventTitle(found.title);
      if (found.clientName) setClientName(found.clientName);
      else setEventTitle(found.title);
    }
  };

  const handleAddLineItem = () => {
    setItems((prev) => [
      ...prev,
      { label: 'Additional Coverage / Prints', qty: 1, rate: 15000 },
    ]);
  };

  const handleUpdateLineItem = (
    idx: number,
    patch: Partial<InvoiceItem>
  ) => {
    setItems((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
  };

  const handleRemoveLineItem = (idx: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim()) {
      showToast('Enter client name before saving invoice.', 'error');
      return;
    }
    setSaving(true);
    try {
      const saved = await saveStudioInvoice(ownerId, {
        ...currentDraftInvoice,
        id: editingId,
      });
      setInvoices((prev) => {
        const exists = prev.some((inv) => inv.id === saved.id);
        return exists
          ? prev.map((inv) => (inv.id === saved.id ? saved : inv))
          : [saved, ...prev];
      });
      setEditingId(saved.id);
      showToast(
        `${isGst ? '18% GST Tax Invoice' : 'Non-GST Bill of Supply'} ${saved.invoiceNumber} saved!`,
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to save invoice.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleLoadInvoice = (inv: InvoiceRecord) => {
    setEditingId(inv.id);
    setInvoiceNumber(inv.invoiceNumber || inv.id);
    setEventId(inv.eventId);
    setEventTitle(inv.eventTitle);
    setClientName(inv.clientName);
    setClientPhone(inv.clientPhone || '+91 98204 11408');
    setDate(inv.date);
    setIsGst(inv.isGst ?? inv.gst > 0);
    setGstin(inv.gstin || '27AABCU9603R1ZM');
    setUpiId(inv.upiId || 'atelieraarav@okicici');
    setStatus(inv.status);
    setNotes(inv.notes || '');
    setItems(inv.items);
    showToast(`Loaded ${inv.invoiceNumber || inv.id} into builder`, 'info');
  };

  const handleResetBuilder = () => {
    setEditingId(undefined);
    setInvoiceNumber(`FF-2026-${Math.floor(120 + Math.random() * 800)}`);
    setStatus('sent');
    setItems([{ label: 'Wedding Photography Coverage', qty: 1, rate: 120000 }]);
  };

  const handleCopyUpiLink = async () => {
    try {
      await navigator.clipboard.writeText(upiLink);
      showToast('Copied UPI payment link!', 'success');
    } catch {
      showToast(`UPI ID: ${upiId}`, 'info');
    }
  };

  const whatsappInvoiceHref = useMemo(() => {
    const digits = clientPhone.replace(/\D/g, '');
    const waPhone = digits.length === 10 ? `91${digits}` : digits || '919820411408';
    const text = `Namaste ${clientName}, here is your ${
      isGst ? 'GST Tax Invoice' : 'Invoice'
    } (${invoiceNumber}) for ${eventTitle} — Total: ${formatInr(
      grandTotal
    )}. Pay easily via UPI ID: ${upiId} or link: ${upiLink}`;
    return `https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`;
  }, [clientPhone, clientName, isGst, invoiceNumber, eventTitle, grandTotal, upiId, upiLink]);

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-indigo mb-1">
            Invoices &amp; GST
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface">
            GST &amp; Non-GST Invoice Builder
          </h1>
          <p className="text-sm text-light-on-surface-variant mt-1">
            Create Indian GST (18% CGST+SGST) or Non-GST bills, export PDFs, and share instant UPI payment links.
          </p>
        </div>

        <button
          type="button"
          onClick={handleResetBuilder}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white border border-light-outline-variant text-sm font-semibold text-light-on-surface hover:bg-light-surface-container-low cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 text-brand-indigo stroke-[2]" />
          New Blank Invoice
        </button>
      </div>

      {/* Builder + Live UPI Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Invoice Form */}
        <form
          onSubmit={handleSaveInvoice}
          className="lg:col-span-7 bg-white rounded-[24px] border border-light-outline-variant p-5 sm:p-6 shadow-editorial-sm space-y-5"
        >
          {/* GST vs Non-GST Segmented Switch */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-light-outline-variant">
            <div className="inline-flex p-1 rounded-2xl bg-light-surface-container-low border border-light-outline-variant">
              <button
                type="button"
                onClick={() => setIsGst(true)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  isGst
                    ? 'bg-indigo-gradient text-white shadow-sm'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                GST Invoice (18%)
              </button>
              <button
                type="button"
                onClick={() => setIsGst(false)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  !isGst
                    ? 'bg-indigo-gradient text-white shadow-sm'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                Non-GST Bill
              </button>
            </div>

            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as InvoiceStatus)}
              className="px-3 py-1.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-xs font-semibold text-light-on-surface"
            >
              <option value="draft">Draft</option>
              <option value="sent">Sent</option>
              <option value="paid">Paid</option>
              <option value="overdue">Overdue</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                Invoice Number
              </label>
              <input
                type="text"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm font-mono text-light-on-surface"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                Invoice Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm text-light-on-surface"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                Linked Event
              </label>
              <select
                value={eventId}
                onChange={(e) => handleSelectEvent(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm text-light-on-surface"
              >
                {events.map((evt) => (
                  <option key={evt.id} value={evt.id}>
                    {evt.title}
                  </option>
                ))}
                <option value="custom_event">Custom Shoot / Retainer</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                Client Name
              </label>
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm text-light-on-surface"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                Client WhatsApp
              </label>
              <input
                type="tel"
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm text-light-on-surface"
              />
            </div>
            {isGst ? (
              <div>
                <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                  Studio GSTIN
                </label>
                <input
                  type="text"
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value.toUpperCase())}
                  placeholder="27AABCU9603R1ZM"
                  className="w-full px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm font-mono text-light-on-surface"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                  Studio UPI ID
                </label>
                <input
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm text-light-on-surface"
                />
              </div>
            )}
          </div>

          {isGst && (
            <div>
              <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                Studio UPI ID for Payment Link
              </label>
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm text-light-on-surface"
              />
            </div>
          )}

          {/* Line Items */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-light-on-surface-variant">
                Line Items
              </p>
              <button
                type="button"
                onClick={handleAddLineItem}
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-indigo hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Item
              </button>
            </div>

            <div className="space-y-2">
              {items.map((item, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-center"
                >
                  <input
                    type="text"
                    value={item.label}
                    onChange={(e) =>
                      handleUpdateLineItem(idx, { label: e.target.value })
                    }
                    placeholder="Service description"
                    className="col-span-6 px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-xs sm:text-sm"
                  />
                  <input
                    type="number"
                    min={1}
                    value={item.qty}
                    onChange={(e) =>
                      handleUpdateLineItem(idx, {
                        qty: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="col-span-2 px-2.5 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-xs sm:text-sm text-right tabular-nums"
                  />
                  <input
                    type="number"
                    min={0}
                    value={item.rate}
                    onChange={(e) =>
                      handleUpdateLineItem(idx, {
                        rate: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="col-span-3 px-2.5 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-xs sm:text-sm text-right tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveLineItem(idx)}
                    aria-label="Remove item"
                    disabled={items.length <= 1}
                    className="col-span-1 p-2 rounded-xl text-light-on-surface-variant hover:text-light-error disabled:opacity-35 cursor-pointer flex justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5 text-xs">
              <p className="text-light-on-surface-variant tabular-nums">
                Subtotal: {formatInr(subtotal)}
                {isGst
                  ? ` · CGST 9% (${formatInr(Math.round(gstAmount / 2))}) + SGST 9% (${formatInr(
                      gstAmount - Math.round(gstAmount / 2)
                    )})`
                  : ' · Non-GST (0% Tax)'}
              </p>
              <p className="font-display text-xl font-semibold text-brand-indigo tabular-nums">
                Grand Total: {formatInr(grandTotal)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => exportStudioInvoicePdf(currentDraftInvoice, studioName)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-xs font-semibold text-light-on-surface hover:bg-brand-indigo-tint hover:text-brand-indigo cursor-pointer"
              >
                <FileDown className="w-4 h-4 stroke-[1.75]" />
                Export PDF
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-2xl bg-indigo-gradient text-white text-xs font-semibold shadow-editorial-sm disabled:opacity-60 cursor-pointer"
              >
                <Receipt className="w-4 h-4 stroke-[1.75]" />
                {saving ? 'Saving...' : 'Save Invoice'}
              </button>
            </div>
          </div>
        </form>

        {/* Right: UPI Payment Link & QR Card */}
        <MotionCard className="lg:col-span-5 p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-brand-gold">
                Instant Collection
              </p>
              <h2 className="font-display text-xl font-semibold text-light-on-surface mt-0.5">
                UPI Payment Link &amp; QR
              </h2>
            </div>
            <StatusBadge status={status} />
          </div>

          <div className="p-5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant flex flex-col items-center text-center space-y-3">
            <div className="p-3 bg-white rounded-2xl border border-light-outline-variant shadow-editorial-sm">
              <QRCodeCanvas
                value={upiLink}
                size={150}
                bgColor="#FFFFFF"
                fgColor="#2A2733"
                level="M"
              />
            </div>
            <div>
              <p className="font-display text-2xl font-semibold text-light-on-surface tabular-nums">
                {formatInr(grandTotal)}
              </p>
              <p className="text-xs text-light-on-surface-variant mt-0.5">
                {clientName} · {invoiceNumber}
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="p-3 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-[11px] font-mono text-light-on-surface-variant truncate">
              {upiLink}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleCopyUpiLink}
                className="py-2.5 px-3 rounded-xl bg-brand-indigo-tint text-brand-indigo text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 stroke-[1.75]" />
                Copy UPI Link
              </button>
              <a
                href={whatsappInvoiceHref}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2.5 px-3 rounded-xl bg-success text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-95"
              >
                <MessageCircle className="w-3.5 h-3.5 stroke-[1.75]" />
                Send on WhatsApp
              </a>
            </div>
          </div>
        </MotionCard>
      </div>

      {/* Saved Invoices Ledger */}
      <div className="bg-white rounded-[24px] border border-light-outline-variant p-5 sm:p-6 shadow-editorial-sm space-y-4">
        <h2 className="font-display text-xl font-semibold text-light-on-surface">
          Saved Studio Invoices
        </h2>
        <div className="space-y-3">
          {invoices.map((inv) => {
            const gstApplied = inv.isGst ?? inv.gst > 0;
            return (
              <div
                key={inv.id}
                className="p-4 rounded-2xl bg-light-surface-container-low border border-light-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-xs font-mono font-semibold text-brand-indigo">
                      {inv.invoiceNumber || inv.id}
                    </span>
                    <StatusBadge status={inv.status} />
                    <span className="text-[11px] text-light-on-surface-variant">
                      {gstApplied ? '18% GST' : 'Non-GST'}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-light-on-surface truncate">
                    {inv.eventTitle}
                  </p>
                  <p className="text-xs text-light-on-surface-variant">
                    {inv.clientName} • {inv.date}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <div className="text-left sm:text-right mr-2">
                    <p className="font-display text-xl font-semibold text-light-on-surface tabular-nums">
                      {formatInr(inv.total)}
                    </p>
                    <p className="text-[11px] text-light-on-surface-variant tabular-nums">
                      {gstApplied
                        ? `incl. ${formatInr(inv.gst)} GST`
                        : 'Bill of Supply'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleLoadInvoice(inv)}
                    className="px-3 py-2 rounded-xl bg-white border border-light-outline-variant text-xs font-medium text-light-on-surface hover:border-brand-indigo/40 cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => exportStudioInvoicePdf(inv, studioName)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-brand-indigo-tint text-brand-indigo text-xs font-semibold cursor-pointer"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    PDF
                  </button>
                  {inv.status !== 'paid' && (
                    <button
                      type="button"
                      onClick={async () => {
                        const updated = await saveStudioInvoice(ownerId, {
                          ...inv,
                          status: 'paid',
                        });
                        setInvoices((prev) =>
                          prev.map((row) => (row.id === inv.id ? updated : row))
                        );
                        showToast(`Marked ${inv.invoiceNumber || inv.id} Paid`, 'success');
                      }}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-success/12 text-success text-xs font-semibold cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mark Paid
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </PageTransition>
  );
};
