"""Generate the DMap v2 schema and mapped snapshot as one MariaDB import."""
import argparse
from collections import Counter, defaultdict
from pathlib import Path
import os
import re
import tempfile

HEADER = re.compile(r"^INSERT INTO `([a-z_]+)` \((.+)\) VALUES\s*$")
VALUE = re.compile(r"'(?:\\.|[^'\\])*'|NULL|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?")
NULL = "NULL"


def load_snapshot(path):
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
                    raise ValueError("Unsupported INSERT header")
                continue
            line = line.rstrip()
            if not line.startswith("(") or not line.endswith(("),", ");")):
                raise ValueError(f"Unsupported tuple in {current}")
            fields = VALUE.findall(line[1:-2])
            if len(fields) != len(columns) or not re.fullmatch(
                r"(?:%s)(?:,\s*(?:%s))*" % (VALUE.pattern, VALUE.pattern), line[1:-2]
            ):
                raise ValueError(f"Unsupported values in {current}")
            rows[current].append(dict(zip(columns, fields)))
            if line.endswith(";"):
                current = None
    if current is not None or not rows:
        raise ValueError("Incomplete or empty snapshot")
    return rows


def mapped(row, spec):
    return [row[field] for field in spec.split()]


def json_details(row, fields):
    parts = [f"'{field}', {row[field]}" for field in sorted(fields) if field in row]
    return "JSON_OBJECT(" + ", ".join(parts) + ")"


def insert(out, table, columns, records):
    pending = []
    for record in records:
        pending.append("(" + ", ".join(record) + ")")
        if len(pending) >= 40:
            out.write(f"INSERT INTO `{table}` ({columns}) VALUES\n" + ",\n".join(pending) + ";\n")
            pending.clear()
    if pending:
        out.write(f"INSERT INTO `{table}` ({columns}) VALUES\n" + ",\n".join(pending) + ";\n")


