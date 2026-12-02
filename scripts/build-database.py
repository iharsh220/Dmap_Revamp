"""Build the DMap 3 database: new schema + all legacy data migrated, as ONE importable SQL file.

    python3 scripts/build-database.py alembicdigilabs_Digi_dmap_2nd_dec_2026.sql
    -> database/import/dmap_full_import.sql   (import into an EMPTY database)

The legacy phpMyAdmin dump is parsed offline (nothing connects to a database). Legacy ids are
kept for every core record so links, files and logs stay traceable. Anything that cannot be
mapped 1:1 is written to `migration_exceptions` instead of being dropped silently.
"""
import argparse
import json
import os
import re
import tempfile
from collections import Counter, defaultdict
from datetime import datetime, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HEADER = re.compile(r"^INSERT INTO `([a-z_]+)` \((.+)\) VALUES\s*$")
VALUE = re.compile(r"'(?:\\.|[^'\\])*'|NULL|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?")
NULL = "NULL"

# job_role.id -> workflow role (drives access). Everyone else is a requester (PMT side).
WORKFLOW_ROLE = {"1": "admin", "2": "manager", "3": "manager", "4": "artist", "7": "viewer"}
METRIC_FIELDS = ("no_of_options_provided no_of_words_written options_submitted concept_work resize_work no_of_concepts "
                 "duration_minutes duration_seconds product_shoot no_of_products_shot shoot_setup no_of_resize "
                 "responsive_screen no_of_responsive_screen no_of_images_videos_audio").split()


# ----------------------------------------------------------------------------- parsing
def load_snapshot(path):
    """Parse every INSERT block of a phpMyAdmin dump into {table: [ {column: sql_literal} ]}."""
    rows = defaultdict(list)
    current = None
    with path.open(encoding="utf-8-sig") as source:
        for line in source:
            if current is None:
                match = HEADER.match(line)
                if match:
                    current = match[1]
                    columns = re.findall(r"`([a-z_][a-z_0-9]*)`", match[2])
                elif line.startswith("INSERT INTO"):
                    raise ValueError("Unsupported INSERT header: " + line[:80])
                continue
            line = line.rstrip()
            if not line.startswith("(") or not line.endswith(("),", ");")):
                raise ValueError(f"Unsupported tuple in {current}")
            fields = VALUE.findall(line[1:-2])
            if len(fields) != len(columns):
                raise ValueError(f"Column count mismatch in {current}")
            rows[current].append(dict(zip(columns, fields)))
            if line.endswith(";"):
                current = None
    if current is not None or not rows:
        raise ValueError("Incomplete or empty snapshot")
    return rows


def py(literal):
    """SQL literal -> Python value (str / None). Numbers stay strings."""
    if literal == NULL:
        return None
    if literal.startswith("'"):
        return re.sub(r"\\(.)", lambda m: {"n": "\n", "r": "\r", "t": "\t", "0": "\0"}.get(m[1], m[1]), literal[1:-1])
    return literal


def sql(value):
    """Python value -> SQL literal."""
    if value is None:
        return NULL
    if isinstance(value, bool):
        return "1" if value else "0"
    if isinstance(value, (int, float)):
        return str(value)
    text = str(value).replace("\\", "\\\\").replace("'", "\\'").replace("\n", "\\n").replace("\r", "\\r").replace("\0", "\\0")
    return "'" + text + "'"


def ts(literal):
    """Legacy datetime literal -> datetime or None (zero dates become None)."""
    value = py(literal)
    if not value or value.startswith("0000"):
        return None
    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d"):
        try:
            return datetime.strptime(value[:19], fmt)
        except ValueError:
            pass
    return None


def tsql(moment):
    return NULL if moment is None else sql(moment.strftime("%Y-%m-%d %H:%M:%S"))


def json_literal(literal):
    """Keep a legacy JSON text column only when it is valid JSON."""
    value = py(literal)
    if value in (None, ""):
        return NULL
    try:
        json.loads(value)
    except ValueError:
        return NULL
    return sql(value)


def blank(literal):
    value = py(literal)
    return value is None or value.strip() == ""


# ----------------------------------------------------------------------------- writer
class Writer:
    def __init__(self, out):
        self.out = out
        self.counts = Counter()

    def insert(self, table, columns, records, batch=200):
        pending = []
        for record in records:
            pending.append("(" + ", ".join(record) + ")")
            self.counts[table] += 1
            if len(pending) >= batch:
                self._flush(table, columns, pending)
        if pending:
            self._flush(table, columns, pending)

    def _flush(self, table, columns, pending):
        self.out.write(f"INSERT INTO `{table}` ({', '.join(columns)}) VALUES\n" + ",\n".join(pending) + ";\n")
        pending.clear()

    def raw(self, text):
        self.out.write(text)


