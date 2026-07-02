from __future__ import annotations

import json
import re
from functools import lru_cache
from pathlib import Path
from typing import Any

_DATA_DIR = Path(__file__).resolve().parents[1] / "data"
_DERJA_CANDIDATES = (
    _DATA_DIR / "derja.json",
    _DATA_DIR / "derja_fr.json",
)


def _resolve_dictionary_path() -> Path:
    for path in _DERJA_CANDIDATES:
        if path.is_file():
            return path
    return _DERJA_CANDIDATES[0]


def _derja_token_pattern(token: str) -> re.Pattern[str]:
    """Délimiteurs adaptés au derja (chiffres 3/5/7/9 dans les mots)."""
    escaped = re.escape(token.strip())
    return re.compile(
        rf"(?:^|(?<=[\s,.;:!?()\"'«»\-])){escaped}(?=$|(?=[\s,.;:!?()\"'«»\-]))",
        re.IGNORECASE,
    )


@lru_cache(maxsize=4)
def _load_dictionary_cached(path_str: str, mtime_ns: int) -> dict[str, Any]:
    _ = mtime_ns
    with open(path_str, encoding="utf-8") as f:
        return json.load(f)


def _load_dictionary() -> dict[str, Any]:
    path = _resolve_dictionary_path()
    if not path.is_file():
        return {}
    stat = path.stat()
    return _load_dictionary_cached(str(path), stat.st_mtime_ns)


def reload_dictionary() -> None:
    _load_dictionary_cached.cache_clear()


def _color_lexicon_items(data: dict[str, Any]) -> list[dict[str, Any]]:
    items = list(data.get("colors_derja_en_fr") or [])
    seen = {str(x.get("derja", "")).lower() for x in items}
    for word in data.get("words") or []:
        derja = str(word.get("derja", "")).strip()
        fr = str(word.get("fr", "")).strip().lower()
        if not derja or derja.lower() in seen:
            continue
        if fr in {
            "rouge", "jaune", "noir", "blanc", "bleu", "vert", "marron",
            "gris", "doré", "dore", "argenté", "argente", "violet", "rose",
            "orange", "bleu ciel", "bleu marine",
        }:
            en = _fr_color_to_en(fr)
            if en:
                items.append({"derja": derja, "fr": fr, "en": en})
                seen.add(derja.lower())
    return sorted(items, key=lambda x: len(str(x.get("derja", ""))), reverse=True)


def _fr_color_to_en(fr: str) -> str | None:
    mapping = {
        "rouge": "red",
        "jaune": "yellow",
        "noir": "black",
        "blanc": "white",
        "bleu": "blue",
        "vert": "green",
        "marron": "brown",
        "gris": "gray",
        "doré": "gold",
        "dore": "gold",
        "argenté": "silver",
        "argente": "silver",
        "violet": "purple",
        "rose": "pink",
        "orange": "orange",
        "bleu ciel": "sky blue",
        "bleu marine": "navy blue",
    }
    return mapping.get(fr.lower().strip())


def _apply_color_lexicon(text: str, data: dict[str, Any]) -> tuple[str, bool]:
    out = text
    changed = False
    for item in _color_lexicon_items(data):
        derja = str(item.get("derja", "")).strip()
        fr = str(item.get("fr", "")).strip()
        if not derja or not fr:
            continue
        new_out, n = _replace_derja_substring(out, derja, fr)
        if n:
            out = new_out
            changed = True
    return out, changed


def _colors_en_fr_table(data: dict[str, Any]) -> list[dict[str, Any]]:
    """Table EN/FR dérivée de colors_derja_en_fr (remplace colors_en_fr_ar absent)."""
    table: list[dict[str, Any]] = []
    seen: set[tuple[str, str]] = set()
    for item in data.get("colors_derja_en_fr") or []:
        en = str(item.get("en", "")).strip().lower()
        fr = str(item.get("fr", "")).strip().lower()
        if not en:
            continue
        key = (en, fr)
        if key in seen:
            continue
        seen.add(key)
        table.append({"en": en, "fr": fr})
    return table


