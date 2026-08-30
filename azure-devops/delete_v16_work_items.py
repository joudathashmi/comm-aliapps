#!/usr/bin/env python3
"""
Delete V16 work items from Azure DevOps (Commercely).

Usage:
  export ADO_ORG="your-org-name"          # from https://dev.azure.com/YOUR-ORG/...
  export ADO_PROJECT="Commercely"
  export ADO_PAT="your-personal-access-token"   # Work Items: Read, write, & manage
  python3 delete_v16_work_items.py

Optional:
  export ADO_ID_START=144
  export ADO_ID_END=274
"""

from __future__ import annotations

import base64
import os
import sys
import urllib.error
import urllib.request

ORG = os.environ.get("ADO_ORG", "").strip()
PROJECT = os.environ.get("ADO_PROJECT", "Commercely").strip()
PAT = os.environ.get("ADO_PAT", "").strip()
ID_START = int(os.environ.get("ADO_ID_START", "144"))
ID_END = int(os.environ.get("ADO_ID_END", "274"))

API = "7.1"


def die(msg: str) -> None:
    print(f"ERROR: {msg}", file=sys.stderr)
    sys.exit(1)


def auth_header(pat: str) -> str:
    token = base64.b64encode(f":{pat}".encode()).decode()
    return f"Basic {token}"


def delete_work_item(org: str, project: str, wid: int, pat: str) -> tuple[bool, str]:
    # destroy=true skips recycle bin (permanent). Use destroy=false to soft-delete.
    url = (
        f"https://dev.azure.com/{org}/{urllib.request.quote(project)}"
        f"/_apis/wit/workitems/{wid}?destroy=true&api-version={API}"
    )
    req = urllib.request.Request(url, method="DELETE")
    req.add_header("Authorization", auth_header(pat))
    try:
        with urllib.request.urlopen(req) as resp:
            return True, f"HTTP {resp.status}"
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="replace")
        return False, f"HTTP {e.code}: {body[:200]}"
    except Exception as e:  # noqa: BLE001
        return False, str(e)


def main() -> None:
    if not ORG:
        die('Set ADO_ORG (the name in https://dev.azure.com/ADO_ORG/...)')
    if not PAT:
        die("Set ADO_PAT (Azure DevOps PAT with Work Items Read/Write/Manage)")

    print(f"Org={ORG} Project={PROJECT} IDs={ID_START}..{ID_END}")
    print("This PERMANENTLY deletes these work items (destroy=true).")
    confirm = input('Type DELETE to continue: ').strip()
    if confirm != "DELETE":
        die("Cancelled.")

    ok = fail = skip = 0
    for wid in range(ID_START, ID_END + 1):
        success, msg = delete_work_item(ORG, PROJECT, wid, PAT)
        if success:
            ok += 1
            print(f"Deleted {wid}")
        elif "404" in msg:
            skip += 1
            print(f"Skip {wid} (not found)")
        else:
            fail += 1
            print(f"Fail {wid}: {msg}")

    print(f"\nDone. deleted={ok} missing={skip} failed={fail}")


if __name__ == "__main__":
    main()
