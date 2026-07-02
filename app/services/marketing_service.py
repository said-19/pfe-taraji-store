from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

from app.services.llm_ollama import OllamaLLM, load_prompt
from app.services.mongo_store import MongoStore


class MarketingCampaignService:
    """Génération de campagnes ciblées (newsletter, réachat, feedback)."""

    def __init__(self, store: MongoStore | None = None) -> None:
        self._store = store or MongoStore()
        self._llm = OllamaLLM()

    def segment_orders(
        self,
        *,
        keyword: str,
        months_ago: int = 6,
    ) -> list[dict[str, Any]]:
        return self._store.orders_with_sku_since(keyword, months_ago=months_ago)

    def build_campaign(
        self,
        *,
        segment_description: str,
        product_keyword: str | None = None,
        months_ago: int = 6,
        channel: str = "email",
    ) -> dict[str, Any]:
        orders: list[dict[str, Any]] = []
        if product_keyword:
            orders = self.segment_orders(
                keyword=product_keyword, months_ago=months_ago
            )

        emails = {o.get("email", "").lower() for o in orders if o.get("email")}
        newsletter = set(self._store.list_newsletter_emails(1000))
        target_emails = sorted(emails & newsletter) or sorted(emails)[:100]

        stats = {
            "orders_in_segment": len(orders),
            "unique_emails": len(emails),
            "newsletter_overlap": len(emails & newsletter),
            "target_count": len(target_emails),
        }

        sample_orders = orders[:5]
        context_lines = [
            f"Segment: {segment_description}",
            f"Mot-clé produit: {product_keyword or '—'}",
            f"Période: achats depuis {months_ago} mois",
            f"Destinataires estimés: {len(target_emails)}",
        ]
        for o in sample_orders:
            items = ", ".join(
                f"{i.get('title')} x{i.get('qty')}" for i in (o.get("items") or [])[:3]
            )
            context_lines.append(
                f"Exemple commande {o.get('orderNumber')}: {items} — {o.get('totalTnd')} TND"
            )

        system = load_prompt(
            "marketing_system.txt",
            default=(
                "Tu es le responsable marketing de Taraji Store. "
                "Rédige des campagnes en français, ton supporter passionné, professionnel."
            ),
        )
        user_prompt = (
            f"{system}\n\n--- DONNÉES SEGMENT ---\n"
            + "\n".join(context_lines)
            + f"\n\n--- CONSIGNE ---\n"
            f"Canal: {channel}. Propose: objet email, corps (150-250 mots), "
            f"idée notification push (1 phrase), CTA."
        )

        draft = self._llm.generate_raw(user_prompt)

        return {
            "segment": segment_description,
            "product_keyword": product_keyword,
            "months_ago": months_ago,
            "channel": channel,
            "stats": stats,
            "target_emails_preview": target_emails[:15],
            "campaign_draft": draft,
        }
