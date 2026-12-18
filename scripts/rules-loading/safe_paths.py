"""Command-line paths for the rules-loading scripts.

A path is accepted when it resolves, with symlinks followed, to a place inside the folder that holds this repository
(where a sibling clone such as ../benefit-and-tax-rules sits) or inside the system temp folder. Anything else, such as
../../etc or a symlink that leaves those folders, stops the script before it reads or writes a file.
"""
import os
import tempfile
from pathlib import Path

ALLOWED_ROOTS = (
    Path(os.path.realpath(Path(__file__).resolve().parents[3])),
    Path(os.path.realpath(tempfile.gettempdir())),
)


def checked_path(raw: str) -> Path:
    """The resolved path for a command-line argument, or a stop with a message if it leaves the allowed folders."""
    if '\0' in raw:
        raise SystemExit('A path must not contain a NUL character.')
    resolved = Path(os.path.realpath(raw))
    if not any(resolved == root or root in resolved.parents for root in ALLOWED_ROOTS):
        folders = ' or '.join(str(root) for root in ALLOWED_ROOTS)
        raise SystemExit(f'{raw} resolves to {resolved}, outside {folders}.')
    return resolved
