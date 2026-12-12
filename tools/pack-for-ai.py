#!/usr/bin/env python3
"""
Упаковщик текстового проекта в несколько бандлов для анализа ИИ.

Скрипт лежит в <project>/tools/pack-for-ai.py.
По умолчанию сохраняет бандлы в <project>/temp/ (см. OUT_DIR_NAME).

Примеры:
  python pack-for-ai.py
  python pack-for-ai.py "D:\\work\\textgame-js"
  python pack-for-ai.py "D:\\work\\textgame-js" --out-dir .\\ai-bundles
  python pack-for-ai.py . --max-chars 300000 --max-file-size 3000000
  python pack-for-ai.py . --dry-run

По умолчанию создаёт (в <project>/temp/):
  out-core.txt, out-ui.txt, out-css.txt,
  out-content-locations.txt,
  out-content-dialogues-1.txt, out-content-dialogues-2.txt,
  out-content-data.txt,
  out-mechanics.txt,
  out-tests.txt, out-docs.txt,
  out-all-1.txt, out-all-2.txt
  (out-all-N — смысловые группы, см. ALL_BUNDLE_GROUPS)
"""

from __future__ import annotations

import argparse
import os
import re
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable


# ---------- Пути (легко поменять) ----------

# Каталог, в котором лежит этот скрипт (tools/).
TOOLS_DIR_NAME = "tools"

# Каталог для результатов, относительно корня проекта.
# По умолчанию <project>/temp. Можно поменять на "ai-bundles", "out" и т.п.
OUT_DIR_NAME = "temp"

# Фолбэк, если скрипт запущен не из <project>/tools/.
DEFAULT_PROJECT_PATH = r"D:\work\textgame-js"

# Имя этого скрипта — исключается из бандлов, чтобы не попасть в анализ.
THIS_SCRIPT_NAME = "pack-for-ai.py"


TEXT_EXTENSIONS = {
    ".md", ".txt", ".json", ".ini", ".cfg", ".conf",
    ".html", ".htm", ".xhtml",
    ".js", ".mjs", ".cjs", ".ts", ".jsx", ".tsx",
    ".css", ".scss", ".sass", ".less",
    ".py", ".java", ".c", ".h", ".cpp", ".hpp", ".cs",
    ".go", ".rs", ".rb", ".php", ".lua",
    ".sh", ".bat", ".ps1",
    ".xml", ".yaml", ".yml", ".toml",
    ".sql", ".env", ".gitignore", ".editorconfig",
    ".svg", ".vue", ".svelte",
}

SKIP_DIRS = {
    ".git", ".svn", ".hg", "node_modules", "bower_components",
    "__pycache__", ".venv", "venv", "env", ".env",
    "dist", "build", ".idea", ".vscode",
    ".next", ".nuxt", "target", "bin", "obj",
    "assets",
    OUT_DIR_NAME,
}

DEFAULT_OUTPUT_NAMES = (
    "out-core.txt",
    "out-ui.txt",
    "out-css.txt",
    "out-content-locations.txt",
    "out-content-dialogues-1.txt",
    "out-content-dialogues-2.txt",
    "out-content-data.txt",
    "out-mechanics.txt",
    "out-tests.txt",
    "out-docs.txt",
    "out-all-1.txt",
    "out-all-2.txt",
)

SKIP_FILES = set(DEFAULT_OUTPUT_NAMES) | {
    "out.txt", "out-js.txt", "out-all.txt",
    "package-lock.json", "yarn.lock", "pnpm-lock.yaml",
    "tsconfig.tsbuildinfo",
    THIS_SCRIPT_NAME,
}

SKIP_FILE_PATTERNS = (
    re.compile(r"\.min\.(?:js|css)$", re.IGNORECASE),
    re.compile(r"\.map$", re.IGNORECASE),
    re.compile(r"^out-all-\d+\.txt$", re.IGNORECASE),
)

# tracks.js удалён из проекта — упоминать больше нечего.
DEFAULT_MENTION_ONLY = set()