def scan_derja_color_from_lexicon(text: str) -> tuple[str | None, str | None, str | None]:
    """
    Parcourt colors_derja_en_fr dans derja.json (token le plus long d'abord).
    Retourne (couleur EN catalogue, couleur FR, token derja détecté).
    """
    if not text or not text.strip():
        return None, None, None
    data = _load_dictionary()
    lower = text.lower()
    best_idx: int | None = None
    best_en: str | None = None
    best_fr: str | None = None
    best_derja: str | None = None

    items = sorted(
        data.get("colors_derja_en_fr") or [],
        key=lambda x: len(str(x.get("derja", ""))),
        reverse=True,
    )
    for item in items:
        derja = str(item.get("derja", "")).strip()
        en = str(item.get("en", "")).strip().lower()
        fr = str(item.get("fr", "")).strip().lower()
        if not derja or not en:
            continue
        idx = lower.find(derja.lower())
        if idx < 0:
            continue
        if best_idx is None or idx < best_idx:
            best_idx = idx
            best_en = en
            best_fr = fr or None
            best_derja = derja

    return best_en, best_fr, best_derja


def detect_catalog_color(
    text: str,
    history: list[dict[str, str]] | None = None,
) -> dict[str, Any]:
    """
    Détecte une couleur (derja prioritaire, puis FR/EN) pour filtrer products.colors.
    """
    raw = text.strip()
    parts: list[str] = []
    if history:
        for turn in history[-6:]:
            if turn.get("role") == "user":
                part = str(turn.get("content") or "").strip()
                if part:
                    parts.append(part)
    parts.append(raw)
    combined = " ".join(parts)

    color_en: str | None = None
    color_fr: str | None = None
    derja_token: str | None = None
    source_used = ""

    for label, source in (
        ("derja", raw),
        ("derja_history", combined),
    ):
        en, fr, tok = scan_derja_color_from_lexicon(source)
        if en:
            color_en, color_fr, derja_token = en, fr, tok
            source_used = label
            break

    if not color_en:
        for source in (raw, combined):
            en, fr, tok = scan_derja_color_from_lexicon(source)
            if en:
                color_en, color_fr, derja_token = en, fr, tok
                source_used = "derja_scan"
                break

    if not color_en:
        for source in (raw, combined):
            en, fr = _first_color_en_in_text(source)
            if en:
                color_en, color_fr = en, fr
                source_used = "fr_en"
                break

    if not color_en:
        for source in (raw, combined):
            color_en = extract_query_color(source)
            if color_en:
                _, color_fr = _first_color_en_in_text(source)
                source_used = "extract"
                break

    return {
        "color_en": color_en,
        "color_fr": color_fr,
        "derja_color_token": derja_token,
        "source": source_used,
        "raw": raw,
        "combined": combined,
    }


def translate_derja_message_colors_to_en(text: str) -> str:
    """Remplace chaque couleur derja par sa traduction anglaise (colors_derja_en_fr)."""
    if not text or not text.strip():
        return text
    data = _load_dictionary()
    out = text
    for item in _color_lexicon_items(data):
        derja = str(item.get("derja", "")).strip()
        en = str(item.get("en", "")).strip()
        if not derja or not en:
            continue
        if derja.lower() not in out.lower():
            continue
        pattern = re.compile(re.escape(derja), re.IGNORECASE)
        out, _ = pattern.subn(en, out)
    return re.sub(r"\s+", " ", out).strip()


