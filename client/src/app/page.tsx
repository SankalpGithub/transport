"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { createPortal } from "react-dom";
import {
  ApiError,
  createCommodity,
  createShop,
  createTransaction,
  createVehicle,
  deleteShop,
  deleteCommodity,
  deleteTransaction,
  deleteVehicle,
  getShops,
  getCommodities,
  getTransactions,
  getVehicles,
  updateShop,
  updateCommodity,
  updateTransaction,
  updateVehicle,
} from "@/lib/api";
import type {
  Shop,
  Commodity,
  CommodityInput,
  Transaction,
  TransactionInput,
  Vehicle,
  VehicleInput,
} from "@/lib/api";
import {
  downloadTransactionInvoice,
  downloadTransactionInvoices,
  type TransactionInvoiceRecord,
} from "@/lib/transaction-invoice";
import {
  billRValueFields,
  downloadMonthlyTransactionBill,
  type BillRValueKey,
  type BillRValues,
  type TransactionBillRecord,
} from "@/lib/transaction-bill";

type Section = "transactions" | "shops" | "vehicles" | "commodities";
type Notice = { kind: "success" | "error"; message: string } | null;

type CommodityEntry = { selected: boolean; permit_no: string; quantity: string };

function quantityToHundredths(value: string | number): number {
  const raw = String(value).trim();
  if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(raw)) return 0;
  const [whole, kilograms = ""] = raw.split(".");
  return Number(whole) * 100 + Number(kilograms.padEnd(2, "0"));
}

function formatQuintalQuantity(value: string | number): string {
  const [quintals, kilograms = ""] = String(value).split(".");
  return `${quintals}.${kilograms.padEnd(2, "0").slice(0, 2)}`;
}

function formatHundredths(value: number): string {
  return `${Math.floor(value / 100)}.${String(value % 100).padStart(2, "0")}`;
}