PRIORITY = {
    "index.html": 0,
    # rules
    "js/rules/rules.js": 10,
    "js/rules/rules-conditions.js": 11,
    "js/rules/rules-effects.js": 12,
    "js/rules/rules-stats.js": 13,
    "js/rules/rules-magic.js": 14,
    # save
    "js/save/save.js": 20,
    # game (движок)
    "js/game/game.js": 30,
    "js/game/game-state.js": 31,
    "js/game/game-viewmodel.js": 32,
    "js/game/game-viewmodel-quests.js": 33,
    "js/game/game-viewmodel-inventory.js": 34,
    "js/game/game-viewmodel-character.js": 35,
    "js/game/game-viewmodel-dialogue.js": 36,
    "js/game/game-viewmodel-equipment.js": 37,
    "js/game/game-actions.js": 38,
    "js/game/game-commands.js": 39,
    "js/game/game-cheats.js": 40,
    "js/game/game-dialogue.js": 41,
    "js/game/game-save.js": 42,
    # mechanics
    "js/mechanics/grading.js": 45,
    "js/mechanics/stipend.js": 46,
    "js/mechanics/magic.js": 47,
    # ui
    "js/ui/ui-core.js": 50,
    "js/ui/ui.js": 51,
    "js/ui/ui-theme.js": 52,
    "js/ui/ui-status.js": 53,
    "js/ui/ui-log.js": 54,
    "js/ui/ui-gameover.js": 55,
    "js/ui/ui-info.js": 56,
    "js/ui/ui-actions.js": 57,
    "js/ui/ui-location.js": 58,
    "js/ui/ui-dialogue.js": 59,
    "js/ui/ui-dialog.js": 60,
    "js/ui/ui-settings.js": 61,
    "js/ui/ui-side.js": 70,
    "js/ui/ui-controls.js": 71,
    "js/ui/ui-drawer.js": 72,
    "js/ui/ui-mainmenu.js": 73,
    # settings
    "js/settings/settings.js": 80,
    # data
    "js/data/data.js": 90,
    "js/data/data-validation.js": 91,
    "js/data/character.js": 92,
    "js/data/items.js": 93,
    "js/data/quests.js": 94,
    "js/data/stats.js": 95,
    "js/data/magic-effects.js": 96,
    "js/data/spells.js": 97,
    "js/data/equipment-slots.js": 98,
    "js/data/equipment.js": 99,
    # css
    "css/styles-base.css": 200,
    "css/styles-location.css": 201,
    "css/styles-actions.css": 202,
    "css/styles-log.css": 203,
    "css/styles-info.css": 204,
    "css/styles-side.css": 205,
    "css/styles-controls.css": 206,
    "css/styles-dialog.css": 207,
    "css/styles-footer.css": 208,
    "css/styles-responsive.css": 209,
    "css/styles-mainmenu.css": 210,
    "css/styles-theme-light.css": 211,
}
PRIORITY_DEFAULT = 1000

CORE_FILES = {
    "index.html",
    "js/rules/rules.js",
    "js/rules/rules-conditions.js",
    "js/rules/rules-effects.js",
    "js/rules/rules-stats.js",
    "js/rules/rules-magic.js",
    "js/save/save.js",
    "js/game/game.js",
    "js/game/game-state.js",
    "js/game/game-viewmodel.js",
    "js/game/game-viewmodel-quests.js",
    "js/game/game-viewmodel-inventory.js",
    "js/game/game-viewmodel-character.js",
    "js/game/game-viewmodel-dialogue.js",
    "js/game/game-viewmodel-equipment.js",
    "js/game/game-actions.js",
    "js/game/game-commands.js",
    "js/game/game-cheats.js",
    "js/game/game-dialogue.js",
    "js/game/game-save.js",
    "js/ui/ui-core.js",
    "js/ui/ui.js",
    "js/data/data.js",
    "js/settings/settings.js",
}

UI_EXTRA_FILES = {
    "js/ui/ui-side.js",
    "js/ui/ui-controls.js",
    "js/ui/ui-drawer.js",
    "js/ui/ui-mainmenu.js",
    "js/ui/ui-theme.js",
    "js/ui/ui-status.js",
    "js/ui/ui-log.js",
    "js/ui/ui-gameover.js",
    "js/ui/ui-info.js",
    "js/ui/ui-actions.js",
    "js/ui/ui-location.js",
    "js/ui/ui-dialogue.js",
    "js/ui/ui-dialog.js",
    "js/ui/ui-settings.js",
}

