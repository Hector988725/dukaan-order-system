import React, { useState, useEffect } from "react";
import { brand } from "../lib/brand";
import { TrendingUp, Bell, Package, Receipt, MessageCircle, AlertCircle, Minus, Plus, BookText, X, Trash2, Phone } from "lucide-react";
import { shopLink, thankYouText } from "../lib/shareLinks";
import SyncButton from "./SyncButton";
import { updateOrderStatus, updatePaymentStatus, adjustVariantStock, assignDeliveryBoy, cancelOrder, fetchTodaysKhataCollection, deleteOrder,
  fetchStorePickups, fetchCentralDeliveryAllowed, requestCentralDelivery, cancelCentralDelivery, fetchStoreCentralDeliveries } from "../lib/api";

import { friendlyError } from "../lib/errors";
import PushToggle from "./PushToggle";
import ScrollArrows from "./ScrollArrows";
// Order Status flow (extend hui hai — existing column/values nahi badle,
// bas ek naya intermediate "Ready" status add kiya hai):
// New → Accepted → Preparing (UI mein "Packing" dikhta hai) → Ready →
//   Delivery order: Ready → (delivery boy assign) → Out for Delivery → Delivered
//   Pickup order:   Ready → Delivered (customer khud dukaan se le gaya)
const statusMeta = {
  New: { label: "Naya Order", color: "#B3261E", bg: "#FDECEA" },
  Accepted: { label: "Accepted", color: "#9A6B00", bg: "#FFF4DB" },
  Preparing: { label: "Packing", color: "#9A6B00", bg: "#FFF4DB" },
  Ready: { label: "Ready", color: brand.primary, bg: brand.tint },
  "Out for Delivery": { label: "Out for Delivery", color: brand.primary, bg: brand.tint },
  Delivered: { label: "Delivered", color: brand.primary, bg: brand.tint },
  Cancelled: { label: "Cancelled", color: "#B3261E", bg: "#FDECEA" },
};

// Dashboard "Control Center" pipeline strip ke liye stage order —
// Home screen par turant dikhta hai ki kis stage par kitne orders hain.
const PIPELINE_STAGES = ["New", "Accepted", "Preparing", "Ready", "Out for Delivery", "Delivered"];

// Order-type ke hisaab se next status aur uska label alag hota hai —
// isliye ab yeh function hai, plain object nahi. Pickup, Appointment
// (Salon booking), aur Dine In (Restaurant) — teeno mein delivery boy
// ki zaroorat nahi hoti, seedha "Ready" se "Delivered/Completed" ho
// jaata hai.
function noDeliveryNeeded(order) {
  return order.order_type === "Pickup" || order.order_type === "Appointment" || order.order_type === "Dine In";
}
function getNextStatus(order) {
  const skip = noDeliveryNeeded(order);
  const map = { New: "Accepted", Accepted: "Preparing", Preparing: "Ready", Ready: skip ? "Delivered" : "Out for Delivery", "Out for Delivery": "Delivered", Delivered: null };
  return map[order.status] ?? null;
}
function getNextLabel(order) {
  const skip = noDeliveryNeeded(order);
  const readyLabel = order.order_type === "Appointment" ? "Completed Mark Karein" : order.order_type === "Dine In" ? "Served Mark Karein" : skip ? "Pickup Ho Gaya — Mark Karein" : "Out for Delivery Mark Karein";
  const map = {
    New: "Order Accept karein",
    Accepted: "Packing Shuru Karein",
    Preparing: "Ready Mark Karein",
    Ready: readyLabel,
    "Out for Delivery": "Delivered Mark Karein",
    Delivered: null,
  };
  return map[order.status] ?? null;
}

// Payment Status badge colors (payment_status order_status se alag track hota hai)
const paymentStatusMeta = {
  "Cash on Delivery": { color: "#5C5747", bg: "#F0EEE6" },
  "Pending Verification": { color: "#9A6B00", bg: "#FFF4DB" },
  "Pay at Table": { color: "#9A6B00", bg: "#FFF4DB" },
  "Payment Confirmed": { color: brand.primary, bg: brand.tint },
  "Refunded": { color: "#5C5747", bg: "#F0EEE6" },
};

function isToday(dateStr) {
  const d = new Date(dateStr);
  const now = new Date();
  return d.getDate() === now.getDate() && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
}

const CENTRAL_OPTION = "__central__";