def translate_full_derja_dictionary(text: str) -> tuple[str, bool]:
    """
    Parcourt tout derja.json (phrases, couleurs→EN, mots, typos) et traduit le message.
    """
    if not text or not text.strip():
        return text, False

    data = _load_dictionary()
    out = text
    changed = False

    for item in _color_lexicon_items(data):
        derja = str(item.get("derja", "")).strip()
        en = str(item.get("en", "")).strip()
        if derja and en and derja.lower() in out.lower():
            new_out, n = _replace_derja_substring(out, derja, en)
            if n:
                out = new_out
                changed = True

    for item in sorted(
        data.get("phrases") or [],
        key=lambda x: len(str(x.get("derja", ""))),
        reverse=True,
    ):
        derja = str(item.get("derja", "")).strip()
        fr = str(item.get("fr", "")).strip()
        if derja and fr and derja.lower() in out.lower():
            new_out, n = _replace_derja_substring(out, derja, fr)
            if n:
                out = new_out
                changed = True

    for item in sorted(
        data.get("words") or [],
        key=lambda x: len(str(x.get("derja", ""))),
        reverse=True,
    ):
        derja = str(item.get("derja", "")).strip()
        fr = str(item.get("fr", "")).strip()
        if not derja or not fr:
            continue
        if derja.lower() in {str(x.get("derja", "")).lower() for x in data.get("colors_derja_en_fr") or []}:
            continue
        new_out, n = _replace_derja_substring(out, derja, fr)
        if n:
            out = new_out
            changed = True

    for item in data.get("typos") or []:
        src = str(item.get("from", "")).strip()
        dst = str(item.get("to", "")).strip()
        if src and dst and src.lower() in out.lower():
            pattern = re.compile(re.escape(src), re.IGNORECASE)
            new_out, n = pattern.subn(dst, out)
            if n:
                out = new_out
                changed = True

    out = re.sub(r"\s+", " ", out).strip()
    return out, changed


def _derja_in_text(token: str, text: str) -> bool:
    """Présence d'un token derja (y compris collé : tricoua7mer, survetak7el)."""
    token = token.strip()
    if not token or not text:
        return False
    return token.lower() in text.lower()


def _derja_token_in_text(token: str, text: str) -> bool:
    """Présence d'un token derja (regex + repli substring)."""
    token = token.strip()
    if not token or not text:
        return False
    if _derja_token_pattern(token).search(text):
        return True
    if _derja_in_text(token, text):
        return True
    return False


def _replace_derja_substring(text: str, derja: str, fr: str) -> tuple[str, bool]:
    """Remplace toutes les occurrences derja (même collées) par le français."""
    derja = derja.strip()
    if not derja or derja.lower() not in text.lower():
        return text, False
    pattern = re.compile(re.escape(derja), re.IGNORECASE)
    new_text, n = pattern.subn(fr, text)
    return new_text, n > 0


def translate_derja_color(text: str) -> tuple[str | None, str | None]:
    """Retourne (couleur EN catalogue, couleur FR) depuis le lexique derja.json."""
    if not text or not text.strip():
        return None, None
    data = _load_dictionary()
    for item in _color_lexicon_items(data):
        derja = str(item.get("derja", "")).strip()
        en = str(item.get("en", "")).strip().lower()
        fr = str(item.get("fr", "")).strip().lower()
        if not derja or not en:
            continue
        if _derja_in_text(derja, text):
            return en, fr
    return None, None


def translate_all_derja_colors(text: str) -> list[tuple[str, str]]:
    """Toutes les couleurs derja détectées dans le texte (ordre lexique, sans doublon EN)."""
    if not text or not text.strip():
        return []
    data = _load_dictionary()
    found: list[tuple[str, str]] = []
    seen_en: set[str] = set()
    for item in _color_lexicon_items(data):
        derja = str(item.get("derja", "")).strip()
        en = str(item.get("en", "")).strip().lower()
        fr = str(item.get("fr", "")).strip().lower()
        if not derja or not en or en in seen_en:
            continue
        if _derja_in_text(derja, text):
            found.append((en, fr))
            seen_en.add(en)
    return found