CONTENT_DATA_FILES = {
    "js/data/character.js",
    "js/data/data-validation.js",
    "js/data/items.js",
    "js/data/quests.js",
    "js/data/stats.js",
    "js/data/magic-effects.js",
    "js/data/spells.js",
    "js/data/equipment-slots.js",
    "js/data/equipment.js",
}

MECHANICS_FILES = {
    "js/mechanics/grading.js",
    "js/mechanics/stipend.js",
    "js/mechanics/magic.js",
}

DIALOGUES_PART_1 = {
    "js/data/dialogues/hinako.js",
    "js/data/dialogues/hitori.js",
    "js/data/dialogues/niko.js",
}
DIALOGUES_PART_2 = {
    "js/data/dialogues/rin.js",
    "js/data/dialogues/ritsu.js",
    "js/data/dialogues/secretary.js",
    "js/data/dialogues/yui.js",
}

DOCS_FILES = {"README.md", "TESTING.md", ".gitignore"}

BUNDLE_SPECS = (
    (
        "out-core.txt",
        "CORE — каркас: правила (вкл. stats, magic), сохранение, движок, "
        "view-модель (вкл. equipment), базовый UI, data.js, settings",
        "core",
    ),
    (
        "out-ui.txt",
        "UI — компоненты интерфейса (JS)",
        "ui",
    ),
    (
        "out-css.txt",
        "CSS — стили интерфейса",
        "css",
    ),
    (
        "out-content-locations.txt",
        "CONTENT: LOCATIONS — локации",
        "content-locations",
    ),
    (
        "out-content-dialogues-1.txt",
        "CONTENT: DIALOGUES (часть 1) — hinako, hitori, niko",
        "content-dialogues-1",
    ),
    (
        "out-content-dialogues-2.txt",
        "CONTENT: DIALOGUES (часть 2) — rin, ritsu, secretary, yui",
        "content-dialogues-2",
    ),
    (
        "out-content-data.txt",
        "CONTENT: DATA — character, validation, items, quests, "
        "stats, magic-effects, spells, equipment-slots, equipment",
        "content-data",
    ),
    (
        "out-mechanics.txt",
        "MECHANICS — игровые механики (стипендия, оценки, magic)",
        "mechanics",
    ),
    (
        "out-tests.txt",
        "TESTS — автотесты проекта",
        "tests",
    ),
    (
        "out-docs.txt",
        "DOCS — README, TESTING, .gitignore",
        "docs",
    ),
)

# out-all делится по смыслу на части. Каждая часть — свой файл,
# внутри — объединение kind-ов из bundle_matches.
# Файлы, попавшие в специализированные бандлы (css/, tests/, dialogues/),
# в all-группы не дублируются — они уже есть в своих бандлах:
#   css/                → out-css.txt
#   tests/              → out-tests.txt
#   js/data/dialogues/  → out-content-dialogues-1.txt / -2.txt
ALL_BUNDLE_GROUPS = (
    (
        "out-all-1.txt",
        "ALL (часть 1) — каркас, движок, UI, механики",
        {"core", "ui", "mechanics"},
    ),
    (
        "out-all-2.txt",
        "ALL (часть 2) — контент: данные, локации, docs",
        {"content-data", "content-locations", "docs"},
    ),
)


@dataclass
class ScanStats:
    found: int = 0
    skipped_size: int = 0
    skipped_read: int = 0
    skipped_binary: int = 0
    skipped_output: int = 0


@dataclass
class BundleStats:
    written: int = 0
    skipped_by_budget: int = 0
    total_chars: int = 0
    parts: int = 1