export default function DashboardView({ store, products, orders, deliveryBoys, hasMoreOrders, loadingMoreOrders, onLoadMoreOrders, onRefresh }) {
  const [tab, setTab] = useState("orders");
  const [statusFilter, setStatusFilter] = useState(null);
  const [khataCollection, setKhataCollection] = useState(0);
  // Central Delivery: sirf Super Admin ne allow ki hui dukaanon ko dikhta hai.
  // Migration nahi chali / allow nahi hai => error aata hai => option chhupa rehta hai.
  const [central, setCentral] = useState({ allowed: false, byOrder: {} });
  // Marketplace store: har order mein kis seller se kya uthana hai + ready status
  const [pickups, setPickups] = useState({});
  useEffect(() => {
    if (!store.marketplace_enabled) return undefined;
    let off = false;
    fetchStorePickups(store.id).then((rows) => {
      if (off) return;
      const by = {};
      for (const r of rows) (by[r.order_id] = by[r.order_id] || []).push(r);
      setPickups(by);
    }).catch(() => {});
    return () => { off = true; };
  }, [store.id, store.marketplace_enabled, orders]);

  // "Aaj ka Khata Collection" — orders refresh hote hi yeh bhi dobara
  // fetch ho jaata hai (dono ek doosre se related hain, ek hi refresh
  // cycle mein up-to-date rehte hain).
  useEffect(() => {
    fetchTodaysKhataCollection(store.id).then(setKhataCollection).catch(() => {});
  }, [store.id, orders]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const allowed = await fetchCentralDeliveryAllowed(store.id);
        if (!allowed) { if (!cancelled) setCentral({ allowed: false, byOrder: {} }); return; }
        const rows = await fetchStoreCentralDeliveries(store.id);
        const byOrder = {};
        for (const r of rows) byOrder[r.order_id] = r;
        if (!cancelled) setCentral({ allowed: true, byOrder });
      } catch (e) { if (!cancelled) setCentral({ allowed: false, byOrder: {} }); }
    })();
    return () => { cancelled = true; };
  }, [store.id, orders]);

  const todaysOrders = orders.filter((o) => isToday(o.created_at));
  // Sirf AAJ ke Delivered orders ki sale count hoti hai — pehle yeh
  // galti se saare (kabhi bhi delivered) orders jod deta tha.
  const todaysSales = todaysOrders.filter((o) => o.status === "Delivered").reduce((s, o) => s + Number(o.total), 0);
  const allVariants = products.flatMap((p) => p.variants);
  const lowStock = allVariants.filter((v) => v.stock > 0 && v.stock <= 10).length;
  const outOfStock = allVariants.filter((v) => v.stock === 0).length;

  const pipelineCounts = PIPELINE_STAGES.reduce((acc, s) => {
    acc[s] = todaysOrders.filter((o) => o.status === s).length;
    return acc;
  }, {});

  const visibleOrders = statusFilter ? orders.filter((o) => o.status === statusFilter) : orders;

  const handleAdvance = async (order) => {
    const next = getNextStatus(order);
    if (!next) return;
    // Delivery order ko "Out for Delivery" mark karne se pehle delivery
    // boy assign hona zaroori hai — warna customer ko pata hi nahi
    // chalega kaun saaman le kar aa raha hai. Pickup/Appointment/Dine In
    // mein yeh step hai hi nahi, isliye unpe yeh check lagu nahi hota.
    const centralRow = central.byOrder[order.id];
    if (order.status === "Ready" && !noDeliveryNeeded(order) && !order.delivery_boy_id) {
      if (!centralRow) {
        alert("First choose who will deliver (your delivery boy or a central rider), then mark Out for Delivery.");
        return;
      }
      if (centralRow.status === "REQUESTED") {
        alert("No central rider has accepted this order yet. Please wait for a rider to accept.");
        return;
      }
    }
    try {
      await updateOrderStatus(order.id, next);
      onRefresh();
    } catch (e) {
      alert("Status update nahi ho paaya: " + friendlyError(e));
    }
  };

  const handleAssignDeliveryBoy = async (order, deliveryBoyId) => {
    try {
      const centralRow = central.byOrder[order.id];
      if (deliveryBoyId === CENTRAL_OPTION) {
        await requestCentralDelivery(order.id);
      } else if (!deliveryBoyId && centralRow && centralRow.status === "REQUESTED") {
        await cancelCentralDelivery(order.id);
      } else {
        await assignDeliveryBoy(order.id, deliveryBoyId || null);
      }
      onRefresh();
    } catch (e) {
      alert("Delivery boy assign nahi ho paaya: " + friendlyError(e));
    }
  };

  // Cancel: stock wapas aata hai, customer ko "Order cancelled" notification jaati hai
  const handleCancelOrder = async (order) => {
    try {
      await cancelOrder(order.id);
      onRefresh();
    } catch (e) {
      alert("Could not cancel the order: " + friendlyError(e));
    }
  };

  const handleDeleteOrder = async (order) => {
    try {
      await deleteOrder(order.id);
      onRefresh();
    } catch (e) {
      alert("Order delete nahi ho paaya: " + friendlyError(e));
    }
  };

  // Dukaandar apne UPI app mein payment manually verify karke ye dabata hai —
  // ye sirf payment_status badalta hai, order_status ko bilkul touch nahi karta.
  const handlePaymentConfirm = async (order) => {
    try {
      await updatePaymentStatus(order.id, "Payment Confirmed");
      onRefresh();
    } catch (e) {
      alert("Payment confirm nahi ho paaya: " + friendlyError(e));
    }
  };

  // Cancel hue UPI order ka paisa customer ko wapas kar diya -> "Refunded" mark
  const handleRefunded = async (order) => {
    try {
      await updatePaymentStatus(order.id, "Refunded");
      onRefresh();
    } catch (e) {
      alert("Refund mark nahi ho paaya: " + friendlyError(e));
    }
  };

  const handleStockChange = async (variant, delta) => {
    try {
      await adjustVariantStock(variant.id, delta);
      onRefresh();
    } catch (e) {
      alert("Stock update nahi ho paaya: " + friendlyError(e));
    }
  };

  return (
    <div style={{ maxWidth: "900px", margin: "0 auto" }}>
      <div style={{ padding: "12px 18px 0" }}><PushToggle role="owner" compact /></div>
      {/* Hero numbers — sabse zaroori 2 cheezein, sabse bada/prominent */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", padding: "16px 18px 0" }}>
        <HeroCard icon={<TrendingUp size={18} />} label="Aaj ki Sale" value={`₹${todaysSales.toLocaleString("en-IN")}`} accent={brand.primary} />
        <HeroCard icon={<BookText size={18} />} label="Aaj ka Khata Collection" value={`₹${khataCollection.toLocaleString("en-IN")}`} accent="#9A6B00" />
      </div>

      {/* Order pipeline strip — "Control Center" ka core: ek nazar mein
          pata chal jaaye har stage par kitne (AAJ ke) orders hain. Tap
          karke us stage ke orders (sab dates ke) filter ho jaate hain
          neeche ki list mein — dobara tap karke filter hat jaata hai. */}
      <div style={{ padding: "12px 18px 0" }}>
        <div style={{ fontSize: "11px", fontWeight: 700, color: "#8B8576", marginBottom: "6px", textTransform: "uppercase", letterSpacing: "0.03em" }}>Aaj ke Orders — Stage Se Dekhein</div>
        <ScrollArrows style={{ gap: "8px", paddingBottom: "4px" }}>
          {PIPELINE_STAGES.map((stage) => {
            const meta = statusMeta[stage];
            const count = pipelineCounts[stage];
            const active = statusFilter === stage;
            return (
              <button
                key={stage}
                onClick={() => setStatusFilter(active ? null : stage)}
                className="ddemo-btn"
                style={{
                  flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: "2px",
                  padding: "9px 14px", borderRadius: "11px", cursor: "pointer", minWidth: "72px",
                  border: active ? `1.5px solid ${meta.color}` : "1px solid #E3DECF",
                  background: active ? meta.bg : "white",
                }}
              >
                <span style={{ fontSize: "17px", fontWeight: 800, color: meta.color, fontFamily: "'Fraunces', serif" }}>{count}</span>
                <span style={{ fontSize: "10px", fontWeight: 600, color: "#5C5747", whiteSpace: "nowrap" }}>{meta.label}</span>
              </button>
            );
          })}
        </ScrollArrows>
      </div>

      {(lowStock + outOfStock) > 0 && (
        <div style={{ margin: "12px 18px 0", background: "#FDECEA", border: "1px solid #F3C6C1", borderRadius: "10px", padding: "9px 13px", display: "flex", alignItems: "center", gap: "8px" }}>
          <AlertCircle size={14} color="#B3261E" />
          <span style={{ fontSize: "11.5px", color: "#B3261E", fontWeight: 600 }}>{lowStock + outOfStock} product{lowStock + outOfStock > 1 ? "s" : ""} ka stock kam/khatam hai — "Products & Stock" tab dekhein</span>
        </div>
      )}

      <div style={{ display: "flex", gap: "3px", padding: "16px 18px 0" }}>
        {[{ id: "orders", label: "Orders", icon: <Receipt size={14} /> }, { id: "products", label: "Products & Stock", icon: <Package size={14} /> }].map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className="ddemo-btn" style={{
            display: "flex", alignItems: "center", gap: "6px", padding: "9px 15px", fontSize: "12.5px", fontWeight: 700,
            border: "none", cursor: "pointer", borderRadius: "9px 9px 0 0",
            color: tab === t.id ? brand.primary : "#8B8576",
            background: tab === t.id ? "#EFE9D8" : "transparent",
          }}>
            {t.icon} {t.label}
          </button>
        ))}
      </div>
      <div style={{ borderBottom: "1px solid #E3DECF", padding: "0 18px" }} />

      <div style={{ padding: "14px 18px 18px" }}>
        {tab === "orders" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ display: "flex", justifyContent: "flex-end" }}><SyncButton onSync={async () => { await onRefresh(); }} label="Sync orders" /></div>
            {statusFilter && (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "#F0EEE6", borderRadius: "9px", padding: "8px 12px" }}>
                <span style={{ fontSize: "11.5px", fontWeight: 600, color: "#5C5747" }}>Filter: <b>{statusMeta[statusFilter]?.label}</b> ({visibleOrders.length})</span>
                <button onClick={() => setStatusFilter(null)} style={{ border: "none", background: "transparent", cursor: "pointer", color: "#5C5747", display: "flex", alignItems: "center", gap: "3px", fontSize: "11px", fontWeight: 700 }}>
                  <X size={12} /> Hatayein
                </button>
              </div>
            )}
            {visibleOrders.length === 0 && <EmptyState text={statusFilter ? "Is stage mein koi order nahi hai." : "Abhi koi order nahi aaya hai."} />}
            {visibleOrders.map((o) => (
              <OrderCard
                key={o.id}
                order={o}
                store={store}
                deliveryBoys={deliveryBoys || []}
                centralAllowed={central.allowed}
                centralRow={central.byOrder[o.id]}
                pickups={pickups[o.id]}
                onAdvance={() => handleAdvance(o)}
                onPaymentConfirm={() => handlePaymentConfirm(o)}
                onRefunded={() => handleRefunded(o)}
                onAssignDeliveryBoy={(id) => handleAssignDeliveryBoy(o, id)}
                onDelete={() => handleDeleteOrder(o)}
                onCancel={() => handleCancelOrder(o)}
              />
            ))}
            {/* Purane orders history mahino/saalon lambi ho sakti hai — sab
                ek saath load karne ke bajaye, zaroorat padne par hi agli
                50 laate hain (dashboard hamesha fast rehta hai). Filter
                laga ho to yeh button nahi dikhta — filter sirf already
                load ki hui orders par kaam karta hai. */}
            {!statusFilter && hasMoreOrders && (
              <button
                onClick={onLoadMoreOrders}
                disabled={loadingMoreOrders}
                className="ddemo-btn"
                style={{ width: "100%", background: "white", border: "1px solid #E3DECF", color: "#5C5747", borderRadius: "10px", padding: "11px 0", fontSize: "12.5px", fontWeight: 700, cursor: loadingMoreOrders ? "default" : "pointer" }}
              >
                {loadingMoreOrders ? "Load ho raha hai..." : "Purane Orders Dekhein"}
              </button>
            )}
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {products.map((p) => (
              <ProductVariantsCard key={p.id} product={p} onChange={handleStockChange} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function EmptyState({ text }) {
  return (
    <div style={{ textAlign: "center", padding: "48px 20px", color: "#8B8576" }}>
      <div style={{ fontSize: "30px", marginBottom: "8px" }}>🧾</div>
      <div style={{ fontSize: "13px" }}>{text}</div>
    </div>
  );
}

function HeroCard({ icon, label, value, accent }) {
  return (
    <div className="ddemo-card" style={{ background: "white", border: "1px solid #E3DECF", borderRadius: "14px", padding: "16px 16px 14px", position: "relative", overflow: "hidden" }}>
      <div style={{ position: "absolute", top: -14, right: -14, width: 60, height: 60, borderRadius: "50%", background: accent, opacity: 0.08 }} />
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "center", width: "30px", height: "30px", borderRadius: "9px",
        background: `${accent}18`, color: accent, marginBottom: "10px",
      }}>
        {icon}
      </div>
      <div style={{ fontSize: "10.5px", fontWeight: 700, color: "#8B8576", marginBottom: "3px" }}>{label}</div>
      <div style={{ fontSize: "22px", fontWeight: 800, color: "#1A1A1A", fontFamily: "'Fraunces', serif" }}>{value}</div>
    </div>
  );
}

function StatCard({ icon, label, value, highlight }) {
  return (
    <div className="ddemo-card" style={{ background: highlight ? "#FDECEA" : "white", border: `1px solid ${highlight ? "#F3C6C1" : "#E3DECF"}`, borderRadius: "12px", padding: "12px 13px" }}>
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "center", width: "26px", height: "26px", borderRadius: "8px",
        background: highlight ? "#F3C6C1" : "#EFE9D8", color: highlight ? "#B3261E" : brand.primary, marginBottom: "8px",
      }}>
        {icon}
      </div>
      <div style={{ fontSize: "10.5px", fontWeight: 600, color: highlight ? "#B3261E" : "#8B8576", marginBottom: "2px" }}>{label}</div>
      <div style={{ fontSize: "19px", fontWeight: 800, color: highlight ? "#B3261E" : "#1A1A1A", fontFamily: "'Fraunces', serif" }}>{value}</div>
    </div>
  );
}

