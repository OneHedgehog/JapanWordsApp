#!/usr/bin/env python3
"""Format Antigravity Stop-hook payloads into rich Telegram HTML notifications."""

from __future__ import annotations

import html
import json
import os
import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

FILE_TOOLS = {
    "read_file",
    "write_file",
    "edit_file",
    "view_file",
    "replace_file_content",
    "multi_replace_file_content",
    "list_dir",
    "find_by_name",
    "grep_search",
}

SHELL_TOOLS = {
    "run_command",
    "manage_task",
}


def get_context_window(model_name: str) -> int:
    m = (model_name or "").lower()
    if "gemini" in m:
        return 1_048_576
    if "claude" in m:
        return 200_000
    if "gpt-5" in m or m.startswith("o3") or m.startswith("o4"):
        return 400_000
    if "gpt-4" in m:
        return 128_000
    return 1_048_576


def get_model_pricing(model_name: str) -> Tuple[float, float, float]:
    """Return approximate USD per 1M tokens: (input, cache_read, output)."""
    m = (model_name or "").lower()
    if "carbon" in m:
        return (4.00, 0.20, 20.00)
    if "neon" in m or "argon" in m:
        return (3.00, 0.15, 15.00)
    if "helium" in m or "hydrogen" in m:
        return (1.50, 0.075, 7.50)
    if "flash-lite" in m or "flash_lite" in m:
        return (0.25, 0.025, 1.50)
    if "flash" in m:
        return (0.75, 0.075, 3.75)
    if "gemini" in m:
        return (2.00, 0.10, 12.00)
    if "opus" in m:
        return (15.00, 1.50, 75.00)
    if "sonnet" in m:
        return (3.00, 0.30, 15.00)
    if "haiku" in m:
        return (0.80, 0.08, 4.00)
    return (2.00, 0.20, 10.00)


def format_usd(amount: float) -> str:
    if amount <= 0.0:
        return "$0.00"
    if amount < 0.005:
        return "<$0.01"
    return f"~${amount:.2f}"


def format_tokens(n: int) -> str:
    n = max(0, int(n))
    if n >= 1_000_000:
        return f"{n / 1_000_000:.2f}M"
    if n >= 1_000:
        return f"{n / 1_000:.1f}K"
    return str(n)


def progress_bar(ratio: float, width: int = 10) -> str:
    clamped = max(0.0, min(1.0, ratio))
    filled = int(round(clamped * width))
    if clamped > 0.0 and filled == 0:
        filled = 1
    return "▓" * filled + "░" * (width - filled)


def extract_user_request_text(raw: str) -> str:
    text = raw or ""
    match = re.search(r"<USER_REQUEST>\s*(.*?)\s*</USER_REQUEST>", text, re.DOTALL)
    if match:
        text = match.group(1)
    # Remove leading slash commands like "/plan"
    text = re.sub(r"^\s*/[a-zA-Z0-9_-]+\s*", "", text)
    return " ".join(text.split())


def clean_markdown(text: str) -> str:
    if not text:
        return ""
    # Drop fenced code blocks content to keep summary concise
    cleaned = re.sub(r"```[\s\S]*?```", " ", text)
    # Convert markdown links [label](url) -> label
    cleaned = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", cleaned)
    # Remove inline code backticks and markdown formatting chars
    cleaned = cleaned.replace("`", "")
    cleaned = re.sub(r"[*#>~]+", " ", cleaned)
    cleaned = re.sub(r"(?<!\w)_+|_+(?!\w)", " ", cleaned)
    # Remove bullet markers at line starts
    cleaned = re.sub(r"(?m)^\s*[-•]\s+", "", cleaned)
    return " ".join(cleaned.split())


def truncate_words(text: str, max_words: int = 50) -> str:
    words = text.split()
    if len(words) <= max_words:
        return " ".join(words)
    sliced = words[:max_words]
    candidate = " ".join(sliced)
    # Prefer ending cleanly on a sentence boundary if one appears in the second half
    last_punct = max(candidate.rfind(". "), candidate.rfind("! "), candidate.rfind("? "))
    if last_punct >= len(candidate) // 2:
        return candidate[: last_punct + 1].strip()
    return candidate.rstrip(",;:-") + "…"