def detect_default_project() -> str:
    """
    Определяет корень проекта:
      - если скрипт лежит в <project>/tools/pack-for-ai.py — вернуть <project>;
      - иначе — DEFAULT_PROJECT_PATH.
    """
    try:
        here = Path(__file__).resolve()
    except NameError:
        return DEFAULT_PROJECT_PATH
    if here.parent.name == TOOLS_DIR_NAME:
        candidate = here.parent.parent
        if (candidate / "index.html").exists() or (candidate / "js").is_dir():
            return str(candidate)
    return DEFAULT_PROJECT_PATH


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Собрать текстовые файлы проекта в бандлы для анализа ИИ."
    )
    parser.add_argument("project", nargs="?", default=detect_default_project(),
                        help="корень проекта (по умолчанию: родитель каталога tools/ или DEFAULT_PROJECT_PATH)")
    parser.add_argument("--out-dir", default=None,
                        help=f"каталог для результатов (по умолчанию: <project>/{OUT_DIR_NAME})")
    parser.add_argument("--max-chars", type=int, default=300_000,
                        help="максимум символов содержимого на один бандл (по умолчанию: 300000)")
    parser.add_argument("--max-file-size", type=int, default=2 * 1024 * 1024,
                        help="максимальный размер одного файла в байтах (по умолчанию: 2097152)")
    parser.add_argument("--max-list-entries", type=int, default=3000,
                        help="максимум строк в оглавлении (по умолчанию: 3000)")
    parser.add_argument("--mention-only", action="append", default=None, metavar="REL_PATH",
                        help="добавить путь в список упоминаемых, но не читаемых файлов; можно повторять")
    parser.add_argument("--no-default-mentions", action="store_true",
                        help="не добавлять стандартный MENTION_ONLY")
    parser.add_argument("--dry-run", action="store_true",
                        help="показать состав сборок и статистику, не записывая файлы")
    parser.add_argument("--quiet", action="store_true",
                        help="не печатать список файлов, только итоговую сводку")
    args = parser.parse_args()

    if args.max_chars < 1:
        parser.error("--max-chars должен быть больше нуля")
    if args.max_file_size < 1:
        parser.error("--max-file-size должен быть больше нуля")
    if args.max_list_entries < 1:
        parser.error("--max-list-entries должен быть больше нуля")
    return args


def resolve_out_dir(project_path: Path, out_dir_arg: str | None) -> Path:
    if out_dir_arg:
        return Path(out_dir_arg).expanduser().resolve()
    return (project_path / OUT_DIR_NAME).resolve()


def is_inside(path: Path, root: Path) -> bool:
    try:
        path.resolve().relative_to(root.resolve())
        return True
    except ValueError:
        return False


def is_skipped_file(name: str) -> bool:
    return name in SKIP_FILES or any(pattern.search(name) for pattern in SKIP_FILE_PATTERNS)


def is_text_file(path: Path) -> bool:
    if is_skipped_file(path.name):
        return False
    if path.suffix.lower() in TEXT_EXTENSIONS:
        return True
    return path.suffix == "" and path.name.lower() in {".gitignore", ".env", ".editorconfig"}


def iter_text_files(root: Path, max_file_size: int, stats: ScanStats, out_dir: Path) -> Iterable[Path]:
    for dirpath, dirnames, filenames in os.walk(root, followlinks=False):
        current = Path(dirpath)
        dirnames[:] = sorted(
            name for name in dirnames
            if name not in SKIP_DIRS
            and not (current / name).is_symlink()
            and not is_inside(current / name, out_dir)
        )
        for name in sorted(filenames):
            path = current / name
            if not is_text_file(path) or path.is_symlink():
                continue
            if is_inside(path, out_dir):
                stats.skipped_output += 1
                continue
            try:
                if path.stat().st_size > max_file_size:
                    stats.skipped_size += 1
                    continue
            except OSError:
                stats.skipped_read += 1
                continue
            stats.found += 1
            yield path


def safe_read(path: Path) -> tuple[str | None, str | None]:
    try:
        raw = path.read_bytes()
    except OSError:
        return None, "read"
    if b"\x00" in raw:
        return None, "binary"
    for encoding in ("utf-8-sig", "cp1251"):
        try:
            return raw.decode(encoding), None
        except UnicodeDecodeError:
            pass
    return raw.decode("utf-8", errors="replace"), None


def priority_key(path: Path, root: Path) -> tuple[int, str]:
    rel = path.relative_to(root).as_posix()
    return PRIORITY.get(rel, PRIORITY_DEFAULT), rel.casefold()


