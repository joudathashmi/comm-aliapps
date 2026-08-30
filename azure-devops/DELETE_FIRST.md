# Delete existing V16 work items (do this first)

Your IDs from the import are roughly **144 → 274** (project **Commercely**).

---

## Option A — Delete in the Azure DevOps website

1. **Boards → Queries →** open your V16 query → **Results** → **Run query**
2. Click the **first** row
3. Scroll to the **last** row
4. **Shift + click** the last row → status should say **“103 selected”** (or 131), not “1 selected”
5. **Right‑click** any blue/selected row
6. Click **Delete** → confirm
7. If it only deletes a few: select the next remaining block with Shift again and Delete again (ADO is limited)
8. Empty recycle bin (optional, permanent):
   - Bottom left **Project settings** is wrong place
   - Go to **Boards → Work items** → **Recycle bin** (or org recycle bin) → **Empty**

Repeat Shift-select + Delete until the query returns **0 items**.

---

## Option B — Script (deletes all IDs in one go)

1. In Azure DevOps: user icon → **Personal access tokens** → **New Token**
   - Scopes: **Work Items** → **Read, write, & manage**
2. In Terminal:

```bash
cd /Users/joudathashmi/Downloads/v7-copy-43b2236f/azure-devops
export ADO_ORG="YOUR_ORG_NAME"      # from https://dev.azure.com/YOUR_ORG_NAME/...
export ADO_PROJECT="Commercely"
export ADO_PAT="paste-your-pat-here"
python3 delete_v16_work_items.py
```

3. Type `DELETE` when asked.

If your first/last IDs differ:

```bash
export ADO_ID_START=144
export ADO_ID_END=274
```

---

## After delete = 0 items

Re-import **`V16_AzureDevOps_Import.csv`** (Epic → Issue → Task hierarchy).  
Then check nesting under **Boards → Backlogs → Epics** (expand ▸).

Tell me your org name (the part after `dev.azure.com/`) if you want me to walk the script with you.
