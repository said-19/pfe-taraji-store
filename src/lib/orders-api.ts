import { apiFetch } from "./api";

export type OrderLineDto = {
  sku: string;
  title: string;
  qty: number;
  unitPrice: number;
  size?: string;
  color?: string;
  flocageName?: string;
  flocageNumber?: string;
  flocageMode?: "player" | "custom";
  flocageFeeTnd?: number;
};

export type ClientOrder = {
  _id?: string;
  orderNumber: string;
  items: OrderLineDto[];
  subtotalTnd?: number;
  shippingFeeTnd?: number;
  totalTnd: number;
  status: string;
  paymentMethod?: string;
  /** Montant à payer en ligne (articles uniquement, mode online_products_cod_8). */
  onlineCheckoutTnd?: number;
  /** Espèces à remettre au livreur (8 TND ou total selon le mode). */
  courierCashDueTnd?: number;
  note?: string;
  deliveryFullName?: string;
  deliveryPhone?: string;
  deliveryAddressLine?: string;
  deliveryCity?: string;
  createdAt?: string;
  updatedAt?: string;
  couponCode?: string;
  couponDiscountTnd?: number;
  freeShippingApplied?: boolean;
};

export type CheckoutBody = {
  items: {
    sku: string;
    qty: number;
    size?: string;
    color?: string;
    flocage?: { mode: "player" | "custom"; name: string; number: string };
  }[];
  paymentMethod: "online_products_cod_8" | "cash_on_delivery";
  deliveryFullName: string;
  deliveryPhone: string;
  deliveryAddressLine: string;
  deliveryCity: string;
  email?: string;
  /** Avec paiement en ligne : finalise la commande immédiatement. */
  simulateOnlineCard?: boolean;
  couponCode?: string;
};

export function checkoutOrder(body: CheckoutBody) {
  return apiFetch<ClientOrder>("/orders/checkout", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function checkoutGuestOrder(body: CheckoutBody) {
  return apiFetch<ClientOrder>("/orders/guest-checkout", {
    method: "POST",
    body: JSON.stringify(body),
    token: null,
  });
}

export function fetchMyOrders() {
  return apiFetch<ClientOrder[]>("/orders/mine");
}

export function fetchOrder(orderNumber: string) {
  const enc = encodeURIComponent(orderNumber);
  return apiFetch<ClientOrder>(`/orders/${enc}`);
}

/** Finalise le paiement en ligne des articles (commande en attente). */
export function completeOnlinePayment(orderNumber: string) {
  const enc = encodeURIComponent(orderNumber);
  return apiFetch<ClientOrder>(`/orders/${enc}/complete-clicpay`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export type CartAbandonmentFeedbackBody = {
  email?: string;
  phone?: string;
  reasons: string[];
  otherText?: string;
  step?: "checkout" | "cart";
  subtotalTnd?: number;
  itemTitles?: string[];
};

export function submitCartAbandonmentFeedback(body: CartAbandonmentFeedbackBody) {
  return apiFetch<{ id: string }>("/orders/cart-abandonment-feedback", {
    method: "POST",
    body: JSON.stringify(body),
  });
}