def resolve_transcript_path(transcript_path: str) -> Optional[Path]:
    if not transcript_path:
        return None
    p = Path(transcript_path)
    full_sibling = p.parent / "transcript_full.jsonl"
    if full_sibling.is_file():
        return full_sibling
    if p.is_file():
        return p
    return None


def load_transcript(path: Optional[Path]) -> List[Dict[str, Any]]:
    if not path or not path.is_file():
        return []
    steps: List[Dict[str, Any]] = []
    try:
        with path.open("r", encoding="utf-8", errors="replace") as fh:
            for line in fh:
                line = line.strip()
                if not line:
                    continue
                try:
                    steps.append(json.loads(line))
                except json.JSONDecodeError:
                    continue
    except OSError:
        return []
    return steps


def fetch_conversation_title(conv_id: str) -> str:
    ls_addr = (os.environ.get("ANTIGRAVITY_LS_ADDRESS") or "").strip()
    csrf = (os.environ.get("ANTIGRAVITY_CSRF_TOKEN") or "").strip()
    if not conv_id or not ls_addr:
        return ""
    body = json.dumps({"conversationId": conv_id}).encode("utf-8")
    req = urllib.request.Request(
        f"http://{ls_addr}/product.v1.ConversationService/GetConversation",
        data=body,
        headers={
            "Content-Type": "application/json",
            "Connect-Protocol-Version": "1",
            "x-antigravity-csrf-token": csrf,
        },
        method="POST",
    )
    try:
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        with opener.open(req, timeout=1.5) as resp:
            data = json.loads(resp.read().decode("utf-8", errors="replace"))
        title = ((data.get("annotations") or {}).get("title") or "").strip()
        return title
    except Exception:
        return ""


def shorten_file_path(raw_path: str, project_path: str = "") -> str:
    p = (raw_path or "").strip()
    if not p:
        return "unknown"
    proj = (project_path or "").rstrip("/")
    if proj and p.startswith(proj + "/"):
        return p[len(proj) + 1 :]
    for marker, prefix in (
        ("/builtin/skills/", "skills/"),
        ("/skills/", "skills/"),
        ("/.gemini/antigravity/brain/", "artifacts/"),
    ):
        idx = p.find(marker)
        if idx != -1:
            rest = p[idx + len(marker) :]
            if prefix == "artifacts/":
                # Strip leading <conversation-id>/ segment
                parts = rest.split("/", 1)
                rest = parts[1] if len(parts) > 1 else parts[0]
            return prefix + rest
    parts = [seg for seg in p.split("/") if seg]
    return "/".join(parts[-2:]) if len(parts) >= 2 else p