def bundle_matches(kind: str, rel: str, mention_only: set[str] | None = None) -> bool:
    if kind == "core":
        return rel in CORE_FILES
    if kind == "ui":
        return rel in UI_EXTRA_FILES
    if kind == "css":
        return rel.startswith("css/")
    if kind == "content-locations":
        return rel.startswith("js/data/locations/")
    if kind == "content-dialogues-1":
        return rel in DIALOGUES_PART_1
    if kind == "content-dialogues-2":
        return rel in DIALOGUES_PART_2
    if kind == "content-data":
        return rel in CONTENT_DATA_FILES
    if kind == "mechanics":
        return rel in MECHANICS_FILES
    if kind == "tests":
        return rel.startswith("tests/")
    if kind == "docs":
        return rel in DOCS_FILES
    raise ValueError(f"Неизвестный тип сборки: {kind}")


def build_toc(root: Path, files: list[Path], max_entries: int, mention_only: set[str]) -> str:
    lines: list[str] = []
    for index, path in enumerate(files[:max_entries], 1):
        rel = path.relative_to(root).as_posix()
        try:
            size = path.stat().st_size
        except OSError:
            size = 0
        lines.append(f"{index:>4}. {rel}  ({size:,} B)")
    if len(files) > max_entries:
        lines.append(f"... (оглавление сокращено: показано {max_entries} из {len(files)} файлов)")
    if mention_only:
        lines.extend(["", "# Упомянуты, но намеренно не прочитаны:"])
        lines.extend(f"    {item}" for item in sorted(mention_only))
    return "\n".join(lines)


def _read_file_payload(root: Path, path: Path) -> tuple[str | None, str | None]:
    rel = path.relative_to(root).as_posix()
    content, error = safe_read(path)
    if error is not None:
        return None, error
    assert content is not None
    header = f"\n### FILE: {rel}\n"
    separator = "" if not content or content.endswith("\n") else "\n"
    return f"{header}{content}{separator}", None


def write_bundle(
    root: Path,
    out_path: Path,
    files: list[Path],
    *,
    title: str,
    max_chars: int,
    max_list_entries: int,
    mention_only: set[str],
    dry_run: bool,
    split_if_needed: bool = False,
) -> BundleStats:
    stats = BundleStats()

    payloads: list[tuple[str, str]] = []
    for path in files:
        block, error = _read_file_payload(root, path)
        if block is None:
            continue
        rel = path.relative_to(root).as_posix()
        payloads.append((rel, block))

    def make_prefix(part_files_rels: list[str], part_title: str) -> str:
        toc_lines = [f"{i:>4}. {rel}" for i, rel in enumerate(part_files_rels, 1)]
        if mention_only:
            toc_lines.extend(["", "# Упомянуты, но намеренно не прочитаны:"])
            toc_lines.extend(f"    {item}" for item in sorted(mention_only))
        toc = "\n".join(toc_lines)
        return (
            f"PROJECT: {root.name}\n"
            f"BUNDLE: {part_title}\n"
            f"FILES:  {len(part_files_rels)}\n\n"
            f"### TABLE OF CONTENTS (output order)\n\n"
            f"{toc}\n\n"
            f"### FILES CONTENT\n\n"
        )

    if not split_if_needed:
        prefix = make_prefix([rel for rel, _ in payloads], title)
        parts = [prefix]
        total = len(prefix)
        written = 0
        skipped = 0
        for rel, block in payloads:
            if total + len(block) > max_chars:
                skipped += 1
                continue
            parts.append(block)
            total += len(block)
            written += 1

        if skipped:
            note = f"\n... (пропущено файлов из-за лимита MAX_CHARS={max_chars}: {skipped})\n"
            if total + len(note) <= max_chars:
                parts.append(note)
                total += len(note)

        if not dry_run:
            out_path.parent.mkdir(parents=True, exist_ok=True)
            out_path.write_text("".join(parts), encoding="utf-8", newline="\n")

        stats.written = written
        stats.skipped_by_budget = skipped
        stats.total_chars = total
        stats.parts = 1
        return stats

    chunks: list[list[tuple[str, str]]] = []
    current: list[tuple[str, str]] = []
    current_chars = 0
    for rel, block in payloads:
        reserve = 4096
        if current and current_chars + len(block) + reserve > max_chars:
            chunks.append(current)
            current = []
            current_chars = 0
        current.append((rel, block))
        current_chars += len(block)
    if current:
        chunks.append(current)

    total_chars = 0
    total_written = 0
    total_skipped = 0
    for idx, chunk in enumerate(chunks, 1):
        part_path = out_path.with_name(f"{out_path.stem}-{idx}{out_path.suffix}")
        rels = [rel for rel, _ in chunk]
        part_title = f"{title} (часть {idx}/{len(chunks)})"
        prefix = make_prefix(rels, part_title)
        body_parts = [prefix]
        total = len(prefix)
        written = 0
        skipped = 0
        for rel, block in chunk:
            if total + len(block) > max_chars:
                skipped += 1
                continue
            body_parts.append(block)
            total += len(block)
            written += 1
        if not dry_run:
            part_path.parent.mkdir(parents=True, exist_ok=True)
            part_path.write_text("".join(body_parts), encoding="utf-8", newline="\n")
        total_chars += total
        total_written += written
        total_skipped += skipped

    stats.written = total_written
    stats.skipped_by_budget = total_skipped
    stats.total_chars = total_chars
    stats.parts = len(chunks)
    return stats