def normalize_derja_to_fr(text: str) -> tuple[str, bool]:
    """
    Remplace expressions et mots derja par du français (ordre : phrases longues d'abord).
    Retourne (texte_normalisé, au_moins_un_remplacement).
    """
    if not text or not text.strip():
        return text, False

    data = _load_dictionary()
    out = text
    changed = False

    phrases = sorted(
        data.get("phrases") or [],
        key=lambda x: len(str(x.get("derja", ""))),
        reverse=True,
    )
    for item in phrases:
        derja = str(item.get("derja", "")).strip()
        fr = str(item.get("fr", "")).strip()
        if not derja or not fr:
            continue
        if derja.lower() not in out.lower():
            continue
        pattern = re.compile(re.escape(derja), re.IGNORECASE)
        new_out, n = pattern.subn(fr, out)
        if n:
            out = new_out
            changed = True

    out, color_changed = _apply_color_lexicon(out, data)
    changed = changed or color_changed

    words = sorted(
        data.get("words") or [],
        key=lambda x: len(str(x.get("derja", ""))),
        reverse=True,
    )
    for item in words:
        derja = str(item.get("derja", "")).strip()
        fr = str(item.get("fr", "")).strip()
        if not derja or not fr:
            continue
        if derja.lower() == "est":
            pattern = _derja_token_pattern(derja)

            def _repl_est(match: re.Match[str], *, _fr: str = fr) -> str:
                start = match.start()
                before = out[max(0, start - 10) : start].lower()
                if before.rstrip().endswith("où") or "c'" in before or "qu'" in before:
                    return match.group(0)
                return _fr

            new_out, n = pattern.subn(_repl_est, out)
        else:
            new_out, n = _replace_derja_substring(out, derja, fr)
        if n:
            out = new_out
            changed = True

    for item in data.get("typos") or []:
        src = str(item.get("from", "")).strip()
        dst = str(item.get("to", "")).strip()
        if src and dst:
            pattern = re.compile(re.escape(src), re.IGNORECASE)
            new_out, n = pattern.subn(dst, out)
            if n:
                out = new_out
                changed = True

    out = re.sub(r"\s+", " ", out).strip()
    return out, changed


def _normalize_color_forms(text: str) -> str:
    """Accords FR (noire, rouges…) et variantes courantes avant détection."""
    out = text
    replacements = [
        (r"\bnoires?\b", "noir"),
        (r"\bblanches?\b", "blanc"),
        (r"\bbleues?\b", "bleu"),
        (r"\bvertes?\b", "vert"),
        (r"\bjaunes?\b", "jaune"),
        (r"\brouges?\b", "rouge"),
        (r"\bgrises?\b", "gris"),
        (r"\bmarrones?\b", "marron"),
        (r"\boranges?\b", "orange"),
        (r"\bviolettes?\b", "violet"),
        (r"\broses?\b", "rose"),
        (r"\bcolor\s+", "couleur "),
        (r"\ben\s+(noir|blanc|rouge|bleu|vert|jaune|gris|marron|orange|rose|violet)\b", r"\1"),
        (r"\bbel\s+(noir|blanc|rouge|bleu|vert|jaune|gris|marron|orange|rose|violet)\b", r"\1"),
    ]
    for pattern, repl in replacements:
        out = re.sub(pattern, repl, out, flags=re.IGNORECASE)
    return out


def _first_color_en_in_text(text: str) -> tuple[str | None, str | None]:
    """Première couleur FR/EN trouvée dans le texte (ordre d'apparition)."""
    if not text or not text.strip():
        return None, None
    data = _load_dictionary()
    prepared = _normalize_color_forms(text)
    lower = prepared.lower()
    best_idx: int | None = None
    best_en: str | None = None
    best_fr: str | None = None

    for item in _colors_en_fr_table(data):
        en = str(item.get("en", "")).strip().lower()
        fr = str(item.get("fr", "")).strip().lower()
        for label in (fr, en):
            if not label or len(label) < 3:
                continue
            idx = lower.find(label)
            if idx < 0:
                continue
            if best_idx is None or idx < best_idx:
                best_idx = idx
                best_en = en or fr
                best_fr = fr or en
    return best_en, best_fr