def analyze_transcript(
    steps: List[Dict[str, Any]],
    fallback_model: str = "",
    project_path: str = "",
) -> Optional[Dict[str, Any]]:
    planner_steps = [s for s in steps if s.get("type") == "PLANNER_RESPONSE"]
    if not planner_steps:
        return None

    first_pr = planner_steps[0]
    last_pr = planner_steps[-1]

    model_name = (last_pr.get("model") or fallback_model or "unknown").strip()
    context_window = get_context_window(model_name)

    first_step_idx = first_pr.get("step_index", 0)
    first_user_chars = sum(
        len(str(s.get("content") or ""))
        for s in steps
        if s.get("type") == "USER_INPUT" and s.get("step_index", 0) < first_step_idx
    )
    first_prompt_tokens = int(first_pr.get("input_tokens") or 0) + int(
        first_pr.get("cache_read_tokens") or 0
    )

    cur_in = int(last_pr.get("input_tokens") or 0)
    cur_cache = int(last_pr.get("cache_read_tokens") or 0)
    cur_out = int(last_pr.get("output_tokens") or 0)
    cur_context = cur_in + cur_cache + cur_out

    sys_baseline = max(0, first_prompt_tokens - (first_user_chars // 4))
    sys_baseline = min(sys_baseline, cur_context)

    total_in = sum(int(s.get("input_tokens") or 0) for s in planner_steps)
    total_cache = sum(int(s.get("cache_read_tokens") or 0) for s in planner_steps)
    total_out = sum(int(s.get("output_tokens") or 0) for s in planner_steps)

    # Calculate per-turn approximate cost using each turn's actual model
    input_cost_total = 0.0
    output_cost_total = 0.0
    for s in planner_steps:
        step_model = str(s.get("model") or model_name)
        in_rate, cache_rate, out_rate = get_model_pricing(step_model)
        s_in = int(s.get("input_tokens") or 0)
        s_cache = int(s.get("cache_read_tokens") or 0)
        s_out = int(s.get("output_tokens") or 0)
        input_cost_total += (s_in * in_rate + s_cache * cache_rate) / 1_000_000.0
        output_cost_total += (s_out * out_rate) / 1_000_000.0
    total_cost = input_cost_total + output_cost_total

    buckets: Dict[str, int] = {
        "Files": 0,
        "Shell tools": 0,
        "Other tools": 0,
        "Assistant": 0,
        "User": 0,
        "_system_injected": 0,
    }
    file_chars: Dict[str, int] = {}
    pending_tools: List[Tuple[str, str]] = []

    for s in steps:
        stype = s.get("type")
        if stype == "USER_INPUT":
            buckets["User"] += len(str(s.get("content") or ""))
        elif stype == "SYSTEM_MESSAGE":
            buckets["_system_injected"] += len(str(s.get("content") or ""))
        elif stype == "PLANNER_RESPONSE":
            buckets["Assistant"] += len(str(s.get("content") or "")) + len(
                str(s.get("thinking") or "")
            )
            tcs = s.get("tool_calls") or []
            pending_tools = []
            for tc in tcs:
                tname = str(tc.get("name") or "")
                args = tc.get("args") or {}
                fpath = ""
                if isinstance(args, dict):
                    fpath = str(
                        args.get("Path")
                        or args.get("path")
                        or args.get("TargetFile")
                        or args.get("AbsolutePath")
                        or ""
                    )
                pending_tools.append((tname, fpath))
                tc_len = len(json.dumps(tc))
                if tname in FILE_TOOLS:
                    buckets["Files"] += tc_len
                    if fpath:
                        short = shorten_file_path(fpath, project_path)
                        file_chars[short] = file_chars.get(short, 0) + tc_len
                elif tname in SHELL_TOOLS:
                    buckets["Shell tools"] += tc_len
                else:
                    buckets["Other tools"] += tc_len
        elif stype == "GENERIC":
            tname, fpath = pending_tools.pop(0) if pending_tools else ("", "")
            clen = len(str(s.get("content") or ""))
            if tname in FILE_TOOLS:
                buckets["Files"] += clen
                if fpath:
                    short = shorten_file_path(fpath, project_path)
                    file_chars[short] = file_chars.get(short, 0) + clen
            elif tname in SHELL_TOOLS or "exit_code" in s:
                buckets["Shell tools"] += clen
            else:
                buckets["Other tools"] += clen

    non_sys_tokens = max(0, cur_context - sys_baseline)
    total_chars = sum(buckets.values())

    scaled: Dict[str, int] = {}
    if total_chars > 0:
        for k, v in buckets.items():
            scaled[k] = round(non_sys_tokens * (v / total_chars))
    else:
        for k in buckets:
            scaled[k] = 0

    sys_injected = scaled.pop("_system_injected", 0)
    scaled["System prompt"] = sys_baseline + sys_injected

    distribution: List[Tuple[str, int, float, float]] = []
    for label, tok in sorted(scaled.items(), key=lambda kv: -kv[1]):
        if tok <= 0:
            continue
        share = (tok / cur_context) if cur_context > 0 else 0.0
        pct = share * 100.0
        cat_cost = input_cost_total * share
        if label == "Assistant":
            cat_cost += output_cost_total
        distribution.append((label, tok, pct, cat_cost))

    # Per-file breakdown scaled to the Files bucket tokens & cost
    files_total_tok = scaled.get("Files", 0)
    files_total_chars = sum(file_chars.values())
    file_breakdown: List[Tuple[str, int, float, float]] = []
    if files_total_tok > 0 and files_total_chars > 0:
        for fpath, fch in sorted(file_chars.items(), key=lambda kv: -kv[1]):
            ftok = round(files_total_tok * (fch / files_total_chars))
            if ftok <= 0:
                continue
            fshare = (ftok / cur_context) if cur_context > 0 else 0.0
            fpct = fshare * 100.0
            fcost = input_cost_total * fshare
            file_breakdown.append((fpath, ftok, fpct, fcost))

    # Extract fallback title & <=50-word description
    first_user_text = ""
    for s in steps:
        if s.get("type") == "USER_INPUT":
            first_user_text = extract_user_request_text(str(s.get("content") or ""))
            if first_user_text:
                break

    last_assistant_text = ""
    for s in reversed(planner_steps):
        c = clean_markdown(str(s.get("content") or ""))
        if c:
            last_assistant_text = c
            break

    return {
        "model": model_name,
        "context_window": context_window,
        "cur_context": cur_context,
        "context_left": max(0, context_window - cur_context),
        "context_pct": (cur_context / context_window * 100.0) if context_window > 0 else 0.0,
        "distribution": distribution,
        "file_breakdown": file_breakdown,
        "total_in": total_in,
        "total_cache": total_cache,
        "total_out": total_out,
        "total_cost": total_cost,
        "first_user_text": first_user_text,
        "last_assistant_text": last_assistant_text,
    }


def build_telegram_payload(
    hook_input: Dict[str, Any],
    chat_id: str,
    remote_url: str = "",
    root_conv_id: str = "",
) -> Optional[List[Dict[str, Any]]]:
    if hook_input.get("fullyIdle", True) is False:
        return None

    reason = (hook_input.get("terminationReason") or "NO_TOOL_CALL").strip()
    if reason == "USER_CANCELED":
        return None

    conv_id = (hook_input.get("conversationId") or "").strip()
    if root_conv_id and conv_id and root_conv_id.strip() != conv_id:
        return None

    workspaces = hook_input.get("workspacePaths") or []
    project_path = workspaces[0] if workspaces else (hook_input.get("cwd") or "")
    project_name = os.path.basename(str(project_path).rstrip("/")) or "Workspace"

    transcript_path = resolve_transcript_path(str(hook_input.get("transcriptPath") or ""))
    steps = load_transcript(transcript_path)
    stats = analyze_transcript(
        steps,
        fallback_model=str(hook_input.get("modelName") or ""),
        project_path=str(project_path),
    )

    # Short session name
    title = fetch_conversation_title(conv_id)
    if not title:
        fallback_src = (
            (stats["first_user_text"] if stats else "")
            or extract_user_request_text(str(hook_input.get("lastUserInput") or ""))
        )
        title = truncate_words(fallback_src, max_words=8) if fallback_src else "Antigravity Session"

    # Short description (<= 50 words)
    summary_src = (
        (stats["last_assistant_text"] if stats and stats.get("last_assistant_text") else "")
        or extract_user_request_text(str(hook_input.get("lastUserInput") or ""))
    )
    summary = truncate_words(summary_src, max_words=50) if summary_src else ""

    err_text = " ".join(str(hook_input.get("error") or "").split())
    if len(err_text) > 160:
        err_text = err_text[:157] + "…"

    status_icon = "✅" if reason == "NO_TOOL_CALL" else "⚠️"
    status_suffix = "" if reason == "NO_TOOL_CALL" else f" ({reason})"

    lines: List[str] = [
        f"{status_icon} <b>{html.escape(title)}</b>{html.escape(status_suffix)}",
    ]

    meta_parts = [f"<code>{html.escape(project_name)}</code>"]
    if stats and stats.get("model"):
        meta_parts.append(f"<code>{html.escape(stats['model'])}</code>")
    lines.append("📁 " + " · ".join(meta_parts))

    if summary:
        lines.append("")
        lines.append(f"📝 <b>Summary:</b> {html.escape(summary)}")

    if err_text:
        lines.append(f"❗️ <b>Error:</b> <code>{html.escape(err_text)}</code>")

    if stats and stats["cur_context"] > 0:
        cur_ctx = stats["cur_context"]
        ctx_win = stats["context_window"]
        ctx_left = stats["context_left"]
        ctx_pct = stats["context_pct"]
        bar = progress_bar(cur_ctx / ctx_win if ctx_win > 0 else 0.0)

        lines.append("")
        lines.append(
            f"📊 <b>Context:</b> {format_tokens(cur_ctx)} / {format_tokens(ctx_win)} "
            f"({ctx_pct:.1f}% used · <b>{format_tokens(ctx_left)} left</b>)"
        )
        lines.append(f"<code>{bar}</code>")

        if stats["distribution"]:
            lines.append("")
            lines.append(
                f"🧩 <b>Token distribution (est. {html.escape(format_usd(stats['total_cost']))}):</b>"
            )
            for label, tok, pct, cat_cost in stats["distribution"]:
                lines.append(
                    f"• {html.escape(label)}: {format_tokens(tok)} "
                    f"({pct:.1f}% · {html.escape(format_usd(cat_cost))})"
                )
                if label == "Files" and stats.get("file_breakdown"):
                    for fpath, ftok, fpct, fcost in stats["file_breakdown"]:
                        lines.append(
                            f"  ↳ <code>{html.escape(fpath)}</code> — "
                            f"{format_tokens(ftok)} ({fpct:.1f}% · {html.escape(format_usd(fcost))})"
                        )

        total_prompt = stats["total_in"] + stats["total_cache"]
        cache_pct = (stats["total_cache"] / total_prompt * 100.0) if total_prompt > 0 else 0.0
        lines.append("")
        lines.append(
            f"⚡ <b>Cumulative:</b> {format_tokens(stats['total_in'])} in · "
            f"{format_tokens(stats['total_cache'])} cached ({cache_pct:.0f}%) · "
            f"{format_tokens(stats['total_out'])} out · "
            f"<b>{html.escape(format_usd(stats['total_cost']))}</b>"
        )

    if conv_id:
        lines.append(f"🆔 <code>{html.escape(conv_id)}</code>")

    remote = (remote_url or "").strip()
    if remote:
        base = remote.split("?")[0].rstrip("/")
        if not base.startswith("http://") and not base.startswith("https://"):
            base = f"https://antigravity.google.com/r/{base.lstrip('/')}"
        if conv_id:
            encoded_target = urllib.parse.quote(f"c/{conv_id}", safe="")
            session_url = f"{base}?p={encoded_target}"
        else:
            session_url = base
    else:
        session_url = "https://antigravity.google.com"

    lines.append(
        f'🔗 <a href="{html.escape(session_url, quote=True)}">Open in Antigravity Remote</a>'
    )

    chunks: List[str] = []
    cur_lines: List[str] = []
    cur_len = 0
    for line in lines:
        add_len = len(line) + (1 if cur_lines else 0)
        if cur_lines and cur_len + add_len > 3900:
            chunks.append("\n".join(cur_lines))
            cur_lines = [line]
            cur_len = len(line)
        else:
            cur_lines.append(line)
            cur_len += add_len
    if cur_lines:
        chunks.append("\n".join(cur_lines))

    return [
        {
            "chat_id": chat_id,
            "text": chunk,
            "parse_mode": "HTML",
            "disable_web_page_preview": True,
        }
        for chunk in chunks
    ]


def main() -> int:
    raw = os.environ.get("HOOK_INPUT")
    if raw is None:
        raw = sys.stdin.read()
    if not raw.strip():
        return 0

    try:
        hook_input = json.loads(raw)
    except json.JSONDecodeError:
        return 0

    chat_id = (os.environ.get("CHAT_ID") or "").strip()
    if not chat_id:
        return 0

    payloads = build_telegram_payload(
        hook_input=hook_input,
        chat_id=chat_id,
        remote_url=os.environ.get("REMOTE_URL", ""),
        root_conv_id=os.environ.get("ROOT_CONV_ID", ""),
    )
    if not payloads:
        return 0

    for payload in payloads:
        print(json.dumps(payload))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
