export function orderStatusLabelFr(status: string, paymentMethod?: string): string {
  if (status === "paid" && paymentMethod === "online_products_cod_8") {
    return "Payée (articles) — prévoir 8 TND en espèces au livreur à la livraison";
  }
  if (status === "paid" && paymentMethod === "clic_to_pay") {
    return "Payée en ligne (total commande)";
  }
  const labels: Record<string, string> = {
    pending: "En cours — paiement intégral au livreur à la livraison",
    awaiting_payment: "En attente du paiement en ligne des articles",
    paid: "Payée",
    shipped: "Expédiée",
    cancelled: "Annulée",
  };
  return labels[status] ?? status;
}

export function paymentMethodLabelFr(method?: string): string {
  if (method === "online_products_cod_8") {
    return "En ligne : articles + 8 TND au livreur à la livraison";
  }
  if (method === "cash_on_delivery") {
    return "Paiement intégral au livreur (articles + livraison)";
  }
  if (method === "clic_to_pay") {
    return "Paiement en ligne — total commande (ancien mode)";
  }
  if (method === "manual") {
    return "Commande manuelle (admin)";
  }
  return method?.replace(/_/g, " ") ?? "—";
}

export const COD_DELIVERY_FEE_TND = 8;
