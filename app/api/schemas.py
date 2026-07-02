from __future__ import annotations

from typing import Any


def parse_chat_body(data: dict[str, Any] | None) -> dict[str, Any]:
    data = data or {}
    message = (data.get("message") or data.get("query") or "").strip()
    history = data.get("history") or []
    top_k = data.get("top_k")
    return {
        "message": message,
        "history": history,
        "top_k": top_k,
        "user_id": data.get("user_id") or data.get("userId"),
        "email": (data.get("email") or "").strip() or None,
        "order_number": data.get("order_number")
        or data.get("orderNumber")
        or data.get("order_ref"),
    }


def parse_order_track_body(data: dict[str, Any] | None) -> dict[str, Any]:
    data = data or {}
    return {
        "order_number": data.get("order_number")
        or data.get("orderNumber")
        or data.get("order_ref"),
        "email": (data.get("email") or "").strip() or None,
        "user_id": data.get("user_id") or data.get("userId"),
    }


def parse_marketing_body(data: dict[str, Any] | None) -> dict[str, Any]:
    data = data or {}
    return {
        "segment_description": (
            data.get("segment_description")
            or data.get("segment")
            or "Campagne ciblée Taraji Store"
        ).strip(),
        "product_keyword": (data.get("product_keyword") or data.get("keyword") or "").strip()
        or None,
        "months_ago": int(data.get("months_ago", data.get("months", 6))),
        "channel": (data.get("channel") or "email").strip(),
    }


def parse_recommend_body(data: dict[str, Any] | None) -> dict[str, Any]:
    data = data or {}
    return {
        "sku": data.get("sku") or data.get("product_sku"),
        "query": data.get("query"),
        "main_category": data.get("main_category") or data.get("mainCategory"),
        "max_price": _float_or_none(data.get("max_price")),
        "min_price": _float_or_none(data.get("min_price")),
        "tags": data.get("tags") or [],
        "limit": data.get("limit"),
        "exclude_sku": data.get("exclude_sku"),
        "user_id": data.get("user_id") or data.get("userId"),
        "email": (data.get("email") or "").strip() or None,
        "personalized": bool(data.get("personalized")),
    }


def parse_search_body(data: dict[str, Any] | None) -> dict[str, Any]:
    data = data or {}
    return {
        "query": (data.get("query") or data.get("q") or "").strip(),
        "limit": data.get("limit"),
        "main_category": data.get("main_category") or data.get("mainCategory"),
        "sub_category": data.get("sub_category") or data.get("subCategory"),
        "max_price": _float_or_none(data.get("max_price")),
    }


def _float_or_none(value: Any) -> float | None:
    if value is None or value == "":
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None
