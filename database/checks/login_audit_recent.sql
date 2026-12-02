-- For authorized operators. Run in the DMap v2 database.
SELECT a.occurred_at AS occurred_at_utc, a.user_id, u.name, a.ip_address, a.outcome
FROM login_audit_events a
LEFT JOIN users u ON u.id = a.user_id
ORDER BY a.occurred_at DESC, a.id DESC
LIMIT 100;