def build(source, out):
    rows = load_snapshot(source)
    exceptions = []
    totals = Counter()

    def exception(table, row, reason):
        exceptions.append([f"'{table}'", row["id"], f"'{reason}'"])

    def copy(source_table, target, columns, fields, pair=None):
        seen = set()

        def records():
            for row in rows[source_table]:
                if pair:
                    key = tuple(row[field] for field in pair)
                    if key in seen:
                        exception(source_table, row, "duplicate relationship; first link retained")
                        continue
                    seen.add(key)
                totals[target] += 1
                yield mapped(row, fields)

        insert(out, target, columns, records())
        return seen

    out.write("SET SESSION sql_mode = 'STRICT_TRANS_TABLES,NO_ENGINE_SUBSTITUTION';\n")
    out.write((Path(__file__).resolve().parents[1] / "database/redesign/schema.sql").read_text())
    out.write("\nSTART TRANSACTION;\n")
    copy("department", "departments", "id,name", "id department_name")
    copy("job_role", "job_roles", "id,name,department_id", "id role_title department_id")
    copy("division", "divisions", "id,name,department_id", "id title department_id")
    insert(out, "users", "id,name,email,password_hash,department_id,job_role_id,email_verified,account_status,locked_until,password_expires_at",
           (mapped(r, "id name email password department_id job_role_id") +
            [f"COALESCE({r['email_verified_status']},0)", f"COALESCE({r['account_status']},'pending')"] +
            mapped(r, "lock_until password_expires_at") for r in rows["users"]))
    copy("user_divisions", "user_division_memberships", "id,user_id,division_id", "id user_id division_id", ("user_id", "division_id"))
    copy("request_type", "request_categories", "id,name,description", "id request_type description")
    copy("project_type", "project_categories", "id,name", "id project_type")
    copy("task_type", "task_categories", "id,name", "id task_type")
    copy("issue_register", "change_categories", "id,name", "id change_issue_type")
    copy("request_division_reference", "category_divisions", "id,request_category_id,division_id", "id request_id division_id", ("request_id", "division_id"))
    combinations = copy("project_request_reference", "category_projects", "id,request_category_id,project_category_id", "id request_id project_id", ("request_id", "project_id"))
    copy("about_project", "brief_options", "id,option_group,label", "id type category")

    def projects():
        for row in rows["work_requests"]:
            category = row["project_id"]
            if category != NULL and (row["request_type_id"], category) not in combinations:
                exception("work_requests", row, "project category not linked to request category; category cleared")
                category = NULL
            brief = row["about_project"]
            totals["projects"] += 1
            yield (mapped(row, "id user_id project_name brand request_type_id") + [category, row["description"],
                f"CASE WHEN JSON_VALID({brief}) THEN {brief} ELSE NULL END"] +
                mapped(row, "priority status remarks requested_at created_at updated_at notification_alert is_deleted"))

    insert(out, "projects", "id,requester_id,name,brand,request_category_id,project_category_id,description,brief,priority,status,remarks,requested_at,created_at,updated_at,notification_pending,archived", projects())
    copy("work_request_managers", "project_managers", "id,project_id,manager_id,created_at", "id work_request_id manager_id created_at")
    copy("tasks", "tasks", "id,project_id,task_category_id,name,description,status,review_stage,deadline,archived,created_at,updated_at",
         "id work_request_id task_type_id task_name description status review_stage deadline is_deleted created_at updated_at")

    task_projects = {r["id"]: r["work_request_id"] for r in rows["tasks"]}
    all_changes = {r["id"]: r for r in rows["issue_assignments"]}
    changes = {}
    for key, row in all_changes.items():
        if row["task_id"] in task_projects:
            changes[key] = row
        else:
            exception("issue_assignments", row, "original task missing; record retained in source archive")

    insert(out, "change_requests", "id,task_id,requester_id,description,status,review_stage,deadline,archived,created_at,updated_at",
           (mapped(row, "id task_id requested_by_user_id description status review_stage deadline is_deleted created_at updated_at")
            for row in changes.values()))
    totals["change_requests"] = len(changes)
    task_fields = "id work_request_id task_type_id task_name description status review_stage deadline is_deleted created_at updated_at".split()
    change_fields = "id task_id requested_by_user_id description status review_stage deadline is_deleted created_at updated_at issue_id".split()
    insert(out, "legacy_task_details", "task_id,details", ([row["id"], json_details(row, row.keys() - set(task_fields))]
            for row in rows["tasks"]))
    insert(out, "legacy_change_details", "change_request_id,details", ([row["id"], json_details(row, row.keys() - set(change_fields))]
            for row in changes.values()))
    parents = {}
    for key, row in changes.items():
        parent = row["issue_id"]
        if parent == NULL:
            continue
        if parent not in changes or changes[parent]["task_id"] != row["task_id"] or parent == key:
            exception("issue_assignments", row, "change parent missing or belongs to another task")
        else:
            parents[key] = parent
    for key, parent in parents.items():
        visited = {key}
        cursor = parent
        while cursor in parents and cursor not in visited:
            visited.add(cursor)
            cursor = parents[cursor]
        if cursor in visited:
            exception("issue_assignments", changes[key], "change parent chain contains a cycle")
            continue
        out.write(f"UPDATE change_requests SET parent_change_id = {parent}, updated_at = updated_at WHERE id = {key};\n")

    def children(table, parent_column, parents, spec):
        for row in rows[table]:
            if row[parent_column] not in parents:
                exception(table, row, "parent unavailable in target; record retained in source archive")
                continue
            yield mapped(row, spec)

    copy("task_assignments", "task_assignments", "id,task_id,assignee_id,assigned_at", "id task_id user_id created_at")
    assignments = list(children("issue_user_assignments", "issue_assignment_id", changes, "id issue_assignment_id user_id created_at"))
    insert(out, "change_assignments", "id,change_request_id,assignee_id,assigned_at", assignments)
    totals["change_assignments"] = len(assignments)
    seen_categories = set()
    category_links = []
    for record in children("issue_assignment_types", "issue_assignment_id", changes, "id issue_assignment_id issue_register_id"):
        pair = tuple(record[1:])
        if pair in seen_categories:
            exceptions.append(["'issue_assignment_types'", record[0], "'duplicate relationship; first link retained'"])
            continue
        seen_categories.add(pair)
        category_links.append(record)
    insert(out, "change_request_categories", "id,change_request_id,category_id", category_links)

    change_assignment_ids = {record[0] for record in assignments}
    for table, field, target in [
        ("work_request_documents", "work_request_id", "project_id"),
        ("task_documents", "task_assignment_id", "task_assignment_id"),
        ("issue_documents", "issue_user_assignment_id", "change_assignment_id"),
    ]:
        spec = f"id {field} document_name document_path document_type document_size status uploaded_at"
        records = []
        for row in rows[table]:
            if table == "issue_documents" and row[field] not in change_assignment_ids:
                exception(table, row, "attachment assignment unavailable in target; metadata retained in source archive")
                continue
            records.append(mapped(row, spec) + [json_details(row, row.keys() - set(spec.split()))])
        insert(out, "work_files", f"legacy_id,{target},file_name,storage_key,mime_type,size_bytes,status,uploaded_at,legacy_metadata", records)
        totals["work_files"] += len(records)

    def event_records(table):
        for row in rows[table]:
            change_id = row.get("issue_assignment_id", NULL)
            if change_id != NULL and change_id not in changes:
                exception(table, row, "event change unavailable in target; event retained in source archive")
                continue
            task_id = changes[change_id]["task_id"] if change_id != NULL else row.get("task_id", NULL)
            source_project = row["work_request_id"]
            project_id = task_projects[task_id] if task_id != NULL else source_project
            if source_project not in (NULL, project_id):
                exception(table, row, "event project corrected to match owning task")
            related_change = row.get("related_issue_id", NULL)
            if related_change != NULL and related_change not in changes:
                exception(table, row, "related change unavailable; retained in source archive")
                related_change = NULL
            totals["workflow_events"] += 1
            yield ([project_id, task_id, change_id, row["id"]] +
                   mapped(row, "action actor_id actor_type actor_name previous_status new_status previous_data next_data comments") +
                   [row.get("related_manager_id", NULL)] + mapped(row, "related_user_id related_user_name created_at updated_at") +
                   [row.get("related_task_id", NULL), related_change, row.get("assigned_to_user_id", NULL),
                    json_details(row, "previous_review new_review previous_review_stage new_review_stage changes parent_issue_id assigned_to_user_name".split())])

    for table in ("work_request_history", "task_history", "issue_history"):
        insert(out, "workflow_events", "project_id,task_id,change_request_id,legacy_id,action,actor_id,actor_type,actor_name,previous_status,new_status,previous_data,next_data,comments,related_manager_id,related_user_id,related_user_name,created_at,updated_at,related_task_id,related_change_id,assigned_user_id,legacy_metadata", event_records(table))

    copy("task_review_history", "task_review_events", "id,task_id,reviewer_id,stage,decision,reason,previous_stage,new_stage,reviewed_at",
         "id task_id reviewer_id reviewer_type action comments previous_stage new_stage created_at")
    copy("task_dependencies", "task_dependencies", "id,task_id,depends_on_task_id,created_at",
         "id task_id dependency_task_id created_at", ("task_id", "dependency_task_id"))
    copy("feedbacks", "task_feedback", "id,task_id,author_id,functionality,timeliness,communication,recommendation,comments,question,functionality_comment,timeliness_comment,communication_comment,archived,created_at,updated_at",
         "id task_id user_id rating_functionality rating_timeliness rating_communication recommendation_score comments question rating_functionality_comment rating_timeliness_comment rating_communication_comment is_deleted created_at updated_at")
    copy("work_request_deferrals", "project_deferrals", "id,project_id,manager_id,reason,message,old_request_category_id,new_request_category_id,old_project_category_id,new_project_category_id,deferred_at,resubmitted_at,resubmitted_by,resubmission_count,created_at,updated_at",
         "id work_request_id manager_id reason message old_request_type_id new_request_type_id old_project_type_id new_project_type_id deferred_at client_resubmitted_at resubmitted_by_user_id resubmission_count created_at updated_at")
    copy("activity", "division_activities",
         "id,division_id,created_by,name,audience,starts_on,ends_on,activity_url,data_url,description,remarks,active,created_at,updated_at",
         "id division_id created_user_id activity_name visible_to start_date end_date activity_link data_link description comment activity_status created_at updated_at")
    insert(out, "migration_exceptions", "source_table,source_id,reason", exceptions)
    out.write("COMMIT;\n")
    print(f"Projects: {totals['projects']}; tasks: {totals['tasks']}; changes: {totals['change_requests']}; files: {totals['work_files']}; workflow events: {totals['workflow_events']}")
    print(f"Exception records: {len(exceptions)}")
    for key, count in Counter((r[0], r[2]) for r in exceptions).most_common():
        print(f"{count:>6} {key[0]} {key[1]}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("snapshot", type=Path)
    parser.add_argument("--output", type=Path, default=Path("database/import/dmap_v2_with_data.sql"))
    args = parser.parse_args()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    descriptor, temporary = tempfile.mkstemp(dir=args.output.parent, prefix=".v2.", suffix=".tmp")
    try:
        with os.fdopen(descriptor, "w", encoding="utf-8") as output:
            build(args.snapshot, output)
        os.replace(temporary, args.output)
    finally:
        Path(temporary).unlink(missing_ok=True)