// Marketplace order: kis seller se kya uthana hai, aur seller ne "ready" dabaya ya nahi
function PickupBlock({ rows }) {
  const ready = rows.filter((r) => r.ready_at).length;
  return (
    <div style={{ width: "100%", background: "#FFF9EC", border: "1px solid #F0DFA8", borderRadius: "10px", padding: "9px 11px", marginTop: "4px" }}>
      <div style={{ fontSize: "11.5px", fontWeight: 800, color: "#6B5410", marginBottom: "5px" }}>🛍️ Pick up from sellers · {ready}/{rows.length} ready</div>
      {rows.map((r) => (
        <div key={r.seller_id} style={{ fontSize: "12px", padding: "4px 0", borderTop: "1px dashed #EBDDAF" }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: "8px", fontWeight: 700 }}>
            <span>{r.shop_name}</span>
            <span style={{ color: r.ready_at ? "#1B4332" : "#B26A00" }}>{r.ready_at ? "✓ Ready" : "⏳ Packing"}</span>
          </div>
          <div style={{ color: "#5C5747" }}>{(r.items || []).map((it) => `${it.name}${it.variant && it.variant !== "Standard" ? " (" + it.variant + ")" : ""} × ${it.qty}`).join(", ")}</div>
          {(r.address || r.phone) && <div style={{ color: "#8B8576", fontSize: "11px" }}>{r.address ? r.address + " · " : ""}<a href={`tel:${r.phone}`} style={{ color: "#8B8576" }}>{r.phone}</a></div>}
        </div>
      ))}
    </div>
  );
}

