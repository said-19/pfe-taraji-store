from __future__ import annotations

from datetime import datetime
from typing import Any

from app.services.mongo_store import MongoStore

STATUS_LABELS_FR: dict[str, str] = {
    "pending": "en attente de confirmation",
    "awaiting_payment": "en attente de paiement",
    "paid": "payée",
    "confirmed": "confirmée",
    "preparing": "en préparation dans nos entrepôts",
    "shipped": "expédiée",
    "out_for_delivery": "en cours de livraison",
    "delivered": "livrée",
    "cancelled": "annulée",
}

PAYMENT_LABELS_FR: dict[str, str] = {
    "online_products_cod_8": "articles payés en ligne, 8 TND à la livraison",
    "cash_on_delivery": "paiement intégral à la livraison",
    "clic_to_pay": "paiement en ligne",
    "manual": "paiement manuel (admin)",
}


def format_order_context(order: dict[str, Any]) -> str:
    status = order.get("status", "pending")
    status_fr = STATUS_LABELS_FR.get(status, status)
    payment = PAYMENT_LABELS_FR.get(
        order.get("paymentMethod") or "", order.get("paymentMethod") or "—"
    )
    items_lines = []
    for it in order.get("items") or []:
        line = f"- {it.get('title')} x{it.get('qty')} ({it.get('unitPrice')} TND)"
        if it.get("size"):
            line += f", taille {it['size']}"
        if it.get("color"):
            line += f", couleur {it['color']}"
        items_lines.append(line)

    delivery = ", ".join(
        filter(
            None,
            [
                order.get("deliveryAddressLine"),
                order.get("deliveryCity"),
            ],
        )
    )
    created = order.get("createdAt")
    created_str = ""
    if isinstance(created, datetime):
        created_str = created.strftime("%d/%m/%Y")

    return "\n".join(
        [
            f"Référence commande: {order.get('orderNumber')}",
            f"Statut: {status_fr} ({status})",
            f"Date: {created_str or '—'}",
            f"Total: {order.get('totalTnd')} TND",
            f"Frais livraison: {order.get('shippingFeeTnd', 0)} TND",
            f"Code promo appliqué: {order.get('couponCode') or 'aucun'}",
            f"Mode paiement: {payment}",
            f"Livraison: {delivery or '—'}",
            f"Destinataire: {order.get('deliveryFullName') or '—'}",
            f"Téléphone: {order.get('deliveryPhone') or '—'}",
            "Articles:",
            *items_lines,
        ]
    )


def eta_hint(status: str) -> str:
    hints = {
        "shipped": "Votre colis a été expédié ; comptez en général 2 à 4 jours ouvrés.",
        "out_for_delivery": "Votre commande est en cours de livraison — elle devrait arriver très bientôt.",
        "preparing": "Nous préparons votre commande ; expédition sous 24–48 h en règle générale.",
        "confirmed": "Commande confirmée ; préparation en cours.",
        "delivered": "Commande livrée. Merci pour votre confiance !",
        "cancelled": "Cette commande a été annulée. Contactez le service client si besoin.",
    }
    return hints.get(status, "Notre équipe traite votre demande dans les meilleurs délais.")


class OrderTrackerService:
    def __init__(self, store: MongoStore | None = None) -> None:
        self._store = store or MongoStore()

    def track(
        self,
        *,
        order_number: str | None = None,
        email: str | None = None,
        user_id: str | None = None,
    ) -> dict[str, Any]:
        order = self._store.find_order(
            order_number=order_number,
            email=email if not order_number else None,
            user_id=user_id if not order_number and not email else None,
        )
        if not order and email and order_number:
            order = self._store.find_order(email=email)

        if not order:
            if order_number:
                msg = (
                    f"Aucune commande pour la référence « {order_number} ». "
                    "Vérifiez le numéro dans l'e-mail de confirmation."
                )
            elif email or user_id:
                msg = (
                    "Aucune commande récente associée à ce compte. "
                    "Indiquez la référence reçue par e-mail."
                )
            else:
                msg = (
                    "Merci de fournir votre référence de commande "
                    "(numéro reçu après l'achat)."
                )
            return {"found": False, "message": msg}

        return {
            "found": True,
            "order": {
                "orderNumber": order["orderNumber"],
                "status": order["status"],
                "statusLabel": STATUS_LABELS_FR.get(
                    order["status"], order["status"]
                ),
                "totalTnd": order["totalTnd"],
                "itemsCount": len(order.get("items") or []),
                "deliveryCity": order.get("deliveryCity"),
            },
            "context": format_order_context(order),
            "eta_hint": eta_hint(order["status"]),
        }