def main() -> int:
    args = parse_args()
    root = Path(args.project).expanduser().resolve()
    out_dir = resolve_out_dir(root, args.out_dir)

    if not root.exists():
        print(f"Ошибка: путь не найден: {root}", file=sys.stderr)
        return 2
    if not root.is_dir():
        print(f"Ошибка: это не каталог: {root}", file=sys.stderr)
        return 2

    mention_only = set()
    if not args.no_default_mentions:
        mention_only.update(DEFAULT_MENTION_ONLY)
    mention_only.update(item.replace("\\", "/") for item in (args.mention_only or []))

    scan_stats = ScanStats()
    all_files = list(iter_text_files(root, args.max_file_size, scan_stats, out_dir))
    all_files.sort(key=lambda path: priority_key(path, root))

    print(f"Проект: {root}")
    print(f"Каталог вывода: {out_dir}")
    print(f"Найдено текстовых файлов: {len(all_files)}")
    print(
        f"Пропущено при обходе: слишком большие={scan_stats.skipped_size}, "
        f"ошибка доступа={scan_stats.skipped_read}, "
        f"файлы из каталога вывода={scan_stats.skipped_output}"
    )
    print("-" * 76)

    def report(name: str, stats: BundleStats, n_files: int) -> None:
        mode = "план" if args.dry_run else "готово"
        parts_info = f" частей={stats.parts}" if stats.parts > 1 else ""
        print(
            f"{name:<32} {mode:<7} "
            f"файлов={stats.written:<4} "
            f"символов={stats.total_chars:<8} "
            f"не вошло={stats.skipped_by_budget}"
            f"{parts_info}"
        )

    for filename, title, kind in BUNDLE_SPECS:
        files = [
            path for path in all_files
            if bundle_matches(kind, path.relative_to(root).as_posix(), mention_only)
        ]
        target = out_dir / filename
        stats = write_bundle(
            root, target, files,
            title=title,
            max_chars=args.max_chars,
            max_list_entries=args.max_list_entries,
            mention_only=mention_only,
            dry_run=args.dry_run,
            split_if_needed=False,
        )
        report(filename, stats, len(files))
        if not args.quiet:
            for path in files:
                print(f"  - {path.relative_to(root).as_posix()}")

    for filename, title, kinds in ALL_BUNDLE_GROUPS:
        files = [
            path for path in all_files
            if any(
                bundle_matches(kind, path.relative_to(root).as_posix(), mention_only)
                for kind in kinds
            )
        ]
        target = out_dir / filename
        stats = write_bundle(
            root, target, files,
            title=title,
            max_chars=args.max_chars,
            max_list_entries=args.max_list_entries,
            mention_only=mention_only,
            dry_run=args.dry_run,
            split_if_needed=False,
        )
        report(filename, stats, len(files))
        if not args.quiet:
            for path in files:
                print(f"  - {path.relative_to(root).as_posix()}")

    if args.dry_run:
        print("\nПредварительный просмотр завершён. Файлы не записывались.")
        print(f"Были бы сохранены в: {out_dir}")
    else:
        print(f"\nБандлы сохранены в: {out_dir}")

    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except SystemExit:
        raise
    except Exception:
        import traceback
        traceback.print_exc()
        raise