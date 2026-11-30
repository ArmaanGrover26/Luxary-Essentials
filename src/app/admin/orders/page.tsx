"use client";

import { useEffect, useState, useCallback, useTransition } from "react";
import Image from "next/image";
import {
  ShoppingBag,
  Search,
  ChevronLeft,
  ChevronRight,
  Eye,
  X,
  MapPin,
  CreditCard,
  User,
  Clock,
  Truck,
  CheckCircle2,
  XCircle,
} from "lucide-react";

interface OrderItem {
  productId?: {
    _id: string;
    name: string;
    images?: string[];
  };
  quantity: number;
  price: number;
}

interface ShippingAddress {
  name: string;
  phone: string;
  address: string;
  city: string;
  pincode: string;
}

interface AdminOrder {
  _id: string;
  userId?: {
    _id: string;
    name: string;
    email: string;
  };
  items: OrderItem[];
  totalAmount: number;
  shippingAddress: ShippingAddress;
  paymentStatus: "pending" | "paid" | "failed";
  paymentId?: string;
  razorpayOrderId?: string;
  orderStatus: "processing" | "shipped" | "delivered" | "cancelled";
  createdAt: string;
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);

  // Filters
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");

  // Modal detail view
  const [selectedOrder, setSelectedOrder] = useState<AdminOrder | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      const query = new URLSearchParams();
      query.set("page", page.toString());
      query.set("limit", "10");
      if (statusFilter) query.set("status", statusFilter);

      const res = await fetch(`/api/admin/orders?${query.toString()}`, {
        cache: "no-store",
        headers: { "Pragma": "no-cache", "Cache-Control": "no-cache" },
      });
      const data = await res.json();
      if (data.success) {
        let fetchedOrders: AdminOrder[] = data.data.orders;

        if (search.trim()) {
          const q = search.toLowerCase().trim();
          fetchedOrders = fetchedOrders.filter(
            (o) =>
              o._id.toLowerCase().includes(q) ||
              o.userId?.name?.toLowerCase().includes(q) ||
              o.userId?.email?.toLowerCase().includes(q)
          );
        }

        setOrders(fetchedOrders);
        setTotal(data.data.total);
        setPages(data.data.pages);
      }
    } catch (err) {
      console.error("Failed to load orders", err);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, search]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleStatusChange = async (orderId: string, newStatus: string) => {
    try {
      setUpdatingId(orderId);
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderStatus: newStatus }),
        cache: "no-store",
      });
      const data = await res.json();
      if (data.success) {
        setOrders((prev) =>
          prev.map((o) =>
            o._id === orderId ? { ...o, ...data.data } : o
          )
        );
        if (selectedOrder && selectedOrder._id === orderId) {
          setSelectedOrder((prev) => (prev ? { ...prev, ...data.data } : null));
        }
      } else {
        alert(data.error || "Failed to update order status");
      }
    } catch {
      alert("Error updating order status");
    } finally {
      setUpdatingId(null);
    }
  };

  const [updatingPaymentId, setUpdatingPaymentId] = useState<string | null>(null);

  const handlePaymentStatusChange = async (orderId: string, newPaymentStatus: "pending" | "paid" | "failed") => {
    try {
      setUpdatingPaymentId(orderId);
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentStatus: newPaymentStatus }),
        cache: "no-store",
      });
      const data = await res.json();
      if (data.success) {
        setOrders((prev) =>
          prev.map((o) =>
            o._id === orderId ? { ...o, ...data.data } : o
          )
        );
        if (selectedOrder && selectedOrder._id === orderId) {
          setSelectedOrder((prev) => (prev ? { ...prev, ...data.data } : null));
        }
      } else {
        alert(data.error || "Failed to update payment status");
      }
    } catch {
      alert("Error updating payment status");
    } finally {
      setUpdatingPaymentId(null);
    }
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(val);
  };

  const getAdminWhatsAppUrl = (o: AdminOrder) => {
    const rawPhone = o.shippingAddress?.phone || "";
    const cleanPhone = rawPhone.replace(/\D/g, "");
    const formattedPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    if (!formattedPhone) return "#";

    const shortId = o._id.slice(-6).toUpperCase();
    const itemsText = o.items
      ?.map((item: OrderItem) => `• ${getProductName(item)} × ${item.quantity} (₹${(item.quantity * item.price).toLocaleString("en-IN")})`)
      .join("\n") || "";

    const customerName = o.shippingAddress?.name || o.userId?.name || "Valued Customer";
    const address = `${o.shippingAddress?.address || ""}, ${o.shippingAddress?.city || ""} – ${o.shippingAddress?.pincode || ""}`;

    const message = `Hello ${customerName}! 👋

Thank you for placing your order with *Luxury Essentials*.

📋 *Order ID:* #${shortId}

*Items Ordered:*
${itemsText}

💰 *Subtotal:* ₹${o.totalAmount.toLocaleString("en-IN")}
📍 *Delivery Address:*
${address}

📦 *Shipping Details:*
We are calculating the shipping charges based on your delivery location and package weight. We will update you with the final amount and payment options shortly! ✨`;

    return `https://wa.me/${formattedPhone}?text=${encodeURIComponent(message)}`;
  };

  const getProductName = (item: OrderItem) => {
    if (!item) return "Product";
    if (typeof item.productId === "object" && item.productId) {
      if (item.productId.name) return item.productId.name;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if ((item.productId as any).title) return (item.productId as any).title;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if ((item as any).name) return (item as any).name;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if ((item as any).title) return (item as any).title;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rawPid = (item as any).productId;
    if (typeof rawPid === "string" && rawPid) {
      return `Product (${rawPid.slice(-6).toUpperCase()})`;
    }
    return "Product";
  };

  const getProductImage = (item: OrderItem) => {
    if (!item) return null;
    if (typeof item.productId === "object" && item.productId) {
      if (item.productId.images && item.productId.images.length > 0) {
        return item.productId.images[0];
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if ((item.productId as any).image) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return (item.productId as any).image;
      }
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if ((item as any).image) return (item as any).image;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if ((item as any).images?.[0]) return (item as any).images[0];
    return null;
  };

  const openOrderModal = async (order: AdminOrder) => {
    setSelectedOrder(order);
    try {
      const res = await fetch(`/api/admin/orders/${order._id}`, {
        cache: "no-store",
        headers: { "Pragma": "no-cache", "Cache-Control": "no-cache" },
      });
      const data = await res.json();
      if (data.success && data.data) {
        const freshItems = Array.isArray(data.data.items) && data.data.items.length > 0
          ? data.data.items
          : order.items;
        const mergedOrder: AdminOrder = {
          ...order,
          ...data.data,
          items: freshItems || [],
        };
        setSelectedOrder(mergedOrder);
      }
    } catch (err) {
      console.error("Failed to fetch fresh order details", err);
    }
  };

  const statusTabs = [
    { label: "All Orders", value: "" },
    { label: "Processing", value: "processing", icon: Clock },
    { label: "Shipped", value: "shipped", icon: Truck },
    { label: "Delivered", value: "delivered", icon: CheckCircle2 },
    { label: "Cancelled", value: "cancelled", icon: XCircle },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
      {/* Top Header */}
      <div style={{
        background: "#ffffff",
        padding: "1.5rem 1.75rem",
        borderRadius: "16px",
        border: "1px solid #ede5d8",
        boxShadow: "0 2px 12px rgba(0,0,0,0.03)",
      }}>
        <h1 style={{
          fontFamily: "'Cormorant Garamond', serif",
          fontSize: "2rem",
          fontWeight: 500,
          color: "#2c2c2c",
          margin: 0,
          lineHeight: 1.2,
        }}>
          Orders & Fulfillment
        </h1>
        <p style={{
          fontFamily: "'Jost', sans-serif",
          fontSize: "0.875rem",
          color: "#6b6560",
          marginTop: "0.25rem",
          margin: 0,
        }}>
          Review placed customer orders, inspect shipping details, and update fulfillment milestones.
        </p>
      </div>

      {/* Tabs & Search Bar */}
      <div style={{
        background: "#ffffff",
        padding: "1rem 1.25rem",
        borderRadius: "16px",
        border: "1px solid #ede5d8",
        boxShadow: "0 2px 12px rgba(0,0,0,0.03)",
        display: "flex",
        flexDirection: "column",
        gap: "1rem",
      }}>
        {/* Filter Tabs */}
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: "0.5rem",
          overflowX: "auto",
          paddingBottom: "0.5rem",
          borderBottom: "1px solid #ede5d8",
        }}>
          {statusTabs.map((tab) => {
            const isActive = statusFilter === tab.value;
            return (
              <button
                key={tab.value}
                onClick={() => {
                  setStatusFilter(tab.value);
                  setPage(1);
                }}
                style={{
                  padding: "0.5rem 1rem",
                  borderRadius: "10px",
                  fontSize: "0.75rem",
                  fontWeight: 600,
                  textTransform: "uppercase",
                  letterSpacing: "0.08em",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  border: "none",
                  background: isActive ? "#b89d72" : "transparent",
                  color: isActive ? "#ffffff" : "#6b6560",
                  transition: "all 0.2s ease",
                }}
              >
                {tab.icon && <tab.icon size={13} />}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Search */}
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: "10px",
          background: "rgba(250,247,242,0.8)",
          border: "1px solid #ede5d8",
          borderRadius: "12px",
          padding: "0.55rem 0.9rem",
          width: "100%",
          maxWidth: "360px",
        }}>
          <Search size={17} style={{ color: "#6b6560", flexShrink: 0 }} />
          <input
            type="text"
            placeholder="Search by Order ID, Name, Email..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              startTransition(() => {
                setPage(1);
              });
            }}
            style={{
              border: "none",
              background: "transparent",
              outline: "none",
              fontSize: "0.85rem",
              color: "#2c2c2c",
              width: "100%",
            }}
          />
        </div>
      </div>

      {/* Orders Table */}
      <div style={{
        background: "#ffffff",
        borderRadius: "16px",
        border: "1px solid #ede5d8",
        overflow: "hidden",
        boxShadow: "0 2px 12px rgba(0,0,0,0.03)",
      }}>
        {loading ? (
          <div style={{ padding: "3rem", textAlign: "center", color: "#6b6560", fontSize: "0.875rem" }}>
            Loading order history...
          </div>
        ) : orders.length > 0 ? (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "0.85rem" }}>
              <thead>
                <tr style={{ background: "#faf7f2", borderBottom: "1px solid #ede5d8", color: "#a09990", fontSize: "0.68rem", textTransform: "uppercase", letterSpacing: "0.1em" }}>
                  <th style={{ padding: "0.75rem 1.25rem" }}>Order ID</th>
                  <th style={{ padding: "0.75rem 1.25rem" }}>Customer</th>
                  <th style={{ padding: "0.75rem 1.25rem" }}>Items</th>
                  <th style={{ padding: "0.75rem 1.25rem" }}>Total Amount</th>
                  <th style={{ padding: "0.75rem 1.25rem" }}>Payment</th>
                  <th style={{ padding: "0.75rem 1.25rem" }}>Order Status</th>
                  <th style={{ padding: "0.75rem 1.25rem", textAlign: "right" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order._id} style={{ borderBottom: "1px solid #ede5d8" }}>
                    <td
                      onClick={() => openOrderModal(order)}
                      style={{ padding: "0.9rem 1.25rem", fontFamily: "monospace", fontSize: "0.8rem", fontWeight: 600, color: "#8b7355", cursor: "pointer" }}
                      title="Click to view order details"
                    >
                      #{order._id.slice(-6).toUpperCase()}
                    </td>

                    <td style={{ padding: "0.9rem 1.25rem" }}>
                      <div style={{ fontWeight: 600, color: "#2c2c2c" }}>
                        {order.shippingAddress?.name || order.userId?.name || "Customer"}
                      </div>
                      <div style={{ fontSize: "0.75rem", color: "#6b6560" }}>
                        {order.userId?.email || order.shippingAddress?.phone}
                      </div>
                    </td>

                    <td style={{ padding: "0.9rem 1.25rem", color: "#6b6560" }}>
                      <div style={{ fontWeight: 600, color: "#2c2c2c" }}>
                        {order.items?.length ?? 0} item(s)
                      </div>
                      {order.items && order.items.length > 0 && (
                        <div
                          style={{ fontSize: "0.72rem", color: "#8b7355", marginTop: "2px", maxWidth: "160px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                          title={order.items.map(getProductName).join(", ")}
                        >
                          {order.items.map(getProductName).join(", ")}
                        </div>
                      )}
                    </td>

                    <td style={{ padding: "0.9rem 1.25rem", fontWeight: 600, color: "#2c2c2c" }}>
                      {formatCurrency(order.totalAmount)}
                    </td>

                    <td style={{ padding: "0.9rem 1.25rem" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "5px", alignItems: "flex-start" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                          <span style={{
                            padding: "0.15rem 0.45rem",
                            borderRadius: "4px",
                            fontSize: "0.62rem",
                            fontWeight: 700,
                            letterSpacing: "0.05em",
                            background: (!order.razorpayOrderId && !order.paymentId) ? "#fef3c7" : "#e0e7ff",
                            color: (!order.razorpayOrderId && !order.paymentId) ? "#92400e" : "#4338ca",
                            border: (!order.razorpayOrderId && !order.paymentId) ? "1px solid #fde68a" : "1px solid #c7d2fe",
                          }}>
                            {(!order.razorpayOrderId && !order.paymentId) ? "COD" : "ONLINE"}
                          </span>
                          <select
                            value={order.paymentStatus}
                            disabled={updatingPaymentId === order._id}
                            onChange={(e) => handlePaymentStatusChange(order._id, e.target.value as "pending" | "paid" | "failed")}
                            style={{
                              padding: "0.2rem 0.45rem",
                              borderRadius: "6px",
                              fontSize: "0.72rem",
                              fontWeight: 600,
                              textTransform: "capitalize",
                              border: "1px solid #ede5d8",
                              background: "#ffffff",
                              cursor: "pointer",
                              color: order.paymentStatus === "paid" ? "#047857" : order.paymentStatus === "failed" ? "#be123c" : "#b45309",
                            }}
                          >
                            <option value="pending">Pending</option>
                            <option value="paid">Paid</option>
                            <option value="failed">Failed</option>
                          </select>
                        </div>
                        <div style={{ fontSize: "0.68rem", color: "#a09990" }}>
                          {(!order.razorpayOrderId && !order.paymentId) ? "Cash on Delivery" : (order.paymentId ? `ID: ${order.paymentId.slice(-8)}` : "Razorpay Pending")}
                        </div>
                      </div>
                    </td>

                    <td style={{ padding: "0.9rem 1.25rem" }}>
                      <select
                        value={order.orderStatus}
                        disabled={updatingId === order._id}
                        onChange={(e) => handleStatusChange(order._id, e.target.value)}
                        style={{
                          padding: "0.3rem 0.6rem",
                          borderRadius: "6px",
                          fontSize: "0.75rem",
                          fontWeight: 600,
                          textTransform: "capitalize",
                          border: "1px solid #ede5d8",
                          background: "#faf7f2",
                          cursor: "pointer",
                        }}
                      >
                        <option value="processing">Processing</option>
                        <option value="shipped">Shipped</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </td>

                    <td style={{ padding: "0.9rem 1.25rem", textAlign: "right" }}>
                      <div style={{ display: "inline-flex", gap: "6px", alignItems: "center" }}>
                        <a
                          href={getAdminWhatsAppUrl(order)}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            padding: "6px 8px", border: "1px solid #bbf7d0", background: "#f0fdf4",
                            borderRadius: "8px", color: "#16a34a", display: "inline-flex",
                            alignItems: "center", justifyContent: "center", textDecoration: "none",
                          }}
                          title="Chat with Customer on WhatsApp"
                        >
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
                          </svg>
                        </a>
                        <button
                          onClick={() => openOrderModal(order)}
                          style={{
                            padding: "6px 10px", border: "1px solid #ede5d8", background: "#ffffff",
                            borderRadius: "8px", color: "#2c2c2c", cursor: "pointer", display: "inline-flex",
                            alignItems: "center", gap: "5px", fontSize: "0.75rem", fontWeight: 600,
                          }}
                          title="View order details"
                        >
                          <Eye size={15} style={{ color: "#b89d72" }} />
                          <span>Details</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div style={{ padding: "3rem", textAlign: "center", color: "#6b6560", fontSize: "0.875rem" }}>
            No orders match the selected filters.
          </div>
        )}

        {/* Pagination Bar */}
        {pages > 1 && (
          <div style={{
            padding: "0.9rem 1.25rem", borderTop: "1px solid #ede5d8", background: "#faf7f2",
            display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem", fontSize: "0.78rem", color: "#6b6560",
          }}>
            <div>
              Showing page <strong style={{ color: "#2c2c2c" }}>{page}</strong> of <strong style={{ color: "#2c2c2c" }}>{pages}</strong> ({total} orders)
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                style={{
                  padding: "4px 8px", border: "1px solid #ede5d8", background: "#ffffff",
                  borderRadius: "6px", cursor: "pointer", opacity: page <= 1 ? 0.4 : 1,
                }}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                disabled={page >= pages}
                onClick={() => setPage((p) => p + 1)}
                style={{
                  padding: "4px 8px", border: "1px solid #ede5d8", background: "#ffffff",
                  borderRadius: "6px", cursor: "pointer", opacity: page >= pages ? 0.4 : 1,
                }}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedOrder(null);
          }}
          style={{
            position: "fixed", inset: 0, zIndex: 99,
            background: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)",
            display: "flex", alignItems: "center", justifyContent: "center", padding: "clamp(0.5rem, 2vw, 1rem)",
          }}
        >
          <div style={{
            background: "#ffffff", width: "100%", maxWidth: "720px",
            borderRadius: "16px", border: "1px solid #ede5d8",
            boxShadow: "0 20px 40px rgba(0,0,0,0.15)", overflow: "hidden",
            display: "flex", flexDirection: "column",
            maxHeight: "calc(100dvh - 2rem)",
          }}>
            {/* Header */}
            <div style={{
              padding: "1.25rem 1.5rem", borderBottom: "1px solid #ede5d8",
              background: "#faf7f2", display: "flex", alignItems: "center", justifyContent: "space-between",
            }}>
              <div>
                <h2 style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "1.5rem", color: "#2c2c2c", margin: 0 }}>
                  Order Details #{selectedOrder._id.slice(-6).toUpperCase()}
                </h2>
                <div style={{ fontSize: "0.75rem", color: "#6b6560", marginTop: "2px" }}>
                  Placed on{" "}
                  {new Date(selectedOrder.createdAt).toLocaleDateString("en-IN", {
                    day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit",
                  })}
                </div>
              </div>
              <button
                onClick={() => setSelectedOrder(null)}
                style={{ border: "none", background: "transparent", cursor: "pointer", color: "#6b6560" }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{
              padding: "clamp(1rem, 2.5vw, 1.5rem)",
              display: "flex",
              flexDirection: "column",
              gap: "1.25rem",
              overflowY: "auto",
              flex: 1,
              minHeight: 0,
            }}>
              {/* Order Status bar */}
              <div style={{
                background: "#faf7f2", padding: "1rem 1.25rem", borderRadius: "12px",
                border: "1px solid #ede5d8", display: "flex", alignItems: "flex-start",
                justifyContent: "space-between", flexWrap: "wrap", gap: "0.75rem",
                flexShrink: 0,
              }}>
                <div>
                  <span style={{ fontSize: "0.68rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", color: "#a09990" }}>
                    Current Order Status
                  </span>
                  <div style={{ fontSize: "1.1rem", fontWeight: 600, color: "#2c2c2c", textTransform: "capitalize", marginTop: "2px" }}>
                    {selectedOrder.orderStatus}
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <span style={{ fontSize: "0.78rem", color: "#6b6560", fontWeight: 500 }}>Update Status:</span>
                  <select
                    value={selectedOrder.orderStatus}
                    onChange={(e) => handleStatusChange(selectedOrder._id, e.target.value)}
                    style={{
                      padding: "0.4rem 0.75rem", background: "#ffffff", border: "1px solid #ede5d8",
                      borderRadius: "10px", fontSize: "0.85rem", fontWeight: 600, color: "#2c2c2c", cursor: "pointer",
                    }}
                  >
                    <option value="processing">Processing</option>
                    <option value="shipped">Shipped</option>
                    <option value="delivered">Delivered</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              </div>

              {/* Items Breakdown Table (ALL items clearly listed here) */}
              <div style={{
                border: "1px solid #ede5d8",
                borderRadius: "12px",
                overflow: "hidden",
                background: "#ffffff",
                flexShrink: 0,
              }}>
                <div style={{ padding: "0.75rem 1rem", background: "#faf7f2", fontWeight: 700, fontSize: "0.8rem", color: "#2c2c2c", textTransform: "uppercase", letterSpacing: "0.08em", borderBottom: "1px solid #ede5d8", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span>All Order Items ({selectedOrder.items?.length ?? 0})</span>
                  <span style={{ fontSize: "0.72rem", color: "#8b7355", fontWeight: 600 }}>Products in Order</span>
                </div>
                <div style={{ display: "flex", flexDirection: "column" }}>
                  {selectedOrder.items && selectedOrder.items.length > 0 ? (
                    selectedOrder.items.map((item, index) => {
                      const prodName = getProductName(item);
                      const prodImg = getProductImage(item);
                      return (
                        <div key={index} style={{ padding: "0.9rem 1rem", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.75rem", borderBottom: index < selectedOrder.items.length - 1 ? "1px solid #ede5d8" : "none" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0, flex: 1 }}>
                            <div style={{ width: "46px", height: "46px", borderRadius: "8px", background: "#f5f0e8", border: "1px solid #ede5d8", overflow: "hidden", position: "relative", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                              {prodImg ? (
                                <Image src={prodImg} alt={prodName} fill sizes="46px" style={{ objectFit: "cover" }} unoptimized />
                              ) : (
                                <ShoppingBag size={18} style={{ color: "#6b6560" }} />
                              )}
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontWeight: 600, fontSize: "0.88rem", color: "#2c2c2c", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                {prodName}
                              </div>
                              <div style={{ fontSize: "0.75rem", color: "#6b6560", marginTop: "2px" }}>
                                Qty: <strong style={{ color: "#2c2c2c" }}>{item.quantity}</strong> × {formatCurrency(item.price)}
                              </div>
                            </div>
                          </div>
                          <div style={{ fontWeight: 700, fontSize: "0.95rem", color: "#2c2c2c", flexShrink: 0 }}>
                            {formatCurrency(item.quantity * item.price)}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div style={{ padding: "1.5rem", textAlign: "center", color: "#6b6560", fontSize: "0.85rem" }}>
                      No items recorded in this order.
                    </div>
                  )}
                </div>
                <div style={{ padding: "0.9rem 1rem", background: "#faf7f2", borderTop: "1px solid #ede5d8", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
                  <span style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "1.2rem", fontWeight: 600, color: "#2c2c2c" }}>
                    Total Order Value:
                  </span>
                  <span style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "1.35rem", fontWeight: 700, color: "#8b7355" }}>
                    {formatCurrency(selectedOrder.totalAmount)}
                  </span>
                </div>
              </div>

              {/* Customer & Shipping grid */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem", flexShrink: 0 }}>
                {/* Customer Details */}
                <div style={{ padding: "1rem", borderRadius: "12px", border: "1px solid #ede5d8", background: "#ffffff" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 600, fontSize: "0.85rem", color: "#2c2c2c", paddingBottom: "8px", borderBottom: "1px solid #ede5d8", marginBottom: "8px" }}>
                    <User size={15} style={{ color: "#b89d72" }} />
                    <span>Customer Information</span>
                  </div>
                  <div style={{ fontSize: "0.78rem", color: "#6b6560", display: "flex", flexDirection: "column", gap: "4px" }}>
                    <div><strong style={{ color: "#2c2c2c" }}>Name:</strong> {selectedOrder.shippingAddress?.name || selectedOrder.userId?.name}</div>
                    <div><strong style={{ color: "#2c2c2c" }}>Email:</strong> {selectedOrder.userId?.email || "N/A"}</div>
                    <div><strong style={{ color: "#2c2c2c" }}>Phone:</strong> {selectedOrder.shippingAddress?.phone}</div>
                  </div>
                </div>

                {/* Shipping Address */}
                <div style={{ padding: "1rem", borderRadius: "12px", border: "1px solid #ede5d8", background: "#ffffff" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 600, fontSize: "0.85rem", color: "#2c2c2c", paddingBottom: "8px", borderBottom: "1px solid #ede5d8", marginBottom: "8px" }}>
                    <MapPin size={15} style={{ color: "#b89d72" }} />
                    <span>Shipping Address</span>
                  </div>
                  <div style={{ fontSize: "0.78rem", color: "#6b6560", lineHeight: 1.5 }}>
                    {selectedOrder.shippingAddress?.address},<br />
                    {selectedOrder.shippingAddress?.city} - {selectedOrder.shippingAddress?.pincode}
                  </div>
                </div>
              </div>

              {/* Payment info */}
              <div style={{ padding: "1rem", borderRadius: "12px", border: "1px solid #ede5d8", background: "#ffffff", flexShrink: 0 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingBottom: "8px", borderBottom: "1px solid #ede5d8", marginBottom: "8px", flexWrap: "wrap", gap: "8px" }}>
                  <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "6px", fontWeight: 600, fontSize: "0.85rem", color: "#2c2c2c" }}>
                    <CreditCard size={15} style={{ color: "#b89d72" }} />
                    <span>Payment Information</span>
                    <span style={{
                      padding: "0.15rem 0.45rem",
                      borderRadius: "4px",
                      fontSize: "0.62rem",
                      fontWeight: 700,
                      letterSpacing: "0.05em",
                      background: (!selectedOrder.razorpayOrderId && !selectedOrder.paymentId) ? "#fef3c7" : "#e0e7ff",
                      color: (!selectedOrder.razorpayOrderId && !selectedOrder.paymentId) ? "#92400e" : "#4338ca",
                      border: (!selectedOrder.razorpayOrderId && !selectedOrder.paymentId) ? "1px solid #fde68a" : "1px solid #c7d2fe",
                    }}>
                      {(!selectedOrder.razorpayOrderId && !selectedOrder.paymentId) ? "CASH ON DELIVERY" : "ONLINE PAYMENT"}
                    </span>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                    <span style={{ fontSize: "0.78rem", color: "#6b6560", fontWeight: 500 }}>Payment Status:</span>
                    <select
                      value={selectedOrder.paymentStatus}
                      disabled={updatingPaymentId === selectedOrder._id}
                      onChange={(e) => handlePaymentStatusChange(selectedOrder._id, e.target.value as "pending" | "paid" | "failed")}
                      style={{
                        padding: "0.35rem 0.65rem",
                        borderRadius: "8px",
                        fontSize: "0.78rem",
                        fontWeight: 600,
                        textTransform: "uppercase",
                        background: selectedOrder.paymentStatus === "paid" ? "#ecfdf5" : selectedOrder.paymentStatus === "failed" ? "#fff1f2" : "#fffbeb",
                        color: selectedOrder.paymentStatus === "paid" ? "#047857" : selectedOrder.paymentStatus === "failed" ? "#be123c" : "#b45309",
                        border: selectedOrder.paymentStatus === "paid" ? "1px solid #a7f3d0" : selectedOrder.paymentStatus === "failed" ? "1px solid #fecdd3" : "1px solid #fde68a",
                        cursor: "pointer",
                        outline: "none",
                      }}
                    >
                      <option value="pending">Pending</option>
                      <option value="paid">Paid</option>
                      <option value="failed">Failed</option>
                    </select>

                    {(!selectedOrder.razorpayOrderId && !selectedOrder.paymentId) && selectedOrder.paymentStatus === "pending" && (
                      <button
                        type="button"
                        onClick={() => handlePaymentStatusChange(selectedOrder._id, "paid")}
                        disabled={updatingPaymentId === selectedOrder._id}
                        style={{
                          fontSize: "0.75rem",
                          fontWeight: 600,
                          color: "#ffffff",
                          background: "#047857",
                          border: "none",
                          padding: "0.4rem 0.75rem",
                          borderRadius: "8px",
                          cursor: "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                        }}
                      >
                        ✓ Mark as Paid
                      </button>
                    )}
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "6px", fontSize: "0.78rem", color: "#6b6560" }}>
                  <div><strong style={{ color: "#2c2c2c" }}>Payment Method:</strong> {(!selectedOrder.razorpayOrderId && !selectedOrder.paymentId) ? "Cash on Delivery (COD)" : "Online (Razorpay)"}</div>
                  <div><strong style={{ color: "#2c2c2c" }}>Payment Status:</strong> <span style={{ textTransform: "capitalize", fontWeight: 600, color: selectedOrder.paymentStatus === "paid" ? "#047857" : selectedOrder.paymentStatus === "failed" ? "#be123c" : "#b45309" }}>{selectedOrder.paymentStatus}</span></div>
                  <div><strong style={{ color: "#2c2c2c" }}>Razorpay Order ID:</strong> {selectedOrder.razorpayOrderId || "N/A (COD)"}</div>
                  <div><strong style={{ color: "#2c2c2c" }}>Payment Ref ID:</strong> {selectedOrder.paymentId || "N/A (COD)"}</div>
                </div>

                {selectedOrder.paymentStatus === "pending" && (
                  <div style={{
                    marginTop: "10px",
                    padding: "0.75rem 0.95rem",
                    borderRadius: "8px",
                    background: "#f0fdf4",
                    border: "1px solid #bbf7d0",
                    fontSize: "0.78rem",
                    color: "#166534",
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                  }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={{ fontSize: "1rem" }}>💬</span>
                        <span><strong>Workflow Action:</strong> Coordinate with customer on <strong>{selectedOrder.shippingAddress?.phone || "mobile no."}</strong> to communicate shipping charges & collect payment.</span>
                      </div>
                      <a
                        href={getAdminWhatsAppUrl(selectedOrder)}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          padding: "0.45rem 0.85rem",
                          background: "#25D366",
                          color: "#ffffff",
                          borderRadius: "8px",
                          fontSize: "0.76rem",
                          fontWeight: 600,
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          textDecoration: "none",
                          boxShadow: "0 2px 8px rgba(37, 211, 102, 0.25)",
                        }}
                      >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
                        </svg>
                        Chat with Customer on WhatsApp
                      </a>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