def extract_query_color(text: str) -> str | None:
    """
    Détecte une couleur (derja, FR ou EN) et retourne le libellé anglais canonique
    pour filtrer l'attribut `colors` du catalogue.
    """
    if not text or not text.strip():
        return None

    data = _load_dictionary()
    en, _fr = translate_derja_color(text)
    if en:
        return en

    prepared = _normalize_color_forms(text)
    lower = prepared.lower()
    raw_lower = text.lower()

    first_en, _first_fr = _first_color_en_in_text(text)
    if first_en:
        return first_en

    for source in (raw_lower, lower):
        for item in _color_lexicon_items(data):
            derja = str(item.get("derja", "")).strip()
            en_val = str(item.get("en", "")).strip().lower()
            if not derja or not en_val:
                continue
            if _derja_in_text(derja, source):
                return en_val

    color_items = sorted(
        _colors_en_fr_table(data),
        key=lambda x: max(len(str(x.get("en", ""))), len(str(x.get("fr", "")))),
        reverse=True,
    )
    for source in (lower, raw_lower):
        for item in color_items:
            en = str(item.get("en", "")).strip().lower()
            fr = str(item.get("fr", "")).strip().lower()
            for label in (en, fr):
                if not label or len(label) < 3:
                    continue
                if label in source:
                    return en or fr
    return None


def prepare_user_message(
    text: str,
    history: list[dict[str, str]] | None = None,
) -> dict[str, Any]:
    """
    Traduit tout le derja (derja.json) et résout la couleur pour filtrer `products.colors`.
    """
    raw = text.strip()
    user_parts: list[str] = []
    if history:
        for turn in history[-6:]:
            if turn.get("role") == "user":
                part = str(turn.get("content") or "").strip()
                if part:
                    user_parts.append(part)
    user_parts.append(raw)
    combined_raw = " ".join(user_parts)

    detected = detect_catalog_color(raw, history)
    color_en = detected.get("color_en")
    color_fr = detected.get("color_fr")
    derja_color_token = detected.get("derja_color_token")

    translated_en, en_changed = translate_full_derja_dictionary(combined_raw)
    normalized, derja_used = normalize_derja_to_fr(raw)
    combined_normalized, combined_derja = normalize_derja_to_fr(combined_raw)
    derja_used = derja_used or combined_derja or en_changed

    return {
        "original": raw,
        "normalized": normalized,
        "combined_raw": combined_raw,
        "combined_normalized": combined_normalized,
        "translated_en": translated_en,
        "color_en": color_en,
        "color_fr": color_fr,
        "derja_color_token": derja_color_token,
        "color_detection_source": detected.get("source"),
        "derja_used": derja_used,
        "search_text": translated_en or normalized or raw,
    }


_COLOR_CATALOG_VARIANTS: dict[str, frozenset[str]] = {
    "red": frozenset({"red", "rouge"}),
    "yellow": frozenset({"yellow", "jaune", "gold"}),
    "gold": frozenset({"gold", "yellow", "doré", "dore", "dhahbi"}),
    "black": frozenset({"black", "noir"}),
    "white": frozenset({"white", "blanc"}),
    "blue": frozenset({"blue", "bleu"}),
    "navy blue": frozenset({"navy", "navy blue", "bleu marine", "kahli"}),
    "navy": frozenset({"navy", "navy blue", "bleu marine"}),
    "sky blue": frozenset({"sky", "sky blue", "bleu ciel", "samawi"}),
    "green": frozenset({"green", "vert"}),
    "brown": frozenset({"brown", "marron", "bouni"}),
    "gray": frozenset({"gray", "grey", "gris"}),
    "grey": frozenset({"gray", "grey", "gris"}),
    "silver": frozenset({"silver", "argenté", "argente", "fidhi"}),
    "purple": frozenset({"purple", "violet", "banafseji"}),
    "pink": frozenset({"pink", "rose", "wardi"}),
    "orange": frozenset({"orange", "bort9ali"}),
}


def catalog_color_variants(query_color_en: str) -> frozenset[str]:
    key = query_color_en.lower().strip()
    return _COLOR_CATALOG_VARIANTS.get(key, frozenset({key}))