function currentMonth(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function loadRecords(): Promise<[Shop[], Transaction[], Vehicle[], Commodity[]]> {
  return Promise.all([getShops(), getTransactions(), getVehicles(), getCommodities()]);
}

function getLoadErrorMessage(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : "Could not connect to the server. Check that the API is running.";
}

export default function Home() {
  const [section, setSection] = useState<Section>("transactions");
  const [shops, setShops] = useState<Shop[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [commodities, setCommodities] = useState<Commodity[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [shopDialog, setShopDialog] = useState<Shop | "new" | null>(null);
  const [transactionDialog, setTransactionDialog] = useState<
    Transaction | "new" | null
  >(null);
  const [vehicleDialog, setVehicleDialog] = useState<Vehicle | "new" | null>(
    null,
  );
  const [commodityDialog, setCommodityDialog] = useState<Commodity | "new" | null>(
    null,
  );
  const [search, setSearch] = useState("");
  const [invoiceFromDate, setInvoiceFromDate] = useState("");
  const [invoiceToDate, setInvoiceToDate] = useState("");
  const [exportingInvoices, setExportingInvoices] = useState(false);
  const [invoiceRangeDialogOpen, setInvoiceRangeDialogOpen] = useState(false);
  const [billDialogOpen, setBillDialogOpen] = useState(false);
  const [billMonth, setBillMonth] = useState("");
  const [billLocation, setBillLocation] = useState("KARJAT");
  const [billScheme, setBillScheme] = useState("II");
  const [billPhase, setBillPhase] = useState("II");
  const [billRValues, setBillRValues] = useState<BillRValues>({});
  const [exportingBill, setExportingBill] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [shopData, transactionData, vehicleData, commodityData] = await loadRecords();
      setShops(shopData);
      setTransactions(transactionData);
      setVehicles(vehicleData);
      setCommodities(commodityData);
      setNotice((current) => (current?.kind === "error" ? null : current));
      return true;
    } catch (error) {
      setNotice({
        kind: "error",
        message: getLoadErrorMessage(error),
      });
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    loadRecords()
      .then(([shopData, transactionData, vehicleData, commodityData]) => {
        if (!active) return;
        setShops(shopData);
        setTransactions(transactionData);
        setVehicles(vehicleData);
        setCommodities(commodityData);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setNotice({ kind: "error", message: getLoadErrorMessage(error) });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const filteredTransactions = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return transactions;
    return transactions.filter((transaction) => {
      const shop = shops.find((item) => item.id === transaction.shop_id);
      return [
        transaction.gate_pass_no,
        transaction.id,
        transaction.date,
        shop?.name,
        shop?.shop_number,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [search, shops, transactions]);

  const transactionsInInvoiceRange = useMemo(() => {
    if (
      !invoiceFromDate ||
      !invoiceToDate ||
      invoiceFromDate > invoiceToDate
    ) {
      return [];
    }

    return transactions
      .filter(
        (transaction) =>
          transaction.date >= invoiceFromDate &&
          transaction.date <= invoiceToDate,
      )
      .sort(
        (left, right) =>
          left.date.localeCompare(right.date) ||
          left.gate_pass_no - right.gate_pass_no ||
          left.id - right.id,
      );
  }, [invoiceFromDate, invoiceToDate, transactions]);

  const transactionsInBillMonth = useMemo(
    () => transactions.filter((transaction) => transaction.date.startsWith(billMonth)),
    [billMonth, transactions],
  );
  const billPhaseCount = useMemo(() => {
    const counts = new Map<number, number>();
    for (const transaction of transactionsInBillMonth) {
      counts.set(
        transaction.vehicle_id,
        (counts.get(transaction.vehicle_id) ?? 0) + 1,
      );
    }
    return [...counts.values()].reduce(
      (total, count) => total + Math.ceil(count / 20),
      0,
    );
  }, [transactionsInBillMonth]);

  const filteredShops = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return shops;
    return shops.filter((shop) =>
      [shop.shop_number, shop.name, shop.address, shop.id]
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }, [search, shops]);

  const filteredVehicles = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return vehicles;
    return vehicles.filter((vehicle) =>
      [
        vehicle.vehicle_make,
        vehicle.vehicle_number,
        vehicle.driver_name,
        vehicle.driver_sign,
        vehicle.load,
        vehicle.id,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }, [search, vehicles]);

  const filteredCommodities = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return commodities;
    return commodities.filter((commodity) =>
      [commodity.name, commodity.rate_per_kg, commodity.id]
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }, [commodities, search]);

  async function saveShop(
    event: FormEvent<HTMLFormElement>,
    existing: Shop | null,
  ) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const input = {
      shop_number: Number(form.get("shop_number")),
      name: String(form.get("name") ?? "").trim(),
      address: String(form.get("address") ?? "").trim(),
      owner_signature: String(form.get("owner_signature") ?? "").trim() || null,
    };

    setSaving(true);
    try {
      if (existing) await updateShop(existing.id, input);
      else await createShop(input);
      setShopDialog(null);
      setLoading(true);
      if (await refresh()) {
        setNotice({
          kind: "success",
          message: existing ? "Shop updated." : "Shop created.",
        });
      }
    } catch (error) {
      setNotice({ kind: "error", message: getErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  }

  async function saveVehicle(
    event: FormEvent<HTMLFormElement>,
    existing: Vehicle | null,
  ) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const input: VehicleInput = {
      vehicle_make: String(form.get("vehicle_make") ?? "").trim(),
      vehicle_number: String(form.get("vehicle_number") ?? "").trim(),
      driver_name: String(form.get("driver_name") ?? "").trim(),
      driver_sign: String(form.get("driver_sign") ?? "").trim(),
      load: String(form.get("load") ?? "").trim(),
    };

    setSaving(true);
    try {
      if (existing) await updateVehicle(existing.id, input);
      else await createVehicle(input);
      setVehicleDialog(null);
      setLoading(true);
      if (await refresh()) {
        setNotice({
          kind: "success",
          message: existing ? "Vehicle updated." : "Vehicle created.",
        });
      }
    } catch (error) {
      setNotice({ kind: "error", message: getErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  }

  async function saveCommodity(
    event: FormEvent<HTMLFormElement>,
    existing: Commodity | null,
  ) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const input: CommodityInput = {
      name: String(form.get("name") ?? "").trim(),
      rate_per_kg: String(form.get("rate_per_kg") ?? "").trim(),
    };

    setSaving(true);
    try {
      if (existing) await updateCommodity(existing.id, input);
      else await createCommodity(input);
      setCommodityDialog(null);
      setLoading(true);
      if (await refresh()) {
        setNotice({
          kind: "success",
          message: existing ? "Commodity updated." : "Commodity created.",
        });
      }
    } catch (error) {
      setNotice({ kind: "error", message: getErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  }

  async function saveTransaction(
    event: FormEvent<HTMLFormElement>,
    existing: Transaction | null,
  ) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const selectedCommodityIds = form
      .getAll("commodity_ids")
      .map(Number);
    if (!selectedCommodityIds.length) {
      setNotice({
        kind: "error",
        message: "Select at least one commodity for this transaction.",
      });
      return;
    }
    const input: TransactionInput = {
      gate_pass_no: Number(form.get("gate_pass_no")),
      shop_id: Number(form.get("shop_id")),
      aay_wheat_permit_no: 0,
      aay_wheat: "0.00",
      aay_rice_permit_no: 0,
      aay_rice: "0.00",
      phh_wheat_permit_no: 0,
      phh_wheat: "0.00",
      phh_rice_permit_no: 0,
      phh_rice: "0.00",
      sugar_permit_no: 0,
      sugar: "0.00",
      vehicle_id: Number(form.get("vehicle_id")),
      date: String(form.get("date") ?? ""),
      commodities: selectedCommodityIds.map((commodityId) => ({
        commodity_id: commodityId,
        permit_no: Number(form.get(`commodity_${commodityId}_permit`)),
        quantity: String(form.get(`commodity_${commodityId}_quantity`) ?? "").trim(),
      })),
    };

    setSaving(true);
    try {
      if (existing) await updateTransaction(existing.id, input);
      else await createTransaction(input);
      setTransactionDialog(null);
      setLoading(true);
      if (await refresh()) {
        setNotice({
          kind: "success",
          message: existing ? "Transaction updated." : "Transaction created.",
        });
      }
    } catch (error) {
      setNotice({ kind: "error", message: getErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  }

  async function removeShop(shop: Shop) {
    if (!window.confirm(`Delete shop "${shop.name}"?`)) return;
    try {
      await deleteShop(shop.id);
      setLoading(true);
      if (await refresh()) {
        setNotice({ kind: "success", message: "Shop deleted." });
      }
    } catch (error) {
      setNotice({ kind: "error", message: getErrorMessage(error) });
    }
  }

  async function removeVehicle(vehicle: Vehicle) {
    if (
      !window.confirm(
        `Delete vehicle "${vehicle.vehicle_number}" (${vehicle.vehicle_make})?`,
      )
    ) {
      return;
    }
    try {
      await deleteVehicle(vehicle.id);
      setLoading(true);
      if (await refresh()) {
        setNotice({ kind: "success", message: "Vehicle deleted." });
      }
    } catch (error) {
      setNotice({ kind: "error", message: getErrorMessage(error) });
    }
  }

  async function removeCommodity(commodity: Commodity) {
    if (!window.confirm(`Delete commodity "${commodity.name}"?`)) return;
    try {
      await deleteCommodity(commodity.id);
      setLoading(true);
      if (await refresh()) {
        setNotice({ kind: "success", message: "Commodity deleted." });
      }
    } catch (error) {
      setNotice({ kind: "error", message: getErrorMessage(error) });
    }
  }

  async function removeTransaction(transaction: Transaction) {
    if (!window.confirm(`Delete transaction #${transaction.id}?`)) return;
    try {
      await deleteTransaction(transaction.id);
      setLoading(true);
      if (await refresh()) {
        setNotice({ kind: "success", message: "Transaction deleted." });
      }
    } catch (error) {
      setNotice({ kind: "error", message: getErrorMessage(error) });
    }
  }

  async function downloadInvoice(transaction: Transaction) {
    const shop = shops.find((item) => item.id === transaction.shop_id);
    const vehicle = vehicles.find((item) => item.id === transaction.vehicle_id);
    if (!shop || !vehicle) {
      setNotice({
        kind: "error",
        message: "The linked shop or vehicle details are unavailable.",
      });
      return;
    }

    try {
      await downloadTransactionInvoice(transaction, shop, vehicle);
      setNotice({
        kind: "success",
        message: `Invoice for gate pass ${transaction.gate_pass_no} downloaded.`,
      });
    } catch (error) {
      setNotice({ kind: "error", message: getErrorMessage(error) });
    }
  }

  async function downloadInvoicesInRange() {
    if (
      !invoiceFromDate ||
      !invoiceToDate ||
      invoiceFromDate > invoiceToDate
    ) {
      setNotice({
        kind: "error",
        message: "Choose a valid start and end date for the invoice range.",
      });
      return;
    }

    if (!transactionsInInvoiceRange.length) {
      setNotice({
        kind: "error",
        message: "There are no transactions in the selected date range.",
      });
      return;
    }

    const invoices: TransactionInvoiceRecord[] = [];
    for (const transaction of transactionsInInvoiceRange) {
      const shop = shops.find((item) => item.id === transaction.shop_id);
      const vehicle = vehicles.find((item) => item.id === transaction.vehicle_id);
      if (!shop || !vehicle) {
        setNotice({
          kind: "error",
          message: `Transaction #${transaction.id} is missing its linked shop or vehicle details.`,
        });
        return;
      }
      invoices.push({ transaction, shop, vehicle });
    }

    setExportingInvoices(true);
    try {
      await downloadTransactionInvoices(
        invoices,
        `transport-passes-${invoiceFromDate}-to-${invoiceToDate}.pdf`,
      );
      setNotice({
        kind: "success",
        message: `Downloaded ${invoices.length} invoices in one PDF.`,
      });
      setInvoiceRangeDialogOpen(false);
    } catch (error) {
      setNotice({ kind: "error", message: getErrorMessage(error) });
    } finally {
      setExportingInvoices(false);
    }
  }

  async function downloadMonthlyBill() {
    if (!billMonth || !/^\d{4}-\d{2}$/.test(billMonth)) {
      setNotice({ kind: "error", message: "Choose a valid bill month." });
      return;
    }
    if (!transactionsInBillMonth.length) {
      setNotice({
        kind: "error",
        message: "There are no transactions in the selected month.",
      });
      return;
    }

    const records: TransactionBillRecord[] = [];
    for (const transaction of transactionsInBillMonth) {
      const shop = shops.find((item) => item.id === transaction.shop_id);
      const vehicle = vehicles.find((item) => item.id === transaction.vehicle_id);
      if (!shop || !vehicle) {
        setNotice({
          kind: "error",
          message: `Transaction #${transaction.id} is missing its linked shop or vehicle details.`,
        });
        return;
      }
      records.push({ transaction, shop, vehicle });
    }

    setExportingBill(true);
    try {
      const phaseCount = await downloadMonthlyTransactionBill(records, {
        month: billMonth,
        location: billLocation,
        scheme: billScheme,
        phase: billPhase,
        rValues: billRValues,
      });
      setNotice({
        kind: "success",
        message: `Downloaded the Excel bill with ${phaseCount} vehicle phase${phaseCount === 1 ? "" : "s"}.`,
      });
      setBillDialogOpen(false);
    } catch (error) {
      setNotice({ kind: "error", message: getErrorMessage(error) });
    } finally {
      setExportingBill(false);
    }
  }

  const isTransactions = section === "transactions";
  const isShops = section === "shops";
  const isVehicles = section === "vehicles";
  const title = isTransactions
    ? "Transactions"
    : isShops
      ? "Shops"
      : isVehicles
        ? "Vehicles"
        : "Commodities";

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">TB</div>
          <div>
            <strong>Transit Ledger</strong>
            <span>TRANSPORT OPERATIONS</span>
          </div>
        </div>

        <div className="nav-caption">WORKSPACE</div>
        <nav className="main-nav" aria-label="Main navigation">
          <button
            className={isTransactions ? "nav-link active" : "nav-link"}
            onClick={() => {
              setSection("transactions");
              setSearch("");
            }}
          >
            <span className="nav-icon">TX</span>
            <span>Transactions</span>
            <span className="nav-count">{transactions.length}</span>
          </button>
          <button
            className={isShops ? "nav-link active" : "nav-link"}
            onClick={() => {
              setSection("shops");
              setSearch("");
            }}
          >
            <span className="nav-icon">SH</span>
            <span>Shops</span>
            <span className="nav-count">{shops.length}</span>
          </button>
          <button
            className={section === "vehicles" ? "nav-link active" : "nav-link"}
            onClick={() => {
              setSection("vehicles");
              setSearch("");
            }}
          >
            <span className="nav-icon">VH</span>
            <span>Vehicles</span>
            <span className="nav-count">{vehicles.length}</span>
          </button>
          <button
            className={section === "commodities" ? "nav-link active" : "nav-link"}
            onClick={() => {
              setSection("commodities");
              setSearch("");
            }}
          >
            <span className="nav-icon">CM</span>
            <span>Commodities</span>
            <span className="nav-count">{commodities.length}</span>
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <span className="note-dot" />
            <div>
              <strong>Data workspace</strong>
              <span>API-backed shops, vehicles, commodities, and transactions</span>
            </div>
          </div>
          <span className="sidebar-version">TRANSPORT BILLING · 1.0</span>
        </div>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace <span>/</span> <strong>{title}</strong>
          </div>
          <button
            className="refresh-button"
            onClick={() => {
              setLoading(true);
              void refresh();
            }}
          >
            <span aria-hidden="true">↻</span>
            Refresh
          </button>
        </header>

        <div className="page-content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">OPERATIONS / {title.toUpperCase()}</div>
              <h1>{title}</h1>
              <p>
                {isTransactions
                  ? "Manage gate passes, permits, and delivery records."
                  : isShops
                    ? "Keep your shop directory and owner details up to date."
                    : isVehicles
                      ? "Manage registered vehicles and driver details."
                      : "Manage commodities and their per-kilogram rates."}
              </p>
            </div>
            <button
              className="primary-button"
              onClick={() =>
                isTransactions
                  ? setTransactionDialog("new")
                  : isShops
                    ? setShopDialog("new")
                    : isVehicles
                      ? setVehicleDialog("new")
                      : setCommodityDialog("new")
              }
            >
              <span aria-hidden="true">+</span>
              {isTransactions
                ? "New transaction"
                : isShops
                  ? "Add shop"
                  : isVehicles
                    ? "Add vehicle"
                    : "Add commodity"}
            </button>
          </div>

          <div className="stats-grid">
            <StatCard
              label="Total transactions"
              value={transactions.length}
              detail="Recorded in the system"
              accent="blue"
              icon="TX"
            />
            <StatCard
              label="Registered shops"
              value={shops.length}
              detail="Available for dispatch"
              accent="green"
              icon="SH"
            />
            <StatCard
              label="Latest activity"
              value={
                transactions.length
                  ? formatDate(
                      [...transactions].sort((a, b) =>
                        b.date.localeCompare(a.date),
                      )[0]!.date,
                    )
                  : "—"
              }
              detail="Most recent transaction"
              accent="amber"
              icon="DT"
            />
          </div>

          {notice && (
            <div
              className={`notice ${notice.kind}`}
              role={notice.kind === "error" ? "alert" : "status"}
            >
              <span>{notice.kind === "error" ? "!" : "✓"}</span>
              {notice.message}
              {notice.kind === "error" && (
                <button onClick={() => void refresh()}>Retry</button>
              )}
              <button
                className="notice-dismiss"
                aria-label="Dismiss notification"
                onClick={() => setNotice(null)}
              >
                ×
              </button>
            </div>
          )}

          <section className="data-panel">
            <div className="panel-toolbar">
              <div>
                <h2>
                  {isTransactions
                    ? "Recent transactions"
                    : isShops
                      ? "Shop directory"
                      : isVehicles
                        ? "Vehicle directory"
                        : "Commodity directory"}
                </h2>
                <p>
                  {isTransactions
                    ? `${transactions.length} records`
                    : isShops
                      ? `${shops.length} registered locations`
                      : isVehicles
                        ? `${vehicles.length} registered vehicles`
                        : `${commodities.length} registered commodities`}
                </p>
              </div>
              <div className="panel-toolbar-actions">
                <label className="search-box">
                  <span aria-hidden="true">⌕</span>
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={
                      isTransactions
                        ? "Search gate pass or shop..."
                        : isShops
                          ? "Search shops..."
                          : isVehicles
                            ? "Search vehicles..."
                            : "Search commodities..."
                    }
                    aria-label={`Search ${title.toLowerCase()}`}
                  />
                </label>
                {isTransactions && (
                  <>
                    <button
                      className="invoice-range-trigger"
                      type="button"
                      aria-label="Download invoices by date range"
                      title="Download invoices by date range"
                      onClick={() => setInvoiceRangeDialogOpen(true)}
                    >
                      <svg
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                        focusable="false"
                      >
                        <rect x="4" y="5" width="16" height="15" rx="2" />
                        <path d="M8 3v4M16 3v4M4 10h16M8 14h3M8 17h6" />
                      </svg>
                    </button>
                    <button
                      className="invoice-range-trigger bill-export-trigger"
                      type="button"
                      title="Download monthly Excel bill"
                      onClick={() => {
                        if (!billMonth) setBillMonth(currentMonth());
                        setBillDialogOpen(true);
                      }}
                    >
                      <svg
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                        focusable="false"
                      >
                        <path d="M5 3h10l4 4v14H5z" />
                        <path d="M15 3v5h4M8 12l4 6m0-6-4 6m7-5h2m-2 3h2" />
                      </svg>
                      <span>Monthly bill</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {loading ? (
              <div className="empty-state">
                <span className="loading-spinner" />
                <strong>Loading records</strong>
                <p>Connecting to the transport database...</p>
              </div>
            ) : isTransactions ? (
              <TransactionTable
                transactions={filteredTransactions}
                shops={shops}
                vehicles={vehicles}
                commodities={commodities}
                onEdit={setTransactionDialog}
                onDelete={(item) => void removeTransaction(item)}
                onDownload={(item) => void downloadInvoice(item)}
              />
            ) : isShops ? (
              <ShopTable
                shops={filteredShops}
                onEdit={setShopDialog}
                onDelete={(item) => void removeShop(item)}
              />
            ) : isVehicles ? (
              <VehicleTable
                vehicles={filteredVehicles}
                onEdit={setVehicleDialog}
                onDelete={(item) => void removeVehicle(item)}
              />
            ) : (
              <CommodityTable
                commodities={filteredCommodities}
                onEdit={setCommodityDialog}
                onDelete={(item) => void removeCommodity(item)}
              />
            )}
          </section>

          {invoiceRangeDialogOpen && (
            <InvoiceRangeDialog
              fromDate={invoiceFromDate}
              toDate={invoiceToDate}
              invoiceCount={transactionsInInvoiceRange.length}
              saving={exportingInvoices}
              onFromDateChange={setInvoiceFromDate}
              onToDateChange={setInvoiceToDate}
              onClose={() => setInvoiceRangeDialogOpen(false)}
              onSubmit={() => void downloadInvoicesInRange()}
            />
          )}
          {billDialogOpen && (
            <MonthlyBillDialog
              month={billMonth}
              location={billLocation}
              scheme={billScheme}
              phase={billPhase}
              rValues={billRValues}
              transactionCount={transactionsInBillMonth.length}
              phaseCount={billPhaseCount}
              saving={exportingBill}
              onMonthChange={(value) => {
                setBillMonth(value);
                setBillRValues({});
              }}
              onLocationChange={setBillLocation}
              onSchemeChange={setBillScheme}
              onPhaseChange={setBillPhase}
              onRValueChange={(key, value) =>
                setBillRValues((current) => ({ ...current, [key]: value }))
              }
              onClose={() => setBillDialogOpen(false)}
              onSubmit={() => void downloadMonthlyBill()}
            />
          )}

          <footer className="page-footer">
            <span>TRANSPORT BILLING SYSTEM</span>
            <span>Data is saved to your local PostgreSQL database.</span>
          </footer>
        </div>
      </section>

      {shopDialog !== null && (
        <ShopDialog
          key={shopDialog === "new" ? "new-shop" : `shop-${shopDialog.id}`}
          shop={shopDialog === "new" ? null : shopDialog}
          saving={saving}
          onClose={() => setShopDialog(null)}
          onSubmit={saveShop}
        />
      )}
      {vehicleDialog !== null && (
        <VehicleDialog
          key={
            vehicleDialog === "new" ? "new-vehicle" : `vehicle-${vehicleDialog.id}`
          }
          vehicle={vehicleDialog === "new" ? null : vehicleDialog}
          saving={saving}
          onClose={() => setVehicleDialog(null)}
          onSubmit={saveVehicle}
        />
      )}
      {commodityDialog !== null && (
        <CommodityDialog
          key={
            commodityDialog === "new"
              ? "new-commodity"
              : `commodity-${commodityDialog.id}`
          }
          commodity={commodityDialog === "new" ? null : commodityDialog}
          saving={saving}
          onClose={() => setCommodityDialog(null)}
          onSubmit={saveCommodity}
        />
      )}
      {transactionDialog !== null && (
        <TransactionDialog
          key={
            transactionDialog === "new"
              ? "new-transaction"
              : `transaction-${transactionDialog.id}`
          }
          transaction={
            transactionDialog === "new" ? null : transactionDialog
          }
          shops={shops}
          vehicles={vehicles}
          commodities={commodities}
          saving={saving}
          onClose={() => setTransactionDialog(null)}
          onSubmit={saveTransaction}
        />
      )}
    </main>
  );
}

function getErrorMessage(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : "The request failed. Please try again.";
}

function formatDate(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("en", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(date);
}

function StatCard({
  label,
  value,
  detail,
  accent,
  icon,
}: {
  label: string;
  value: string | number;
  detail: string;
  accent: "blue" | "green" | "amber";
  icon: string;
}) {
  return (
    <article className="stat-card">
      <div className={`stat-icon ${accent}`}>{icon}</div>
      <div className="stat-copy">
        <span>{label}</span>
        <strong>{value}</strong>
        <small>{detail}</small>
      </div>
      <span className={`stat-accent ${accent}`} />
    </article>
  );
}

function ShopTable({
  shops,
  onEdit,
  onDelete,
}: {
  shops: Shop[];
  onEdit: (shop: Shop) => void;
  onDelete: (shop: Shop) => void;
}) {
  if (!shops.length) {
    return (
      <EmptyTable
        title="No shops found"
        detail="Add a shop to start linking transactions to a location."
      />
    );
  }

  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>SHOP</th>
            <th>SHOP NO.</th>
            <th>ADDRESS</th>
            <th>OWNER SIGN</th>
            <th className="actions-heading" aria-label="Row actions" />
          </tr>
        </thead>
        <tbody>
          {shops.map((shop) => (
            <tr key={shop.id}>
              <td>
                <div className="entity-cell">
                  <span className="entity-avatar shop-avatar">
                    {shop.name.slice(0, 1).toUpperCase()}
                  </span>
                  <div>
                    <strong>{shop.name}</strong>
                    <small>Record #{shop.id}</small>
                  </div>
                </div>
              </td>
              <td>
                <span className="number-pill">{shop.shop_number}</span>
              </td>
              <td className="muted-cell address-cell">{shop.address}</td>
              <td className="muted-cell signature-cell">
                {shop.owner_signature || "Not provided"}
              </td>
              <td>
                <RowActions
                  onEdit={() => onEdit(shop)}
                  onDelete={() => onDelete(shop)}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function VehicleTable({
  vehicles,
  onEdit,
  onDelete,
}: {
  vehicles: Vehicle[];
  onEdit: (vehicle: Vehicle) => void;
  onDelete: (vehicle: Vehicle) => void;
}) {
  if (!vehicles.length) {
    return (
      <EmptyTable
        title="No vehicles found"
        detail="Add a vehicle to use it on transaction records."
      />
    );
  }

  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>VEHICLE MAKE</th>
            <th>REGISTRATION NUMBER</th>
            <th>DRIVER NAME</th>
            <th>DRIVER SIGNATURE</th>
            <th>LOAD</th>
            <th className="actions-heading" aria-label="Row actions" />
          </tr>
        </thead>
        <tbody>
          {vehicles.map((vehicle) => (
            <tr key={vehicle.id}>
              <td>
                <strong className="table-primary">{vehicle.vehicle_make}</strong>
                <small className="table-sub">Record #{vehicle.id}</small>
              </td>
              <td>
                <span className="vehicle-badge">{vehicle.vehicle_number}</span>
              </td>
              <td className="muted-cell">{vehicle.driver_name || "—"}</td>
              <td className="muted-cell">{vehicle.driver_sign || "—"}</td>
              <td className="muted-cell">{vehicle.load || "—"}</td>
              <td>
                <RowActions
                  onEdit={() => onEdit(vehicle)}
                  onDelete={() => onDelete(vehicle)}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CommodityTable({
  commodities,
  onEdit,
  onDelete,
}: {
  commodities: Commodity[];
  onEdit: (commodity: Commodity) => void;
  onDelete: (commodity: Commodity) => void;
}) {
  if (!commodities.length) {
    return (
      <EmptyTable
        title="No commodities found"
        detail="Add a commodity to include it in transport transactions."
      />
    );
  }

  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>COMMODITY</th>
            <th>RATE PER KG</th>
            <th className="actions-heading" aria-label="Row actions" />
          </tr>
        </thead>
        <tbody>
          {commodities.map((commodity) => (
            <tr key={commodity.id}>
              <td>
                <strong className="table-primary">{commodity.name}</strong>
                <small className="table-sub">Record #{commodity.id}</small>
              </td>
              <td className="muted-cell">
                {Number(commodity.rate_per_kg).toFixed(2)}
              </td>
              <td>
                <RowActions
                  onEdit={() => onEdit(commodity)}
                  onDelete={() => onDelete(commodity)}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TransactionTable({
  transactions,
  shops,
  vehicles,
  commodities,
  onEdit,
  onDelete,
  onDownload,
}: {
  transactions: Transaction[];
  shops: Shop[];
  vehicles: Vehicle[];
  commodities: Commodity[];
  onEdit: (transaction: Transaction) => void;
  onDelete: (transaction: Transaction) => void;
  onDownload: (transaction: Transaction) => void;
}) {
  if (!transactions.length) {
    return (
      <EmptyTable
        title="No transactions found"
        detail="Create a transaction to record a gate pass and its allocations."
      />
    );
  }

  return (
    <div className="transaction-table-scroll">
      <table
        className="transaction-table"
        style={{ minWidth: `${Math.max(1100, 900 + commodities.length * 110)}px` }}
      >
        <thead>
          <tr>
            <th>DATE</th>
            <th>VEHICLE</th>
            <th>GATE PASS</th>
            <th>SHOP NAME</th>
            <th>SHOP ADDRESS</th>
            {commodities.map((commodity) => (
              <th key={commodity.id}>
                {commodity.name}<br />(Q.KG)
              </th>
            ))}
            <th>TOTAL<br />(Q.KG)</th>
            <th className="actions-heading" aria-label="Row actions" />
          </tr>
        </thead>
        <tbody>
          {transactions.map((transaction) => {
            const shop = shops.find((item) => item.id === transaction.shop_id);
            const vehicle = vehicles.find(
              (item) => item.id === transaction.vehicle_id,
            );
            return (
              <tr key={transaction.id}>
                <td className="muted-cell" data-label="Date">
                  {formatDate(transaction.date)}
                </td>
                <td data-label="Vehicle">
                  <span className="vehicle-badge">
                    {vehicle
                      ? String(vehicle.vehicle_number)
                      : `ID ${transaction.vehicle_id}`}
                  </span>
                </td>
                <td data-label="Gate pass">
                  <div className="gate-pass">
                    <strong>GP-{transaction.gate_pass_no}</strong>
                    <small>Record #{transaction.id}</small>
                  </div>
                </td>
                <td className="transaction-shop-name" data-label="Shop name">
                  <strong className="table-primary">
                    {shop?.name ?? `Shop #${transaction.shop_id}`}
                  </strong>
                  <small className="table-sub">
                    {shop ? `No. ${shop.shop_number}` : "Shop"}
                  </small>
                </td>
                <td
                  className="muted-cell transaction-shop-address"
                  data-label="Shop address"
                >
                  {shop?.address ?? "—"}
                </td>
                {commodities.map((commodity) => {
                  const line = transaction.commodities.find(
                    (item) => item.commodity_id === commodity.id,
                  );
                  return (
                    <td
                      className="allocation"
                      data-label={`${commodity.name} (Q.KG)`}
                      key={commodity.id}
                    >
                      {formatQuintalQuantity(line?.quantity ?? "0")}
                    </td>
                  );
                })}
                <td data-label="Total (Q.KG)">
                  <strong className="total-value">
                    {formatQuintalQuantity(transaction.total)}
                  </strong>
                </td>
                <td>
                  <RowActions
                    onEdit={() => onEdit(transaction)}
                    onDelete={() => onDelete(transaction)}
                    onDownload={() => onDownload(transaction)}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function RowActions({
  onEdit,
  onDelete,
  onDownload,
}: {
  onEdit: () => void;
  onDelete: () => void;
  onDownload?: () => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{
    top: number;
    left: number;
  } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    if (!isOpen) return;

    const updatePosition = () => {
      const trigger = triggerRef.current;
      const menu = menuRef.current;
      if (!trigger || !menu) return;

      const triggerRect = trigger.getBoundingClientRect();
      const menuWidth = menu.offsetWidth;
      const menuHeight = menu.offsetHeight;
      const edge = 8;
      const top =
        triggerRect.bottom + menuHeight + 4 <= window.innerHeight - edge
          ? triggerRect.bottom + 4
          : Math.max(edge, triggerRect.top - menuHeight - 4);
      const left = Math.min(
        Math.max(edge, triggerRect.right - menuWidth),
        window.innerWidth - menuWidth - edge,
      );
      setMenuPosition({ top, left });
    };

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const closeOnOutsideClick = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        menuRef.current &&
        !menuRef.current.contains(event.target) &&
        !triggerRef.current?.contains(event.target)
      ) {
        setIsOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  return (
    <div className="row-actions" ref={menuRef}>
      <button
        ref={triggerRef}
        className="action-menu-trigger"
        type="button"
        aria-label="Open row actions"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
      >
        <span className="action-menu-dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </button>
      {isOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            className="row-action-menu"
            role="menu"
            style={{
              position: "fixed",
              zIndex: 1000,
              minWidth: 140,
              right: "auto",
              top: menuPosition?.top ?? 0,
              left: menuPosition?.left ?? 0,
              visibility: menuPosition ? "visible" : "hidden",
            }}
          >
          {onDownload && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setIsOpen(false);
                onDownload();
              }}
            >
              Download PDF
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setIsOpen(false);
              onEdit();
            }}
          >
            Edit
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setIsOpen(false);
              onDelete();
            }}
          >
            Delete
          </button>
          </div>,
          document.body,
        )}
    </div>
  );
}

function EmptyTable({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">--</div>
      <strong>{title}</strong>
      <p>{detail}</p>
    </div>
  );
}

function ShopDialog({
  shop,
  saving,
  onClose,
  onSubmit,
}: {
  shop: Shop | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>, shop: Shop | null) => void;
}) {
  return (
    <DialogFrame
      title={shop ? "Edit shop" : "Add a shop"}
      subtitle="Shop details are used on transaction records."
      onClose={onClose}
    >
      <form
        className="form-stack"
        onSubmit={(event) => onSubmit(event, shop)}
      >
        <FormField label="Shop number" hint="Use a unique numeric shop number.">
          <input
            name="shop_number"
            type="number"
            min="1"
            max="2147483647"
            defaultValue={shop?.shop_number}
            placeholder="e.g. 101"
            required
          />
        </FormField>
        <FormField label="Shop name">
          <input
            name="name"
            defaultValue={shop?.name}
            placeholder="e.g. Green Valley Stores"
            required
          />
        </FormField>
        <FormField label="Address">
          <textarea
            name="address"
            defaultValue={shop?.address}
            placeholder="Street, city, state"
            rows={3}
            required
          />
        </FormField>
        <FormField
          label="Owner signature"
          hint="Optional: enter a file path or a URL."
        >
          <input
            name="owner_signature"
            defaultValue={shop?.owner_signature ?? ""}
            placeholder="https://..."
          />
        </FormField>
        <DialogActions
          saving={saving}
          submitLabel={shop ? "Save changes" : "Create shop"}
          onCancel={onClose}
        />
      </form>
    </DialogFrame>
  );
}

function VehicleDialog({
  vehicle,
  saving,
  onClose,
  onSubmit,
}: {
  vehicle: Vehicle | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>, vehicle: Vehicle | null) => void;
}) {
  return (
    <DialogFrame
      title={vehicle ? "Edit vehicle" : "Add a vehicle"}
      subtitle="Vehicle details are used on transaction records and invoices."
      onClose={onClose}
    >
      <form
        className="form-stack"
        onSubmit={(event) => onSubmit(event, vehicle)}
      >
        <FormField label="Vehicle make">
          <input
            name="vehicle_make"
            defaultValue={vehicle?.vehicle_make}
            placeholder="e.g. Tata"
            required
          />
        </FormField>
        <FormField
          label="Registration number"
          hint="Must be unique, for example MH04HD3312."
        >
          <input
            name="vehicle_number"
            defaultValue={vehicle?.vehicle_number}
            placeholder="e.g. MH04HD3312"
            required
          />
        </FormField>
        <FormField label="Driver name">
          <input
            name="driver_name"
            defaultValue={vehicle?.driver_name}
            placeholder="Optional"
          />
        </FormField>
        <FormField
          label="Driver signature"
          hint="Optional: enter initials, a file path, or a URL."
        >
          <input
            name="driver_sign"
            defaultValue={vehicle?.driver_sign}
            placeholder="Optional"
          />
        </FormField>
        <FormField label="Load">
          <input
            name="load"
            defaultValue={vehicle?.load}
            placeholder="e.g. 0-39"
          />
        </FormField>
        <DialogActions
          saving={saving}
          submitLabel={vehicle ? "Save changes" : "Create vehicle"}
          onCancel={onClose}
        />
      </form>
    </DialogFrame>
  );
}

function CommodityDialog({
  commodity,
  saving,
  onClose,
  onSubmit,
}: {
  commodity: Commodity | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: (
    event: FormEvent<HTMLFormElement>,
    commodity: Commodity | null,
  ) => void;
}) {
  return (
    <DialogFrame
      title={commodity ? "Edit commodity" : "Add a commodity"}
      subtitle="Commodity rates are stored per kilogram."
      onClose={onClose}
    >
      <form
        className="form-stack"
        onSubmit={(event) => onSubmit(event, commodity)}
      >
        <FormField label="Commodity name">
          <input
            name="name"
            defaultValue={commodity?.name}
            placeholder="e.g. AAY Rice"
            required
          />
        </FormField>
        <FormField label="Rate per kg">
          <input
            name="rate_per_kg"
            type="number"
            min="0"
            max="99999999.99"
            step="0.01"
            defaultValue={commodity?.rate_per_kg ?? "0.00"}
            required
          />
        </FormField>
        <DialogActions
          saving={saving}
          submitLabel={commodity ? "Save changes" : "Create commodity"}
          onCancel={onClose}
        />
      </form>
    </DialogFrame>
  );
}

function TransactionDialog({
  transaction,
  shops,
  vehicles,
  commodities,
  saving,
  onClose,
  onSubmit,
}: {
  transaction: Transaction | null;
  shops: Shop[];
  vehicles: Vehicle[];
  commodities: Commodity[];
  saving: boolean;
  onClose: () => void;
  onSubmit: (
    event: FormEvent<HTMLFormElement>,
    transaction: Transaction | null,
  ) => void;
}) {
  const [commodityEntries, setCommodityEntries] = useState<
    Record<number, CommodityEntry>
  >(() =>
    Object.fromEntries(
      commodities.map((commodity) => {
        const existing = transaction?.commodities.find(
          (line) => line.commodity_id === commodity.id,
        );
        return [
          commodity.id,
          {
            selected: Boolean(existing),
            permit_no: existing ? String(existing.permit_no) : "",
            quantity: existing ? String(existing.quantity) : "",
          },
        ];
      }),
    ),
  );
  const calculatedTotal = Object.values(commodityEntries).reduce(
    (sum, entry) =>
      sum +
      (entry.selected ? quantityToHundredths(entry.quantity) : 0),
    0,
  );

  return (
    <DialogFrame
      title={transaction ? "Edit transaction" : "New transaction"}
      subtitle="Select the commodities on this pass, then enter their permits and quantities."
      wide
      onClose={onClose}
    >
      <form
        className="form-stack"
        onSubmit={(event) => onSubmit(event, transaction)}
      >
        <div className="form-grid two-col">
          <FormField label="Gate pass number">
            <input
              name="gate_pass_no"
              type="number"
              defaultValue={transaction?.gate_pass_no}
              min="0"
              required
            />
          </FormField>
          <FormField label="Transaction date">
            <input
              name="date"
              type="date"
              defaultValue={
                transaction?.date ?? new Date().toISOString().slice(0, 10)
              }
              required
            />
          </FormField>
          <FormField label="Shop">
            <select
              name="shop_id"
              defaultValue={transaction?.shop_id ?? ""}
              required
            >
              <option value="" disabled>
                Select a shop
              </option>
              {shops.map((shop) => (
                <option key={shop.id} value={shop.id}>
                  {shop.name} (No. {shop.shop_number})
                </option>
              ))}
            </select>
            {!shops.length && (
              <small className="field-note">
                Add a shop before creating a transaction.
              </small>
            )}
          </FormField>
          <FormField label="Vehicle">
            <select
              name="vehicle_id"
              defaultValue={transaction?.vehicle_id ?? ""}
              required
            >
              <option value="" disabled>
                Select a vehicle
              </option>
              {vehicles.map((vehicle) => (
                <option key={vehicle.id} value={vehicle.id}>
                  {vehicle.vehicle_make} - {String(vehicle.vehicle_number)}
                </option>
              ))}
            </select>
            {!vehicles.length && (
              <small className="field-note">
                Add a vehicle before creating a transaction.
              </small>
            )}
          </FormField>
        </div>

        <div className="form-section-label">Commodities</div>
        {!commodities.length ? (
          <small className="field-note">
            Add a commodity before creating a transaction.
          </small>
        ) : (
          <div className="commodity-list">
            {commodities.map((commodity) => {
              const entry = commodityEntries[commodity.id] ?? {
                selected: false,
                permit_no: "",
                quantity: "",
              };
              return (
                <section className="commodity-option" key={commodity.id}>
                  <div className="commodity-option-heading">
                    <label className="checkbox-field">
                      <input
                        type="checkbox"
                        name="commodity_ids"
                        value={commodity.id}
                        checked={entry.selected}
                        onChange={(event) => {
                          const selected = event.currentTarget.checked;
                          setCommodityEntries((current) => ({
                            ...current,
                            [commodity.id]: {
                              ...(current[commodity.id] ?? {
                                permit_no: "",
                                quantity: "",
                              }),
                              selected,
                            },
                          }));
                        }}
                      />
                      <span>{commodity.name}</span>
                    </label>
                    <small className="field-note">
                      Rate/kg: {Number(commodity.rate_per_kg).toFixed(2)}
                    </small>
                  </div>
                  {entry.selected && (
                    <div className="form-grid two-col commodity-entry-fields">
                      <FormField label="Permit number">
                        <input
                          name={`commodity_${commodity.id}_permit`}
                          type="number"
                          min="0"
                          step="1"
                          value={entry.permit_no}
                          onChange={(event) => {
                            const permitNo = event.currentTarget.value;
                            setCommodityEntries((current) => ({
                              ...current,
                              [commodity.id]: {
                                ...(current[commodity.id] ?? entry),
                                permit_no: permitNo,
                              },
                            }));
                          }}
                          required
                        />
                      </FormField>
                      <FormField
                        label="Quantity (quintals.kg)"
                      >
                        <input
                          name={`commodity_${commodity.id}_quantity`}
                          type="text"
                          inputMode="decimal"
                          pattern="[0-9]{1,10}([.][0-9]{1,2})?"
                          placeholder="e.g. 20.50"
                          value={entry.quantity}
                          onChange={(event) => {
                            const quantity = event.currentTarget.value;
                            setCommodityEntries((current) => ({
                              ...current,
                              [commodity.id]: {
                                ...(current[commodity.id] ?? entry),
                                quantity,
                              },
                            }));
                          }}
                          required
                        />
                      </FormField>
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}

        <div className="computed-total">
          <div>
            <span>Calculated total quantity</span>
            <small>Only selected commodities are included.</small>
          </div>
          <strong>{formatHundredths(calculatedTotal)} quintals</strong>
        </div>

        <DialogActions
          saving={saving}
          submitLabel={transaction ? "Save changes" : "Create transaction"}
          onCancel={onClose}
        />
      </form>
    </DialogFrame>
  );
}

function InvoiceRangeDialog({
  fromDate,
  toDate,
  invoiceCount,
  saving,
  onFromDateChange,
  onToDateChange,
  onClose,
  onSubmit,
}: {
  fromDate: string;
  toDate: string;
  invoiceCount: number;
  saving: boolean;
  onFromDateChange: (value: string) => void;
  onToDateChange: (value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
}) {
  const validRange = Boolean(fromDate && toDate && fromDate <= toDate);

  return (
    <DialogFrame
      title="Download invoices"
      subtitle="Choose an inclusive date range to combine matching invoices into one PDF."
      onClose={onClose}
    >
      <form
        className="form-stack"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <div className="form-grid two-col">
          <FormField label="From date">
            <input
              type="date"
              value={fromDate}
              max={toDate || undefined}
              onChange={(event) => onFromDateChange(event.target.value)}
              required
            />
          </FormField>
          <FormField label="To date">
            <input
              type="date"
              value={toDate}
              min={fromDate || undefined}
              onChange={(event) => onToDateChange(event.target.value)}
              required
            />
          </FormField>
        </div>
        <p className="invoice-range-result" role="status">
          {validRange
            ? `${invoiceCount} transaction${invoiceCount === 1 ? "" : "s"} will be included.`
            : "Select a valid start and end date."}
        </p>
        <DialogActions
          saving={saving}
          savingLabel="Preparing PDF..."
          submitLabel="Download PDF"
          disabled={!validRange || invoiceCount === 0}
          onCancel={onClose}
        />
      </form>
    </DialogFrame>
  );
}

function MonthlyBillDialog({
  month,
  location,
  scheme,
  phase,
  rValues,
  transactionCount,
  phaseCount,
  saving,
  onMonthChange,
  onLocationChange,
  onSchemeChange,
  onPhaseChange,
  onRValueChange,
  onClose,
  onSubmit,
}: {
  month: string;
  location: string;
  scheme: string;
  phase: string;
  rValues: BillRValues;
  transactionCount: number;
  phaseCount: number;
  saving: boolean;
  onMonthChange: (value: string) => void;
  onLocationChange: (value: string) => void;
  onSchemeChange: (value: string) => void;
  onPhaseChange: (value: string) => void;
  onRValueChange: (key: BillRValueKey, value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
}) {
  return (
    <DialogFrame
      title="Download monthly transport bill"
      subtitle="Transactions are grouped by vehicle, sorted by date, and split into phases of up to 20 entries."
      wide
      onClose={onClose}
    >
      <form
        className="form-stack"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <div className="form-grid two-col">
          <FormField label="Bill month">
            <input
              type="month"
              value={month}
              onChange={(event) => onMonthChange(event.target.value)}
              required
            />
          </FormField>
          <FormField label="Location">
            <input
              value={location}
              onChange={(event) => onLocationChange(event.target.value)}
              required
            />
          </FormField>
          <FormField label="Scheme">
            <input
              value={scheme}
              onChange={(event) => onSchemeChange(event.target.value)}
              required
            />
          </FormField>
          <FormField
            label="Starting phase"
            hint="Further phases for a vehicle are numbered automatically."
          >
            <input
              value={phase}
              onChange={(event) => onPhaseChange(event.target.value)}
              required
            />
          </FormField>
        </div>

        <p className="invoice-range-result" role="status">
          {transactionCount
            ? `${transactionCount} transaction${transactionCount === 1 ? "" : "s"} will be included in ${phaseCount} vehicle phase${phaseCount === 1 ? "" : "s"}.`
            : "No transactions are recorded for this month."}
        </p>

        <div className="form-section-label">Actual R values (quintals)</div>
        <p className="field-note">
          Enter the actual monthly values for reconciliation. Leave a field
          blank to keep that difference blank in the workbook.
        </p>
        <div className="form-grid two-col">
          {billRValueFields.map((field) => (
            <FormField key={field.key} label={field.label}>
              <input
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={rValues[field.key] ?? ""}
                onChange={(event) =>
                  onRValueChange(field.key, event.target.value)
                }
                placeholder="Actual R value"
              />
            </FormField>
          ))}
        </div>
        <DialogActions
          saving={saving}
          savingLabel="Preparing Excel file..."
          submitLabel="Download Excel bill"
          disabled={transactionCount === 0 || !location.trim() || !phase.trim()}
          onCancel={onClose}
        />
      </form>
    </DialogFrame>
  );
}

function DialogFrame({
  title,
  subtitle,
  wide = false,
  onClose,
  children,
}: {
  title: string;
  subtitle: string;
  wide?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="dialog-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className={`dialog ${wide ? "wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
      >
        <header className="dialog-header">
          <div>
            <h2 id="dialog-title">{title}</h2>
            <p>{subtitle}</p>
          </div>
          <button
            className="dialog-close"
            onClick={onClose}
            aria-label="Close dialog"
          >
            ×
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}

function FormField({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="form-field">
      <span>{label}</span>
      {children}
      {hint && <small className="field-note">{hint}</small>}
    </label>
  );
}

function DialogActions({
  saving,
  savingLabel,
  submitLabel,
  disabled = false,
  onCancel,
}: {
  saving: boolean;
  savingLabel?: string;
  submitLabel: string;
  disabled?: boolean;
  onCancel: () => void;
}) {
  return (
    <div className="dialog-actions">
      <button
        className="secondary-button"
        type="button"
        onClick={onCancel}
        disabled={saving}
      >
        Cancel
      </button>
      <button
        className="primary-button"
        type="submit"
        disabled={saving || disabled}
      >
        {saving ? savingLabel ?? "Saving..." : submitLabel}
      </button>
    </div>
  );
}