function OrderCard({ order, store, deliveryBoys, centralAllowed, centralRow, pickups, onAdvance, onPaymentConfirm, onRefunded, onAssignDeliveryBoy, onDelete, onCancel }) {
  const meta = statusMeta[order.status] || statusMeta.New;
  const payMeta = paymentStatusMeta[order.payment_status] || paymentStatusMeta["Cash on Delivery"];
  const needsRefund = order.status === "Cancelled" && order.payment_method === "UPI" && ["Payment Confirmed", "Pending Verification"].includes(order.payment_status);
  const needsPaymentVerification = order.status !== "Cancelled" && order.payment_method === "UPI" && order.payment_status === "Pending Verification";
  const isPickup = order.order_type === "Pickup";
  const isAppointment = order.order_type === "Appointment";
  const isDineIn = order.order_type === "Dine In";
  const nextLabel = getNextLabel(order);

  const isNew = order.status === "New";
  // Restaurant: table par baithe customer ka bill baad mein milta hai — dukaandar paisa
  // lekar "Payment mil gaya" dabata hai.
  const needsTablePayment = isDineIn && order.payment_status === "Pay at Table";

  // Packing checklist — dukaandar order pack karte waqt har item tick
  // kar sakta hai, phir usi ticked list ka ek chhota bill/invoice bana
  // ke (dukaan ke naam ke saath) seedha customer ko WhatsApp par bhej
  // sakta hai, delivery ke baad. Yeh sirf is card ke andar local state
  // hai (DB mein save nahi hota) — packing ke waqt istemaal ke liye
  // kaafi hai.
  const [showChecklist, setShowChecklist] = useState(false);
  const [checklist, setChecklist] = useState(() => order.items.map(() => false));
  const toggleChecklistItem = (idx) => setChecklist((c) => c.map((v, i) => (i === idx ? !v : v)));
  const checkedCount = checklist.filter(Boolean).length;

  // Thank-you message: naam, total, bachat (agar MRP ho) aur dukaan/app ka link
  const shopUrl = store.slug && typeof window !== "undefined" ? shopLink(window.location.origin, store.slug) : "";
  const thanksText = encodeURIComponent(thankYouText({ storeName: store.name, order, shopUrl, delivered: order.status === "Delivered" }));
  // Plain WhatsApp button: har status par naam + order ke saath likha hua message
  const statusLine = { New: "has been received", Accepted: "has been accepted", Preparing: "is being prepared", Ready: "is ready", "Out for Delivery": "is out for delivery", Cancelled: "has been cancelled" }[order.status] || "update";
  const chatText = encodeURIComponent(order.status === "Delivered" ? thankYouText({ storeName: store.name, order, shopUrl, delivered: true }) : `${String(order.customer_name || "").trim().split(/\s+/)[0] ? "Hello " + String(order.customer_name).trim().split(/\s+/)[0] + "," : "Hello,"}\nYour order ${order.order_number} ${statusLine}.\n- ${store.name}`);
  const sendBillOnWhatsapp = () => {
    window.open(`https://wa.me/91${order.customer_phone}?text=${thanksText}`, "_blank");
  };

  // Delivery order jab "Ready" ho jaaye, tabhi delivery boy assign karne
  // ka option dikhta hai (Pickup orders ko delivery boy ki zaroorat nahi).
  const showAssignDeliveryBoy = !isPickup && !isAppointment && !isDineIn && ["Accepted", "Preparing", "Ready"].includes(order.status);
  const assignedBoy = order.delivery_boy_id ? (deliveryBoys || []).find((b) => b.id === order.delivery_boy_id) : null;
  // Delivery boy / central rider assign hai: status woh khud badlata hai (Out for Delivery, Delivered).
  // Dukaandar ka button yahan chhupa dete hain, taaki galti se customer ko "nikal gaya/pahunch gaya" na dikhe.
  const activeCentral = centralRow && !["REASSIGNED", "REQUESTED", "CANCELLED"].includes(centralRow.status);
  const riderHandles = !noDeliveryNeeded(order) && ["Ready", "Out for Delivery"].includes(order.status) && !!(assignedBoy || activeCentral);
  const riderName = assignedBoy ? assignedBoy.name : (centralRow && centralRow.rider_name) || "The rider";

  const handleDelete = () => {
    if (!confirm(`Order ${order.order_number} (${order.customer_name}) delete karein? Yeh wapas nahi hoga.`)) return;
    onDelete();
  };

  return (
    <div className="ddemo-card" style={{
      background: isNew ? "#FFFBF6" : "white",
      border: "1px solid #E3DECF", borderLeft: `5px solid ${meta.color}`,
      borderRadius: "13px", padding: "14px 15px 13px",
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "9px" }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: "14.5px", fontFamily: "'Fraunces', serif" }}>{order.customer_name}</div>
          <div style={{ fontSize: "11px", color: "#8B8576", marginTop: "2px" }}>{order.order_number} · {new Date(order.created_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</div>
        </div>
        <div style={{ textAlign: "right", position: "relative" }}>
          <button onClick={handleDelete} title="Order Delete Karein" style={{ position: "absolute", top: -6, right: -4, border: "none", background: "transparent", cursor: "pointer", color: "#B7AF9B", padding: "4px" }}>
            <Trash2 size={13} />
          </button>
          <span style={{ background: meta.bg, color: meta.color, fontSize: "10.5px", fontWeight: 700, padding: "4px 9px", borderRadius: "999px", whiteSpace: "nowrap", marginTop: "12px", display: "inline-block" }}>{meta.label}</span>
          <div style={{ fontWeight: 800, fontSize: "15px", color: "#1A1A1A", fontFamily: "'Fraunces', serif", marginTop: "5px" }}>₹{order.total}</div>
          {order.delivery_fee > 0 && (
            <div style={{ fontSize: "10px", color: "#8B8576" }}>(includes ₹{order.delivery_fee} delivery)</div>
          )}
          {order.taxable_amount != null && (Number(order.cgst_amount) + Number(order.sgst_amount) + Number(order.igst_amount)) > 0 && (
            <div style={{ fontSize: "10px", color: "#8B8576" }}>
              (Taxable ₹{order.taxable_amount} + {Number(order.igst_amount) > 0 ? `IGST ₹${order.igst_amount}` : `CGST ₹${order.cgst_amount} + SGST ₹${order.sgst_amount}`})
            </div>
          )}
        </div>
      </div>

      <div style={{ fontSize: "12px", color: "#5C5747", marginBottom: "6px", lineHeight: 1.5 }}>
        {order.items.map((it, i) => (
          <span key={i}>{it.name}{it.variant ? ` (${it.variant})` : ""} – {it.qty}{it.unit}{i < order.items.length - 1 ? ", " : ""}</span>
        ))}
      </div>

      <button
        onClick={() => setShowChecklist((s) => !s)}
        style={{ border: "none", background: "transparent", color: brand.primary, fontSize: "11px", fontWeight: 700, cursor: "pointer", padding: 0, marginBottom: "8px" }}
      >
        📋 {showChecklist ? "Checklist band karein" : `Packing Checklist${checkedCount > 0 ? ` (${checkedCount}/${checklist.length} tick)` : ""}`}
      </button>

      {showChecklist && (
        <div style={{ background: "#F7F5F0", borderRadius: "9px", padding: "6px 10px", marginBottom: "10px" }}>
          {order.items.map((it, i) => (
            <label key={i} style={{ display: "flex", alignItems: "center", gap: "9px", fontSize: "12px", padding: "5px 0", cursor: "pointer" }}>
              <input type="checkbox" checked={checklist[i] || false} onChange={() => toggleChecklistItem(i)} style={{ width: 15, height: 15, flexShrink: 0 }} />
              <span style={{ textDecoration: checklist[i] ? "line-through" : "none", color: checklist[i] ? "#8B8576" : "#1A1A1A" }}>
                {it.name}{it.variant ? ` (${it.variant})` : ""} – {it.qty}{it.unit}
              </span>
            </label>
          ))}
          <button onClick={sendBillOnWhatsapp} className="ddemo-btn" style={{ marginTop: "6px", width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px", background: "#178C42", color: "white", border: "none", fontSize: "12px", fontWeight: 700, borderRadius: "8px", padding: "9px 0", cursor: "pointer" }}>
            <Receipt size={14} /> Bill WhatsApp Karein
          </button>
        </div>
      )}

      {/* Pickup/Delivery/Dine In badge — customer ne checkout par jo
          chuna tha. Appointment (Salon/Beauty Parlour) ke liye date/time
          dikhta hai, address/pickup badge ki jagah. */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "6px" }}>
        {isAppointment ? (
          <>
            <InfoPill label="Type" value="Appointment" color="#5B2A5E" bg="#F3E6F0" />
            {order.booking_date && <InfoPill label="Date" value={new Date(order.booking_date).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} color="#5B2A5E" bg="#F3E6F0" />}
            {order.booking_slot && <InfoPill label="Time" value={order.booking_slot} color="#5B2A5E" bg="#F3E6F0" />}
          </>
        ) : isDineIn ? (
          <>
            <InfoPill label="Type" value="Dine In" color="#8A1F1F" bg="#FBE9E7" />
            {order.landmark && <InfoPill label="Table" value={order.landmark} color="#8A1F1F" bg="#FBE9E7" />}
          </>
        ) : (
          <InfoPill label="Type" value={isPickup ? "Pickup se Milega" : "Delivery"} color={isPickup ? "#9A6B00" : brand.primary} bg={isPickup ? "#FFF4DB" : brand.tint} />
        )}
        {centralRow && centralRow.status !== "REASSIGNED" && (
          <InfoPill label="Central Delivery" value={centralRow.status === "REQUESTED" ? "Rider ka intezaar" : centralRow.status === "DELIVERED" ? `Delivered by ${centralRow.rider_name || "rider"}` : `${centralRow.rider_name || "Rider"} · ${String(centralRow.status).replace(/_/g, " ").toLowerCase()}`} color="#1F5FA8" bg="#E4EEF9" />
        )}
        {pickups && pickups.length > 0 && order.status !== "Delivered" && order.status !== "Cancelled" && <PickupBlock rows={pickups} />}
        {assignedBoy && <InfoPill label="Delivery" value={order.status === "Delivered" ? `Delivered by ${assignedBoy.name}` : order.status === "Out for Delivery" ? `Out for Delivery · ${assignedBoy.name}` : `Assigned to ${assignedBoy.name}`} color={brand.primary} bg={brand.tint} />}
      </div>

      {!isPickup && !isAppointment && !isDineIn && (
        <div style={{ fontSize: "11.5px", color: "#8B8576", marginBottom: "10px" }}>
          📍 {order.address}{order.landmark && String(order.landmark).trim().toLowerCase() !== String(order.address || "").trim().toLowerCase() ? ` (${order.landmark})` : ""} – {order.pincode}
        </div>
      )}

      {/* Payment mode + status ek pill mein combine, Order Status upar badge mein already dikh raha hai — dohrana nahi */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "12px" }}>
        <InfoPill label={order.payment_method} value={order.payment_status} color={payMeta.color} bg={payMeta.bg} />
      </div>

      {showAssignDeliveryBoy && (
        <div style={{ marginBottom: "10px" }}>
          <div style={{ fontSize: "11px", fontWeight: 700, color: "#5C5747", marginBottom: "5px" }}>Who will deliver?</div>
          <select
            value={centralRow && centralRow.status !== "REASSIGNED" && centralRow.status !== "DELIVERED" ? CENTRAL_OPTION : (order.delivery_boy_id || "")}
            onChange={(e) => onAssignDeliveryBoy(e.target.value || null)}
            style={{ width: "100%", border: "1px solid #E3DECF", borderRadius: "8px", padding: "9px 10px", fontSize: "12.5px", fontFamily: "inherit", background: "white" }}
          >
            <option value="">Select…</option>
            {centralAllowed && <option value={CENTRAL_OPTION}>🚚 Central rider (we send a rider)</option>}
            {(deliveryBoys || []).filter((b) => b.is_active).map((b) => (
              <option key={b.id} value={b.id}>🏍️ My boy: {b.name} ({b.phone})</option>
            ))}
          </select>
          {centralRow && centralRow.status === "REQUESTED" && (
            <div style={{ fontSize: "11px", color: "#9A6B00", marginTop: "4px" }}>⏳ Waiting for a central rider to accept. You can switch to your own boy anytime before pickup.</div>
          )}
          {(deliveryBoys || []).filter((b) => b.is_active).length === 0 && (
            <div style={{ fontSize: "10.5px", color: "#B3261E", marginTop: "4px" }}>No delivery boy yet. Go to Admin → Delivery → "Add delivery boy".</div>
          )}
        </div>
      )}

      {/* Seedha call: customer ko aur (agar assign hai) apne delivery boy ko */}
      {order.status !== "Cancelled" && (order.customer_phone || (assignedBoy && assignedBoy.phone)) && (
        <div style={{ display: "flex", gap: "8px", marginBottom: "8px" }}>
          {order.customer_phone && (
            <a href={`tel:${order.customer_phone}`} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: "6px", border: "1.5px solid #D9D3C0", color: brand.primary, textDecoration: "none", fontSize: "12.5px", fontWeight: 700, borderRadius: "9px", padding: "8px 0", background: "white" }}>
              <Phone size={14} /> Call customer
            </a>
          )}
          {assignedBoy && assignedBoy.phone && order.status !== "Delivered" && (
            <a href={`tel:${assignedBoy.phone}`} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: "6px", border: "1.5px solid #D9D3C0", color: brand.primary, textDecoration: "none", fontSize: "12.5px", fontWeight: 700, borderRadius: "9px", padding: "8px 0", background: "white" }}>
              <Phone size={14} /> Call {String(assignedBoy.name || "boy").split(" ")[0]}
            </a>
          )}
        </div>
      )}

      <div style={{ display: "flex", gap: "8px" }}>
        {order.customer_phone ? (
          <a href={`https://wa.me/91${order.customer_phone}?text=${chatText}`} target="_blank" rel="noreferrer" className="ddemo-btn" style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: "6px", border: "1.5px solid #25D366", color: "#178C42", textDecoration: "none", fontSize: "12.5px", fontWeight: 700, borderRadius: "9px", padding: "10px 0" }}>
          <MessageCircle size={15} /> WhatsApp
        </a>
        ) : <div style={{ flex: 1 }} />}
        {needsPaymentVerification ? (
          <button onClick={onPaymentConfirm} className="ddemo-btn" style={{ flex: 1.5, background: "#9A6B00", color: "white", border: "none", fontSize: "12.5px", fontWeight: 700, borderRadius: "9px", padding: "10px 0", cursor: "pointer" }}>
            Payment Confirm Karein
          </button>
        ) : riderHandles ? (
          <div style={{ flex: 1.5, background: "#F3F7F4", border: "1px solid #D5E5DA", color: brand.primary, fontSize: "12px", fontWeight: 700, borderRadius: "9px", padding: "10px 8px", textAlign: "center", lineHeight: 1.35 }}>
            🏍️ {riderName} will update the status
          </div>
        ) : nextLabel ? (
          <button onClick={onAdvance} className="ddemo-btn" style={{ flex: 1.5, background: brand.primary, color: "white", border: "none", fontSize: "12.5px", fontWeight: 700, borderRadius: "9px", padding: "10px 0", cursor: "pointer" }}>
            {nextLabel}
          </button>
        ) : null}
      </div>
      {riderHandles && (
        <button
          onClick={() => { if (confirm(order.status === "Ready" ? "Mark as Out for Delivery yourself? Do this only if the rider is not using the app." : "Mark as delivered yourself? Do this only if the rider forgot to update.")) onAdvance(); }}
          style={{ width: "100%", marginTop: "6px", background: "transparent", color: "#8B8576", border: "none", fontSize: "11.5px", textDecoration: "underline", cursor: "pointer", padding: "4px 0" }}
        >
          {order.status === "Ready" ? "Rider not on the app? Mark Out for Delivery manually" : "Rider forgot? Mark delivered manually"}
        </button>
      )}
      {["New", "Accepted", "Preparing", "Ready"].includes(order.status) && (
        <button
          onClick={() => {
            const paid = order.payment_status === "Payment Confirmed";
            const msg = `Cancel order ${order.order_number}? Stock will be added back and the customer will be told.` + (paid ? "\n\nThe customer already paid online — you must refund them yourself." : "");
            if (confirm(msg)) onCancel();
          }}
          style={{ width: "100%", marginTop: "8px", background: "white", color: "#B3261E", border: "1px solid #E5B5B0", fontSize: "12px", fontWeight: 700, borderRadius: "9px", padding: "8px 0", cursor: "pointer" }}
        >
          Cancel order
        </button>
      )}
      {needsRefund && (
        <div style={{ marginTop: "8px", background: "#FFF4DB", border: "1px solid #F0D79A", borderRadius: "9px", padding: "10px" }}>
          <div style={{ fontSize: "12px", fontWeight: 700, color: "#9A6B00" }}>Refund due: ₹{order.total}</div>
          <div style={{ fontSize: "11px", color: "#5C5747", margin: "3px 0 8px", lineHeight: 1.5 }}>
            {order.payment_status === "Payment Confirmed" ? "The customer paid online and this order is cancelled. Send the money back on UPI." : "The customer may have paid. Check your UPI app and refund if the money came."} Then tap the button below.
          </div>
          <button onClick={onRefunded} className="ddemo-btn" style={{ width: "100%", background: "#9A6B00", color: "white", border: "none", fontSize: "12.5px", fontWeight: 700, borderRadius: "9px", padding: "9px 0", cursor: "pointer" }}>
            Refund done
          </button>
          <div style={{ marginTop: "6px" }}>
            <a href={`https://wa.me/91${String(order.customer_phone || "").replace(/\D/g, "").slice(-10)}`} target="_blank" rel="noreferrer" style={{ fontSize: "11.5px", color: brand.primary, fontWeight: 700 }}>WhatsApp the customer</a>
          </div>
        </div>
      )}
      {needsTablePayment && (
        <button onClick={onPaymentConfirm} className="ddemo-btn" style={{ width: "100%", marginTop: "8px", background: "#9A6B00", color: "white", border: "none", fontSize: "12.5px", fontWeight: 700, borderRadius: "9px", padding: "10px 0", cursor: "pointer" }}>
          💵 Payment mil gaya (₹{order.total})
        </button>
      )}
    </div>
  );
}