def product_color_values(product: dict[str, Any] | None) -> list[str]:
    """Valeurs couleur d'un produit (`colors` MongoDB, sinon `colorVariations`)."""
    if not product:
        return []
    colors = [str(c).strip() for c in (product.get("colors") or []) if str(c).strip()]
    if colors:
        return colors
    from_variations: list[str] = []
    for row in product.get("colorVariations") or []:
        if isinstance(row, dict):
            c = str(row.get("color", "")).strip()
            if c:
                from_variations.append(c)
    return from_variations


def product_matches_color(
    product_colors: list[str] | dict[str, Any] | None,
    query_color_en: str | None,
) -> bool:
    """Vérifie si un produit possède la couleur demandée (attribut `colors`)."""
    if not query_color_en:
        return True
    if isinstance(product_colors, dict):
        colors = product_color_values(product_colors)
    else:
        colors = product_colors or []
    if not colors:
        return False
    key = query_color_en.lower().strip()
    variants = _COLOR_CATALOG_VARIANTS.get(key, frozenset({key}))
    product_set = {str(c).lower().strip() for c in colors if str(c).strip()}
    if variants & product_set:
        return True
    for pv in product_set:
        for variant in variants:
            if variant in pv or pv in variant:
                return True
    return False


def enrich_colors_for_search(text: str) -> str:
    """Ajoute FR + EN + arabe si couleur détectée (meilleur matching embeddings)."""
    data = _load_dictionary()
    lower = text.lower()
    extras: list[str] = []
    detected = extract_query_color(text)
    if detected:
        extras.append(detected)
    for item in _colors_en_fr_table(data):
        en = str(item.get("en", "")).lower()
        fr = str(item.get("fr", "")).lower()
        if (en and en in lower) or (fr and fr in lower):
            if en:
                extras.append(en)
            if fr:
                extras.append(fr)
    if not extras:
        return text
    return f"{text} {' '.join(dict.fromkeys(extras))}"


def load_training_queries() -> list[str]:
    data = _load_dictionary()
    return list(data.get("training_queries") or [])


def is_order_tracking_message(text: str) -> bool:
    """Détecte une demande de suivi commande / livraison (FR ou derja)."""
    normalized, _ = normalize_derja_to_fr(text)
    lower = normalized.lower()
    data = _load_dictionary()
    hints = list(data.get("order_tracking_hints") or [])
    hints.extend(
        [
            "où est ma commande",
            "suivi commande",
            "statut commande",
            "ma commande",
            "suivre ma commande",
            "tracking",
            "colis",
            "expédiée",
            "pas encore livrée",
            "quand sera livrée",
        ]
    )
    return any(h in lower for h in hints)


def extract_order_reference(text: str) -> str | None:
    """Extrait une référence commande (hex Mongo / format explicite)."""
    patterns = [
        r"\b(?:commande|order|ref(?:érence)?|référence|talab|n°|#)\s*[:#]?\s*([a-f0-9]{20,32}|[A-Z0-9\-]{6,24})\b",
        r"\b([a-f0-9]{24})\b",
    ]
    lower = text.lower()
    for pat in patterns:
        m = re.search(pat, text, re.I)
        if m:
            ref = m.group(1).strip()
            if len(ref) >= 20 or "commande" in lower or "talab" in lower or "ref" in lower:
                return ref
    stripped = text.strip()
    if re.fullmatch(r"[a-f0-9]{20,32}", stripped, re.I):
        return stripped
    return None


def extract_order_from_conversation(
    message: str,
    history: list[dict[str, str]] | None,
) -> str | None:
    """Référence dans le message actuel ou réponse à une demande de suivi précédente."""
    ref = extract_order_reference(message)
    if ref:
        return ref

    stripped = message.strip()
    if re.fullmatch(r"[a-f0-9]{20,32}", stripped, re.I):
        for turn in reversed((history or [])[-6:]):
            prev = (turn.get("content") or "").strip()
            if turn.get("role") == "user" and is_order_tracking_message(prev):
                return stripped
            if turn.get("role") == "assistant" and (
                "référence" in prev.lower() or "reference" in prev.lower()
            ):
                return stripped
    return None
