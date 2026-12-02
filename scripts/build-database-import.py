"""Render MariaDB snapshot imports without connecting to a database."""
import argparse
import os
from collections import Counter
from pathlib import Path
import re

TABLE_MAP = {
    "work_requests": "project_requests",
    "work_request_managers": "project_request_managers",
    "work_request_documents": "project_request_files",
    "work_request_history": "project_request_events",
    "work_request_deferrals": "project_request_deferrals",
    "issue_assignments": "task_change_requests",
    "issue_assignment_types": "change_request_types",
    "issue_user_assignments": "change_request_assignees",
    "issue_documents": "change_request_files",
    "issue_history": "change_request_events",
}
TABLE_HEADER = re.compile(r"^((?:CREATE TABLE|ALTER TABLE|INSERT INTO) )`([a-z_]+)`")
REFERENCE = re.compile(r"(\bREFERENCES )`([a-z_]+)`")
DANGEROUS = re.compile(r"^(?:USE|CREATE DATABASE|DROP|TRUNCATE|DELETE|UPDATE)\b", re.IGNORECASE)


def rename(match):
    return f"{match[1]}`{TABLE_MAP.get(match[2], match[2])}`"


def build(source, outdir):
    extensions = Path(__file__).resolve().parents[1] / "database/revamp_extensions.sql"
    outdir.mkdir(parents=True, exist_ok=True)
    schema = outdir / "dmap_revamp_schema.sql"
    combined = outdir / "dmap_revamp_with_data.sql"
    schema_tmp = outdir / ".schema.tmp"
    combined_tmp = outdir / ".combined.tmp"
    tables = set()
    rows = Counter()
    insert_table = None

    try:
        descriptor = os.open(combined_tmp, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with (os.fdopen(descriptor, "w", encoding="utf-8", newline="\n") as full,
              source.open(encoding="utf-8-sig") as original,
              schema_tmp.open("w", encoding="utf-8", newline="\n") as ddl):
            for destination in (ddl, full):
                destination.write("-- DMap Revamp for MariaDB 11.4. Import into an empty selected database.\n")
            for line in original:
                if insert_table:
                    if not line.startswith("(") or not line.rstrip().endswith(("),", ");")):
                        raise ValueError(f"Unsupported tuple format in {insert_table}")
                    rows[insert_table] += 1
                    full.write(line)
                    if line.rstrip().endswith(");"):
                        insert_table = None
                    continue
                if line.startswith("--"):
                    continue
                if DANGEROUS.match(line.lstrip()):
                    raise ValueError("Dump contains database-selection or destructive statements")
                match = TABLE_HEADER.match(line)
                if match:
                    name = match[2]
                    if line.startswith("CREATE TABLE"):
                        tables.add(name)
                    line = TABLE_HEADER.sub(rename, line, count=1)
                    if line.startswith("INSERT INTO"):
                        if name not in tables or not line.rstrip().endswith("VALUES"):
                            raise ValueError(f"Unsupported INSERT header in {name}")
                        insert_table = name
                        full.write(line)
                        continue
                if line.lstrip().startswith("ADD CONSTRAINT"):
                    line = REFERENCE.sub(rename, line)
                if line.strip() and not line.startswith((
                    "CREATE TABLE", "ALTER TABLE", "  `", "  ADD ", "  MODIFY ", ") ENGINE=",
                    "SET SQL_MODE", "SET time_zone", "START TRANSACTION;", "COMMIT;", "/*!40101 SET"
                )):
                    raise ValueError("Unsupported SQL outside table and data declarations")
                ddl.write(line)
                full.write(line)
            if insert_table or TABLE_MAP.keys() - tables or not rows:
                raise ValueError("Incomplete or incompatible snapshot")
            for destination in (ddl, full):
                destination.write("\n")
                destination.write(extensions.read_text(encoding="utf-8"))
        schema_tmp.replace(schema)
        combined_tmp.replace(combined)
    finally:
        schema_tmp.unlink(missing_ok=True)
        combined_tmp.unlink(missing_ok=True)
    print(f"Built {len(tables)} mapped source tables with {sum(rows.values()):,} snapshot rows")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("snapshot", type=Path)
    parser.add_argument("--output-dir", type=Path, default=Path("database/import"))
    args = parser.parse_args()
    build(args.snapshot, args.output_dir)