# ----------------------------------------------------------------------------- build
def build(source, out):
    rows = load_snapshot(source)
    w = Writer(out)
    exceptions = []

    def exception(table, source_id, reason):
        exceptions.append([sql(table), source_id if source_id not in (None, NULL) else NULL, sql(reason[:255])])

    user_ids = {r["id"] for r in rows["users"]}
    user_role = {r["id"]: WORKFLOW_ROLE.get(r["job_role_id"], "requester") for r in rows["users"]}
    user_name = {r["id"]: py(r["name"]) for r in rows["users"]}

    def uid(literal):
        return literal if literal in user_ids else NULL

    def now_or(*candidates):
        for c in candidates:
            if c is not None:
                return c
        return None

    w.raw("-- DMap 3 full import: schema + migrated data + rules. Import into an EMPTY database.\n")
    w.raw("SET SESSION sql_mode = 'NO_AUTO_VALUE_ON_ZERO,NO_ENGINE_SUBSTITUTION';\n")
    w.raw((ROOT / "database/schema.sql").read_text())
    w.raw("\nSET FOREIGN_KEY_CHECKS = 1;\nSET UNIQUE_CHECKS = 1;\nSTART TRANSACTION;\n")

    # ---------------------------------------------------------------- organisation
    w.insert("departments", ["id", "name", "description", "is_active", "created_at", "updated_at"],
             ([r["id"], r["department_name"], r["description"], "IF(%s='inactive',0,1)" % r["state"],
               f"COALESCE({r['created_at']},CURRENT_TIMESTAMP)", f"COALESCE({r['updated_at']},CURRENT_TIMESTAMP)"] for r in rows["department"]))
    w.insert("divisions", ["id", "department_id", "name", "description", "is_active", "created_at", "updated_at"],
             ([r["id"], r["department_id"], r["title"], r["description"], "IF(%s='inactive',0,1)" % r["state"],
               f"COALESCE({r['created_at']},CURRENT_TIMESTAMP)", f"COALESCE({r['updated_at']},CURRENT_TIMESTAMP)"] for r in rows["division"]))
    w.insert("locations", ["id", "name", "type", "description", "is_active", "created_at", "updated_at"],
             ([r["id"], r["location_name"], r["type"], r["description"], "IF(%s='inactive',0,1)" % r["state"],
               f"COALESCE({r['created_at']},CURRENT_TIMESTAMP)", f"COALESCE({r['updated_at']},CURRENT_TIMESTAMP)"] for r in rows["location"]))
    w.insert("designations", ["id", "name", "category", "is_active", "created_at", "updated_at"],
             ([r["id"], r["designation_name"], r["designation_category"], "IF(%s='inactive',0,1)" % r["state"],
               f"COALESCE({r['created_at']},CURRENT_TIMESTAMP)", f"COALESCE({r['updated_at']},CURRENT_TIMESTAMP)"] for r in rows["designation"]))
    w.insert("job_roles", ["id", "department_id", "name", "level", "description", "workflow_role", "is_active", "created_at", "updated_at"],
             ([r["id"], r["department_id"], r["role_title"], r["level"], r["description"], sql(WORKFLOW_ROLE.get(r["id"], "requester")),
               "IF(%s='inactive',0,1)" % r["state"], f"COALESCE({r['created_at']},CURRENT_TIMESTAMP)",
               f"COALESCE({r['updated_at']},CURRENT_TIMESTAMP)"] for r in rows["job_role"]))

    def dedupe(table, items, key, label):
        seen = set()
        for r in items:
            k = tuple(r[f] for f in key)
            if k in seen:
                exception(label, r["id"], "duplicate link; first one kept")
                continue
            seen.add(k)
            yield r

    w.insert("designation_departments", ["id", "designation_id", "department_id", "created_at"],
             ([r["id"], r["designation_id"], r["department_id"], f"COALESCE({r['created_at']},CURRENT_TIMESTAMP)"]
              for r in dedupe("designation_departments", rows["designation_departments"], ("designation_id", "department_id"), "designation_departments")))
    w.insert("designation_job_roles", ["id", "designation_id", "job_role_id", "department_id", "created_at"],
             ([r["id"], r["designation_id"], r["jobrole_id"], r["department_id"], f"COALESCE({r['created_at']},CURRENT_TIMESTAMP)"]
              for r in dedupe("designation_jobroles", rows["designation_jobroles"], ("designation_id", "jobrole_id", "department_id"), "designation_jobroles")))
    w.insert("users", ["id", "name", "email", "phone", "password_hash", "department_id", "job_role_id", "designation_id", "location_id",
                       "email_verified", "account_status", "last_login_at", "failed_login_attempts", "locked_until",
                       "password_changed_at", "password_expires_at", "created_at", "updated_at"],
             ([r["id"], r["name"], r["email"], r["phone"], r["password"], r["department_id"], r["job_role_id"], r["designation_id"],
               r["location_id"], f"COALESCE({r['email_verified_status']},0)", f"COALESCE({r['account_status']},'pending')",
               r["last_login"], f"COALESCE({r['login_attempts']},0)", r["lock_until"], r["password_changed_at"],
               r["password_expires_at"], f"COALESCE({r['created_at']},CURRENT_TIMESTAMP)",
               f"COALESCE({r['updated_at']},CURRENT_TIMESTAMP)"] for r in rows["users"]))
    memberships = list(dedupe("user_divisions", rows["user_divisions"], ("user_id", "division_id"), "user_divisions"))
    user_divisions = defaultdict(set)
    for r in memberships:
        user_divisions[r["user_id"]].add(r["division_id"])
    w.insert("user_divisions", ["id", "user_id", "division_id", "joined_at"],
             ([r["id"], r["user_id"], r["division_id"], f"COALESCE({r['created_at']},CURRENT_TIMESTAMP)"] for r in memberships))

    # ---------------------------------------------------------------- catalogues
    for legacy, target, name_col in (("request_type", "request_types", "request_type"), ("project_type", "project_types", "project_type"),
                                     ("task_type", "task_types", "task_type"), ("issue_register", "change_types", "change_issue_type")):
        has_q = target != "request_types"
        cols = ["id", "name", "description"] + (["quantification"] if has_q else []) + ["created_at", "updated_at"]
        w.insert(target, cols, ([r["id"], r[name_col], r["description"]] + ([r["quantification"]] if has_q else []) +
                                [f"COALESCE({r['created_at']},CURRENT_TIMESTAMP)", f"COALESCE({r['updated_at']},CURRENT_TIMESTAMP)"]
                                for r in rows[legacy]))
    w.insert("request_type_divisions", ["id", "request_type_id", "division_id"],
             ([r["id"], r["request_id"], r["division_id"]] for r in dedupe("rtd", rows["request_division_reference"], ("request_id", "division_id"), "request_division_reference")))
    w.insert("request_type_project_types", ["id", "request_type_id", "project_type_id"],
             ([r["id"], r["request_id"], r["project_id"]] for r in dedupe("rtpt", rows["project_request_reference"], ("request_id", "project_id"), "project_request_reference")))
    w.insert("project_type_task_types", ["id", "project_type_id", "task_type_id"],
             ([r["id"], r["project_id"], r["task_id"]] for r in dedupe("pttt", rows["task_project_reference"], ("project_id", "task_id"), "task_project_reference")))
    w.insert("task_type_change_types", ["id", "task_type_id", "change_type_id"],
             ([r["id"], r["task_id"], r["change_issue_id"]] for r in dedupe("ttct", rows["change_issue_tasktype"], ("task_id", "change_issue_id"), "change_issue_tasktype")))
    w.insert("brief_options", ["id", "option_group", "label", "sort_order"],
             ([r["id"], r["type"], r["category"], r["id"]] for r in dedupe("bo", rows["about_project"], ("type", "category"), "about_project")))

    # ---------------------------------------------------------------- history indexes
    def by_key(table, key):
        index = defaultdict(list)
        for r in rows[table]:
            index[r[key]].append(r)
        for items in index.values():
            items.sort(key=lambda r: (ts(r["created_at"]) or datetime.min, int(r["id"])))
        return index

    wr_hist = by_key("work_request_history", "work_request_id")
    task_hist = by_key("task_history", "task_id")
    issue_hist = by_key("issue_history", "issue_assignment_id")

    def last_event_time(events, actions):
        times = [ts(e["created_at"]) for e in events if py(e["action"]) in actions]
        return max([t for t in times if t], default=None)

    def first_actor(events, actions, filter_fn=lambda e: True):
        for e in events:
            if py(e["action"]) in actions and e["actor_id"] in user_ids and filter_fn(e):
                return e
        return None

    # ---------------------------------------------------------------- work requests
    work_requests = {r["id"]: r for r in rows["work_requests"]}

    def wr_records():
        for r in rows["work_requests"]:
            completed = last_event_time(wr_hist[r["id"]], {"completed", "auto_completed"}) if py(r["status"]) == "completed" else None
            yield [r["id"], r["user_id"], r["request_type_id"], r["project_id"], r["project_name"], r["brand"], r["description"],
                   json_literal(r["about_project"]), f"COALESCE({r['priority']},'medium')", f"COALESCE({r['status']},'pending')",
                   r["remarks"], r["requested_at"], tsql(completed), f"IF({r['notification_alert']}>0,1,0)", r["is_deleted"],
                   f"COALESCE({r['created_at']},{r['requested_at']},CURRENT_TIMESTAMP)", f"COALESCE({r['updated_at']},{r['created_at']},CURRENT_TIMESTAMP)"]

    w.insert("work_requests", ["id", "requester_id", "request_type_id", "project_type_id", "title", "brand", "description", "brief",
                               "priority", "status", "remarks", "requested_at", "completed_at", "needs_attention", "is_deleted",
                               "created_at", "updated_at"], wr_records())
    w.insert("work_request_managers", ["id", "work_request_id", "manager_id", "assigned_at"],
             ([r["id"], r["work_request_id"], r["manager_id"],
               f"COALESCE({r['created_at']},{work_requests[r['work_request_id']]['created_at']},CURRENT_TIMESTAMP)"] for r in rows["work_request_managers"]))
    w.insert("work_request_deferrals", ["id", "work_request_id", "manager_id", "reason", "message", "old_request_type_id", "new_request_type_id",
                                        "old_project_type_id", "new_project_type_id", "deferred_at", "resubmitted_at", "resubmitted_by", "resubmission_count"],
             ([r["id"], r["work_request_id"], r["manager_id"], r["reason"], r["message"], r["old_request_type_id"], r["new_request_type_id"],
               r["old_project_type_id"], r["new_project_type_id"], f"COALESCE({r['deferred_at']},{r['created_at']},CURRENT_TIMESTAMP)",
               r["client_resubmitted_at"], uid(r["resubmitted_by_user_id"]), f"COALESCE({r['resubmission_count']},0)"] for r in rows["work_request_deferrals"]))

    # ---------------------------------------------------------------- tasks
    tasks = {r["id"]: r for r in rows["tasks"]}
    task_creator = {}
    task_assignees = defaultdict(list)
    for a in rows["task_assignments"]:
        task_assignees[a["task_id"]].append(a)

    def task_records():
        for r in rows["tasks"]:
            events = task_hist[r["id"]]
            created = first_actor(events, {"created"})
            task_creator[r["id"]] = created["actor_id"] if created else NULL
            completed = last_event_time(events, {"pm_approved", "pm_approved_issue_linked_task"}) if py(r["review_stage"]) == "final_approved" else None
            shared = r["shared_with_client_at"] if r["shared_with_client_at"] != NULL else (
                r["updated_at"] if py(r["intimate_client"]) == "1" else NULL)
            yield [r["id"], r["work_request_id"], r["request_type_id"], r["task_type_id"], task_creator[r["id"]], r["task_name"], r["description"],
                   f"COALESCE({r['status']},'pending')", f"COALESCE({r['review_stage']},'not_started')", r["version"], r["deadline"],
                   r["start_date"], r["end_date"], f"COALESCE({r['intimate_team']},0)", shared, tsql(completed),
                   f"IF({r['notification_alert']}>0,1,0)", r["is_deleted"],
                   f"COALESCE({r['created_at']},CURRENT_TIMESTAMP)", f"COALESCE({r['updated_at']},{r['created_at']},CURRENT_TIMESTAMP)"]

    w.insert("tasks", ["id", "work_request_id", "request_type_id", "task_type_id", "created_by", "title", "description", "status",
                       "review_stage", "current_version", "deadline", "start_date", "end_date", "notify_team", "shared_with_pmt_at",
                       "completed_at", "needs_attention", "is_deleted", "created_at", "updated_at"], task_records())

    def assignment_meta(events, assignee, created_actor):
        assigned = first_actor(events, {"assigned"}, lambda e: e["assigned_to_user_id"] == assignee) or None
        by = assigned["actor_id"] if assigned else created_actor
        accepted = first_actor(events, {"accepted"}, lambda e: e["actor_id"] == assignee)
        return by, (ts(accepted["created_at"]) if accepted else None)

    def ta_records():
        for a in rows["task_assignments"]:
            by, accepted_at = assignment_meta(task_hist[a["task_id"]], a["user_id"], task_creator.get(a["task_id"], NULL))
            if by != NULL and by != a["user_id"] and not (user_divisions[by] & user_divisions[a["user_id"]]) and user_role.get(by) != "admin":
                exception("task_assignments", a["id"], "legacy assignment outside the assigner's divisions (kept; pre-dates rule)")
            yield [a["id"], a["task_id"], a["user_id"], by if by != a["user_id"] else NULL,
                   f"COALESCE({a['created_at']},CURRENT_TIMESTAMP)", tsql(accepted_at)]

    w.insert("task_assignments", ["id", "task_id", "assignee_id", "assigned_by", "assigned_at", "accepted_at"], ta_records())
    pairs = Counter((d["task_id"], d["dependency_task_id"]) for d in rows["task_dependencies"])
    w.insert("task_dependencies", ["id", "task_id", "depends_on_task_id", "created_at"],
             ([d["id"], d["task_id"], d["dependency_task_id"], f"COALESCE({d['created_at']},CURRENT_TIMESTAMP)"]
              for d in rows["task_dependencies"] if d["task_id"] != d["dependency_task_id"]))

    # ---------------------------------------------------------------- change requests
    changes = {}
    for r in rows["issue_assignments"]:
        if r["task_id"] in tasks:
            changes[r["id"]] = r
        else:
            exception("issue_assignments", r["id"], "change request without an existing task; not migrated")
    parents = {}
    for key, r in changes.items():
        parent = r["issue_id"]
        if parent == NULL:
            continue
        if parent == key or parent not in changes or changes[parent]["task_id"] != r["task_id"]:
            exception("issue_assignments", key, "parent change missing or on another task; parent link dropped")
        else:
            parents[key] = parent
    for key in list(parents):
        seen, cursor = {key}, parents[key]
        while cursor in parents and cursor not in seen:
            seen.add(cursor)
            cursor = parents[cursor]
        if cursor in seen:
            exception("issue_assignments", key, "parent chain forms a cycle; parent link dropped")
            del parents[key]

    def raised_role(user):
        role = user_role.get(user, "requester")
        return {"manager": "manager", "admin": "admin", "artist": "artist"}.get(role, "pmt")

    def change_records():
        for key, r in changes.items():
            completed = last_event_time(issue_hist[key], {"pm_approved"}) if py(r["review_stage"]) == "final_approved" else None
            shared = r["shared_with_client_at"] if r["shared_with_client_at"] != NULL else (
                r["updated_at"] if py(r["intimate_client"]) == "1" else NULL)
            yield [key, tasks[r["task_id"]]["work_request_id"], r["task_id"], r["requested_by_user_id"], sql(raised_role(r["requested_by_user_id"])),
                   r["version"], r["description"], f"COALESCE({r['status']},'m_pending')", f"COALESCE({r['review_stage']},'not_started')",
                   r["deadline"], r["start_date"], r["end_date"], f"COALESCE({r['intimate_team']},0)", shared, tsql(completed),
                   f"IF({r['notification_alert']}>0,1,0)", r["is_deleted"],
                   f"COALESCE({r['created_at']},CURRENT_TIMESTAMP)", f"COALESCE({r['updated_at']},{r['created_at']},CURRENT_TIMESTAMP)"]

    w.insert("change_requests", ["id", "work_request_id", "task_id", "raised_by", "raised_by_role", "version", "description", "status",
                                 "review_stage", "deadline", "start_date", "end_date", "notify_team", "shared_with_pmt_at", "completed_at",
                                 "needs_attention", "is_deleted", "created_at", "updated_at"], change_records())
    for key, parent in parents.items():
        w.raw(f"UPDATE change_requests SET parent_id = {parent}, updated_at = updated_at WHERE id = {key};\n")

    w.insert("change_request_types", ["id", "change_request_id", "change_type_id"],
             ([r["id"], r["issue_assignment_id"], r["issue_register_id"]]
              for r in dedupe("crt", (x for x in rows["issue_assignment_types"] if x["issue_assignment_id"] in changes),
                              ("issue_assignment_id", "issue_register_id"), "issue_assignment_types")))
    change_assignees = defaultdict(list)
    for a in rows["issue_user_assignments"]:
        if a["issue_assignment_id"] not in changes:
            exception("issue_user_assignments", a["id"], "assignment of an unmigrated change; not migrated")
            continue
        change_assignees[a["issue_assignment_id"]].append(a)

    def cra_records():
        for key, items in change_assignees.items():
            for a in items:
                by, accepted_at = assignment_meta(issue_hist[key], a["user_id"], NULL)
                if by != NULL and not (user_divisions[by] & user_divisions[a["user_id"]]) and user_role.get(by) != "admin":
                    exception("issue_user_assignments", a["id"], "legacy assignment outside the assigner's divisions (kept; pre-dates rule)")
                yield [a["id"], key, a["user_id"], by if by != a["user_id"] else NULL,
                       f"COALESCE({a['created_at']},CURRENT_TIMESTAMP)", tsql(accepted_at)]

    w.insert("change_request_assignments", ["id", "change_request_id", "assignee_id", "assigned_by", "assigned_at", "accepted_at"], cra_records())

    # ---------------------------------------------------------------- submissions
    # Each legacy "submitted" history event becomes one submission. Work that was clearly
    # submitted but has no event (older data) gets one reconstructed submission.
    task_docs = defaultdict(list)
    assignment_task = {a["id"]: a["task_id"] for a in rows["task_assignments"]}
    assignment_user = {a["id"]: a["user_id"] for a in rows["task_assignments"]}
    for d in rows["task_documents"]:
        task_docs[assignment_task[d["task_assignment_id"]]].append(d)
    change_assignment_change = {a["id"]: a["issue_assignment_id"] for items in change_assignees.values() for a in items}
    change_assignment_user = {a["id"]: a["user_id"] for items in change_assignees.values() for a in items}
    change_user_docs, change_pmt_docs = defaultdict(list), defaultdict(list)
    for d in rows["issue_documents"]:
        change = change_assignment_change.get(d["issue_user_assignment_id"])
        if change is None:
            exception("issue_documents", d["id"], "file of an unmigrated change; metadata not migrated")
            continue
        (change_pmt_docs if py(d["uploaded_by"]) == "pmt" else change_user_docs)[change].append(d)

    submissions = []          # dicts
    scope_subs = defaultdict(list)   # (task_id, change_id or None) -> [submission]
    next_sub = [1]

    def add_submission(task_id, change_id, version, by, at, reconstructed, legacy_event=None):
        scope = (task_id, change_id)
        sub = {"id": next_sub[0], "task_id": task_id, "change_id": change_id, "wr": tasks[task_id]["work_request_id"], "version": version,
               "attempt": sum(1 for s in scope_subs[scope] if s["version"] == version) + 1, "by": by, "at": at,
               "reconstructed": reconstructed, "reviews": [], "event": legacy_event}
        next_sub[0] += 1
        submissions.append(sub)
        scope_subs[scope].append(sub)
        return sub

    submitted_event_sub = {}
    for task_id, t in tasks.items():
        events = [e for e in task_hist[task_id] if py(e["action"]) == "submitted"]
        for e in events:
            sub = add_submission(task_id, None, py(t["version"]), uid(e["actor_id"]), ts(e["created_at"]) or ts(t["updated_at"]), False, e["id"])
            submitted_event_sub[("task_history", e["id"])] = sub["id"]
        needs = (py(t["status"]) == "completed" or py(t["review_stage"]) != "not_started" or task_docs[task_id] or not blank(t["link"]))
        if not events and needs:
            doc_times = [ts(d["uploaded_at"]) for d in task_docs[task_id] if ts(d["uploaded_at"])]
            at = min(doc_times) if doc_times else (ts(t["shared_with_client_at"]) or ts(t["updated_at"]) or ts(t["created_at"]))
            first = task_assignees[task_id][0]["user_id"] if task_assignees[task_id] else NULL
            add_submission(task_id, None, py(t["version"]), first, at, True)
    for key, c in changes.items():
        events = [e for e in issue_hist[key] if py(e["action"]) == "submitted"]
        for e in events:
            sub = add_submission(c["task_id"], key, py(c["version"]), uid(e["actor_id"]), ts(e["created_at"]) or ts(c["updated_at"]), False, e["id"])
            submitted_event_sub[("issue_history", e["id"])] = sub["id"]
        needs = (py(c["status"]) == "completed" or py(c["review_stage"]) != "not_started" or change_user_docs[key] or not blank(c["link"]))
        if not events and needs:
            doc_times = [ts(d["uploaded_at"]) for d in change_user_docs[key] if ts(d["uploaded_at"])]
            at = min(doc_times) if doc_times else (ts(c["shared_with_client_at"]) or ts(c["updated_at"]) or ts(c["created_at"]))
            first = change_assignees[key][0]["user_id"] if change_assignees[key] else NULL
            add_submission(c["task_id"], key, py(c["version"]), first, at, True)

    def pick_submission(scope, moment, before=False):
        """Submission a file/review belongs to. Files: first submission at/after upload (10 min slack).
        Reviews: last submission at/before the review."""
        subs = scope_subs.get(scope) or []
        if not subs:
            return None
        if moment is None:
            return subs[-1]
        if before:
            prior = [s for s in subs if s["at"] and s["at"] <= moment + timedelta(minutes=2)]
            return prior[-1] if prior else subs[0]
        later = [s for s in subs if s["at"] and s["at"] >= moment - timedelta(minutes=10)]
        return later[0] if later else subs[-1]

    # ---------------------------------------------------------------- reviews
    reviews = []
    for r in rows["task_review_history"]:
        if r["task_id"] not in tasks:
            exception("task_review_history", r["id"], "review of a missing task; not migrated")
            continue
        at = ts(r["created_at"])
        sub = pick_submission((r["task_id"], None), at, before=True)
        reviews.append({"wr": tasks[r["task_id"]]["work_request_id"], "task": r["task_id"], "change": None, "sub": sub,
                        "stage": "manager" if py(r["reviewer_type"]) == "manager" else "pmt", "by": uid(r["reviewer_id"]),
                        "decision": "approved" if py(r["action"]) == "approved" else "changes_requested",
                        "comment": r["comments"], "created": NULL, "at": at or ts(r["updated_at"]), "legacy": ("task_review_history", r["id"])})
    change_review_actions = {"manager_approved": ("manager", "approved"), "manager_change_requested": ("manager", "changes_requested"),
                             "pm_approved": ("pmt", "approved"), "child_change_request_created": ("pmt", "changes_requested")}
    for key, c in changes.items():
        for e in issue_hist[key]:
            mapping = change_review_actions.get(py(e["action"]))
            if not mapping:
                continue
            at = ts(e["created_at"])
            created = e["related_issue_id"] if mapping[1] == "changes_requested" and e["related_issue_id"] in changes else NULL
            reviews.append({"wr": tasks[c["task_id"]]["work_request_id"], "task": c["task_id"], "change": key,
                            "sub": pick_submission((c["task_id"], key), at, before=True), "stage": mapping[0], "by": uid(e["actor_id"]),
                            "decision": mapping[1], "comment": e["comments"], "created": created, "at": at, "legacy": ("issue_history", e["id"])})
    for rv in reviews:
        if rv["sub"]:
            rv["sub"]["reviews"].append(rv)

    # Outcome of each submission: from its reviews, else from the work item's current stage.
    stage_outcome = {"not_started": "pending_manager", "manager_review": "pending_manager", "pm_review": "pending_pmt",
                     "final_approved": "approved", "change_requested": "changes_requested"}
    for scope, subs in scope_subs.items():
        item = changes[scope[1]] if scope[1] else tasks[scope[0]]
        for index, s in enumerate(subs):
            last = sorted(s["reviews"], key=lambda r: r["at"] or datetime.min)[-1] if s["reviews"] else None
            if last:
                s["outcome"] = ("approved" if last["stage"] == "pmt" else "pending_pmt") if last["decision"] == "approved" else "changes_requested"
            elif index == len(subs) - 1:
                s["outcome"] = stage_outcome.get(py(item["review_stage"]) or "not_started", "pending_manager")
            else:
                s["outcome"] = "superseded"

    def sub_records():
        for s in submissions:
            scope = (s["task_id"], s["change_id"])
            item = changes[s["change_id"]] if s["change_id"] else tasks[s["task_id"]]
            is_last = scope_subs[scope][-1] is s
            metrics = None
            notes = NULL
            if is_last:
                metrics = {f: int(float(py(item[f]) or 0)) for f in METRIC_FIELDS if py(item.get(f, NULL))}
                metrics = {k: v for k, v in metrics.items() if v} or None
                notes = item["comments"]
            yield [str(s["id"]), s["wr"], s["task_id"], s["change_id"] or NULL, sql(s["version"]), str(s["attempt"]),
                   s["by"] if s["by"] in user_ids else NULL, tsql(s["at"] or datetime(2000, 1, 1)), notes,
                   sql(json.dumps(metrics)) if metrics else NULL, sql(s["outcome"]), "1" if s["reconstructed"] else "0"]

    w.insert("submissions", ["id", "work_request_id", "task_id", "change_request_id", "version", "attempt", "submitted_by",
                             "submitted_at", "notes", "metrics", "outcome", "is_reconstructed"], sub_records())
    w.insert("reviews", ["work_request_id", "task_id", "change_request_id", "submission_id", "stage", "reviewer_id", "decision",
                         "comment", "created_change_request_id", "reviewed_at"],
             ([rv["wr"], rv["task"], rv["change"] or NULL, str(rv["sub"]["id"]) if rv["sub"] else NULL, sql(rv["stage"]), rv["by"],
               sql(rv["decision"]), rv["comment"], rv["created"], tsql(rv["at"] or datetime(2000, 1, 1))] for rv in reviews))

    # ---------------------------------------------------------------- attachments
    def file_row(wr, task, change, sub, context, d, by, role, version, source):
        return [wr, task, change, sub, sql(context), "'file'", d["document_name"], d["document_path"], d["document_type"],
                f"IF({d['document_size']}>=0,{d['document_size']},NULL)", NULL, version, by if by in user_ids else NULL, sql(role),
                f"COALESCE({d['status']},'uploaded')", f"COALESCE({d['uploaded_at']},CURRENT_TIMESTAMP)", sql(source), d["id"]]

    def attachment_records():
        for d in rows["work_request_documents"]:
            wr = work_requests[d["work_request_id"]]
            yield file_row(d["work_request_id"], NULL, NULL, NULL, "request_brief", d, wr["user_id"], "pmt", NULL, "work_request_documents")
        for task_id, docs in task_docs.items():
            for d in docs:
                sub = pick_submission((task_id, None), ts(d["uploaded_at"]))
                if not sub:
                    exception("task_documents", d["id"], "file without a submission; not migrated")
                    continue
                yield file_row(tasks[task_id]["work_request_id"], task_id, NULL, str(sub["id"]), "submission", d,
                               assignment_user.get(d["task_assignment_id"], NULL), "artist", d["version"], "task_documents")
        for key, docs in change_user_docs.items():
            c = changes[key]
            for d in docs:
                sub = pick_submission((c["task_id"], key), ts(d["uploaded_at"]))
                if not sub:
                    exception("issue_documents", d["id"], "file without a submission; not migrated")
                    continue
                yield file_row(tasks[c["task_id"]]["work_request_id"], c["task_id"], key, str(sub["id"]), "submission", d,
                               change_assignment_user.get(d["issue_user_assignment_id"], NULL), "artist", d["version"], "issue_documents")
        for key, docs in change_pmt_docs.items():
            c = changes[key]
            for d in docs:
                yield file_row(tasks[c["task_id"]]["work_request_id"], c["task_id"], key, NULL, "change_brief", d,
                               c["requested_by_user_id"], "pmt", d["version"], "issue_documents")
        for scope, subs in scope_subs.items():
            item = changes[scope[1]] if scope[1] else tasks[scope[0]]
            if blank(item["link"]):
                continue
            last = subs[-1]
            yield [last["wr"], scope[0], scope[1] or NULL, str(last["id"]), "'submission'", "'link'", NULL, NULL, NULL, NULL,
                   sql(py(item["link"]).strip()[:1000]), item["version"], last["by"] if last["by"] in user_ids else NULL, "'artist'",
                   "'uploaded'", tsql(last["at"] or datetime(2000, 1, 1)), sql("issue_assignments" if scope[1] else "tasks"), scope[1] or scope[0]]

    w.insert("attachments", ["work_request_id", "task_id", "change_request_id", "submission_id", "context", "kind", "file_name",
                             "storage_path", "mime_type", "size_bytes", "url", "version", "uploaded_by", "uploader_role",
                             "upload_status", "uploaded_at", "legacy_source", "legacy_id"], attachment_records())

    # ---------------------------------------------------------------- activity logs
    def actor_role(e):
        kind = py(e["actor_type"]) or "system"
        if kind in ("system", "admin", "manager"):
            return kind
        role = user_role.get(e["actor_id"], "requester")
        return {"artist": "artist", "manager": "manager", "admin": "admin"}.get(role, "pmt")

    def details(e, extra):
        parts = []
        for field in ("previous_data", "next_data", "changes"):
            if e.get(field, NULL) != NULL and json_literal(e[field]) != NULL:
                parts.append(f"'{field}', JSON_EXTRACT({e[field]}, '$')")
        for field in ("previous_review", "new_review", "related_user_name", "assigned_to_user_name") + extra:
            if e.get(field, NULL) != NULL:
                parts.append(f"'{field}', {e[field]}")
        return "JSON_OBJECT(" + ", ".join(parts) + ")" if parts else NULL

    def log_records():
        for table, entity in (("work_request_history", "work_request"), ("task_history", "task"), ("issue_history", "change_request")):
            for e in rows[table]:
                change = e.get("issue_assignment_id", NULL)
                if change != NULL and change not in changes:
                    exception(table, e["id"], "log of an unmigrated change; not migrated")
                    continue
                task = changes[change]["task_id"] if change != NULL else e.get("task_id", NULL)
                if task != NULL and task not in tasks:
                    exception(table, e["id"], "log of a missing task; not migrated")
                    continue
                wr = tasks[task]["work_request_id"] if task != NULL else e["work_request_id"]
                if wr not in work_requests:
                    exception(table, e["id"], "log of a missing request; not migrated")
                    continue
                related = e.get("related_user_id", NULL)
                if related == NULL:
                    related = e.get("assigned_to_user_id", NULL)
                extra = tuple(f for f in ("related_manager_id", "related_task_id", "related_issue_id", "parent_issue_id") if f in e)
                yield [wr, task, change, str(submitted_event_sub.get((table, e["id"]))) if (table, e["id"]) in submitted_event_sub else NULL,
                       sql(entity), e["action"], uid(e["actor_id"]), sql(actor_role(e)), e["actor_name"],
                       e["previous_status"], e["new_status"], e.get("previous_review_stage", NULL), e.get("new_review_stage", NULL),
                       uid(related), e["comments"], details(e, extra), f"COALESCE({e['created_at']},CURRENT_TIMESTAMP)", sql(table), e["id"]]

    w.insert("activity_logs", ["work_request_id", "task_id", "change_request_id", "submission_id", "entity", "action", "actor_id",
                               "actor_role", "actor_name", "from_status", "to_status", "from_review_stage", "to_review_stage",
                               "related_user_id", "comment", "details", "created_at", "legacy_source", "legacy_id"], log_records())

    # ---------------------------------------------------------------- feedback & reminders
    w.insert("task_feedback", ["id", "work_request_id", "task_id", "author_id", "rating_functionality", "rating_timeliness", "rating_communication",
                               "recommendation_score", "comments", "question", "functionality_comment", "timeliness_comment",
                               "communication_comment", "is_deleted", "created_at", "updated_at"],
             ([f["id"], tasks[f["task_id"]]["work_request_id"], f["task_id"], f["user_id"], f["rating_functionality"], f["rating_timeliness"],
               f["rating_communication"], f["recommendation_score"], f["comments"], f["question"], f["rating_functionality_comment"],
               f["rating_timeliness_comment"], f["rating_communication_comment"], f["is_deleted"],
               f"COALESCE({f['created_at']},CURRENT_TIMESTAMP)", f"COALESCE({f['updated_at']},CURRENT_TIMESTAMP)"]
              for f in rows["feedbacks"] if f["task_id"] in tasks))

    def reminder_records():
        for r in rows["pm_review_reminder_history"]:
            if r["work_request_id"] not in work_requests or r["user_id"] not in user_ids:
                exception("pm_review_reminder_history", r["id"], "reminder for a missing request/user; not migrated")
                continue
            yield [r["id"], r["work_request_id"], r["user_id"], r["task_id"] if r["task_id"] in tasks else NULL,
                   r["issue_assignment_id"] if r["issue_assignment_id"] in changes else NULL, r["reminder_type"], f"COALESCE({r['items_count']},0)",
                   json_literal(r["items_data"]), r["email_status"], f"COALESCE({r['sent_at']},{r['created_at']},CURRENT_TIMESTAMP)"]

    w.insert("review_reminders", ["id", "work_request_id", "recipient_id", "task_id", "change_request_id", "reminder_type", "items_count",
                                  "items", "email_status", "sent_at"], reminder_records())

    # ---------------------------------------------------------------- other modules
    w.insert("division_activities", ["id", "division_id", "created_by", "name", "audience", "starts_on", "ends_on", "activity_url", "data_url",
                                     "description", "remarks", "active", "created_at", "updated_at"],
             ([r["id"], r["division_id"], uid(r["created_user_id"]), r["activity_name"], r["visible_to"], r["start_date"], r["end_date"],
               r["activity_link"], r["data_link"], r["description"], r["comment"], f"IF({r['activity_status']}>0,1,0)",
               f"COALESCE({r['created_at']},CURRENT_TIMESTAMP)", f"COALESCE({r['updated_at']},CURRENT_TIMESTAMP)"] for r in rows["activity"]))

    def leave_records():
        for r in rows["leaves"]:
            if r["user_id"] not in user_ids:
                exception("leaves", r["id"], "leave of a missing user; not migrated")
                continue
            start, end = r["from_date"], r["to_date"]
            if (py(end) or "") < (py(start) or ""):
                exception("leaves", r["id"], "to_date before from_date; dates swapped")
                start, end = end, start
            yield [r["id"], r["user_id"], start, end, r["leave_day_type"], r["leave_type"], r["status"], r["leave_reason"],
                   f"COALESCE({r['days_count']},1)", r["reason"], r["remark"], r["checker_remark"], r["is_deleted"],
                   f"COALESCE({r['created_at']},CURRENT_TIMESTAMP)", f"COALESCE({r['updated_at']},CURRENT_TIMESTAMP)"]

    w.insert("leaves", ["id", "user_id", "from_date", "to_date", "day_type", "leave_type", "informed", "leave_reason", "days_count",
                        "reason", "remark", "checker_remark", "is_deleted", "created_at", "updated_at"], leave_records())
    w.insert("file_imports", ["module", "source_file", "file_size", "file_type", "job_id", "status", "rows_processed", "imported_at"],
             [["'leaves'", r["source_file"], r["file_size"], r["file_type"], r["upload_job_id"], r["status"], r["rows_processed"], r["created_at"]]
              for r in rows["leave_history"]] +
             [["'rate_cards'", r["source_file"], r["file_size"], r["file_type"], r["upload_job_id"],
               f"IF({r['status']} IN ('success','failed','partial'),{r['status']},'success')", r["rows_processed"], r["uploaded_at"]]
              for r in rows["master_card_history"]])
    w.insert("rate_cards", ["id", "division_id", "task_type_id", "financial_year", "unit_basis", "new_work_rate", "change_rate", "concept_charge",
                            "ai_charge", "resize_page_rate", "last_moment_charge", "created_at", "updated_at"],
             ([r["id"], r["division_id"], r["task_type_id"], r["financial_year"], r["unit_basis"], r["new_work_rate"], r["changes_rate"],
               r["concept_charge"], r["ai_charges"], r["no_of_resize_pages"], r["last_moment"],
               f"COALESCE({r['created_at']},CURRENT_TIMESTAMP)", f"COALESCE({r['updated_at']},CURRENT_TIMESTAMP)"] for r in rows["master_card"]))
    w.insert("master_data_requests", ["id", "requested_by", "entity", "action", "target_id", "target_label", "title", "details", "status",
                                      "admin_remark", "resolved_by", "resolved_at", "email_status", "created_at", "updated_at"],
             ([r["id"], r["requested_by"], r["entity"], r["action"], r["target_id"], r["target_label"], r["title"], r["details"], r["status"],
               r["admin_remark"], uid(r["resolved_by"]), r["resolved_at"], r["email_status"],
               f"COALESCE({r['created_at']},CURRENT_TIMESTAMP)", f"COALESCE({r['updated_at']},CURRENT_TIMESTAMP)"] for r in rows["master_data_requests"]))
    w.insert("master_data_request_logs", ["id", "request_id", "action", "actor_id", "actor_name", "from_status", "to_status", "remark", "created_at"],
             ([r["id"], r["request_id"], r["action"], uid(r["actor_id"]), r["actor_name"], r["from_status"], r["to_status"], r["remark"],
               f"COALESCE({r['created_at']},CURRENT_TIMESTAMP)"] for r in rows["master_data_request_history"]))
    sales_rows = rows["sales"]
    for column, label in (("email_id", "email"), ("sap_code", "SAP code")):
        keys = [(py(row[column]) or "").strip().casefold() for row in sales_rows]
        duplicates = Counter(key for key in keys if key)
        for row, key in zip(sales_rows, keys, strict=True):
            if duplicates[key] > 1:
                exception("sales", row["id"], f"duplicate {label}; directory record preserved")
    w.insert("sales_users", ["id", "division_id", "emp_code", "name", "level", "hq", "region", "zone", "sap_code", "am_sap_code", "rm_sap_code",
                             "zm_sap_code", "mobile", "email", "email_verified", "password_hash", "account_status", "last_login_at",
                             "failed_login_attempts", "locked_until", "password_changed_at", "password_expires_at", "created_at", "updated_at"],
             ([r["id"], r["division_id"], r["emp_code"], r["emp_name"], r["level"], r["hq"], r["region"], r["zone"], r["sap_code"],
               r["am_sapcode"], r["rm_sapcode"], r["zm_sapcode"], r["mobile_number"], r["email_id"], f"COALESCE({r['email_verified_status']},0)",
               r["password"], f"COALESCE({r['account_status']},'pending')", r["last_login"], f"COALESCE({r['login_attempts']},0)",
               r["lock_until"], r["password_changed_at"], r["password_expires_at"],
               f"COALESCE({r['created_at']},CURRENT_TIMESTAMP)", f"COALESCE({r['updated_at']},CURRENT_TIMESTAMP)"] for r in sales_rows))
    w.insert("doctors", ["id", "division_id", "name", "pcode", "sap_code", "speciality", "prescriber_status"],
             ([r["id"], r["division_id"], r["dr_name"], r["dr_pcode"], r["sap_code"], r["speciality"], r["prescriber_status"]] for r in rows.get("doctors", [])))
    w.insert("work_reports", ["id", "user_id", "division_id", "task_type_id", "work_name", "work_type", "start_date", "end_date", "work_count",
                              "status", "remark", "created_at", "updated_at"],
             ([r["id"], r["user_id"], r["division_id"], r["task_type_id"], r["work_name"], r["work_type"], r["start_date"], r["end_date"],
               f"GREATEST(COALESCE({r['no_of_work']},0),0)", r["status"], r["remark"],
               f"COALESCE({r['created_at']},CURRENT_TIMESTAMP)", f"COALESCE({r['updated_at']},CURRENT_TIMESTAMP)"] for r in rows["work_reports"]))
    w.insert("weekly_report_states", ["id", "division_id", "state", "updated_by", "created_at", "updated_at"],
             ([r["id"], r["division_id"], f"COALESCE({json_literal(r['state'])},'{{}}')", uid(r["updated_by"]),
               f"COALESCE({r['created_at']},CURRENT_TIMESTAMP)", f"COALESCE({r['updated_at']},CURRENT_TIMESTAMP)"]
              for r in dedupe("wrs", rows["weekly_report_states"], ("division_id",), "weekly_report_states")))

    w.insert("migration_exceptions", ["source_table", "source_id", "reason"], exceptions)
    w.raw("COMMIT;\n\n")
    w.raw((ROOT / "database/schema_rules.sql").read_text())
    return w.counts, exceptions


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("snapshot", type=Path, help="Legacy phpMyAdmin SQL dump")
    parser.add_argument("--output", type=Path, default=ROOT / "database/import/dmap_full_import.sql")
    args = parser.parse_args()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    descriptor, temporary = tempfile.mkstemp(dir=args.output.parent, prefix=".build.", suffix=".tmp")
    try:
        with os.fdopen(descriptor, "w", encoding="utf-8") as output:
            counts, exceptions = build(args.snapshot, output)
        os.chmod(temporary, 0o600)
        os.replace(temporary, args.output)
    finally:
        Path(temporary).unlink(missing_ok=True)
    print(f"Written {args.output}")
    for table, count in sorted(counts.items()):
        print(f"  {table:<28} {count:>7}")
    reasons = Counter((e[0], e[2]) for e in exceptions)
    print(f"Migration exceptions: {len(exceptions)}")
    for (table, reason), count in reasons.most_common():
        print(f"  {count:>6}  {table} {reason}")


if __name__ == "__main__":
    main()