function InfoPill({ label, value, color = "#5C5747", bg = "#F0EEE6" }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", background: bg, color, fontSize: "10.5px", fontWeight: 700, padding: "4px 9px", borderRadius: "999px" }}>
      <span style={{ opacity: 0.7, fontWeight: 600 }}>{label}:</span> {value}
    </span>
  );
}

function ProductVariantsCard({ product, onChange }) {
  return (
    <div className="ddemo-card" style={{ background: "white", border: "1px solid #E3DECF", borderRadius: "13px", padding: "13px 14px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "9px" }}>
        <span style={{ fontSize: "20px", width: "32px", height: "32px", display: "flex", alignItems: "center", justifyContent: "center", background: "#F7F5F0", borderRadius: "9px", flexShrink: 0 }}>{product.emoji}</span>
        <div>
          <div style={{ fontWeight: 700, fontSize: "13.5px", fontFamily: "'Fraunces', serif" }}>{product.name}</div>
          <div style={{ fontSize: "10.5px", color: "#8B8576" }}>{product.category}</div>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
        {product.variants.map((v) => {
          const low = v.stock > 0 && v.stock <= 10;
          const out = v.stock === 0;
          return (
            <div key={v.id} style={{
              display: "flex", alignItems: "center", gap: "10px", background: out ? "#FDECEA" : "#F7F5F0",
              border: out ? "1px solid #F3C6C1" : "1px solid transparent", borderRadius: "9px", padding: "9px 11px",
            }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: "12.5px" }}>{v.label}</div>
                <div style={{ fontSize: "10.5px", color: "#8B8576" }}>₹{v.price} / {v.unit}</div>
              </div>
              {(low || out) && (
                <span style={{ display: "flex", alignItems: "center", gap: "3px", fontSize: "10px", fontWeight: 700, color: out ? "#B3261E" : "#9A6B00", background: out ? "#F3C6C1" : "#FFF4DB", padding: "3px 7px", borderRadius: "999px", whiteSpace: "nowrap" }}>
                  <AlertCircle size={11} /> {out ? "Khatam" : "Kam"}
                </span>
              )}
              <button onClick={() => onChange(v, -1)} className="ddemo-btn ddemo-stepper-btn" style={stockBtn}><Minus size={13} /></button>
              <span style={{ fontWeight: 700, fontSize: "13px", minWidth: "26px", textAlign: "center" }}>{v.stock}</span>
              <button onClick={() => onChange(v, 1)} className="ddemo-btn ddemo-stepper-btn" style={stockBtn}><Plus size={13} /></button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const stockBtn = { width: 30, height: 30, borderRadius: "8px", border: "1px solid #E3DECF", background: "white", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 };
