SELECT occurred_at AS occurred_at_utc, user_id, flow_id, action, outcome, ip_address
FROM account_events
ORDER BY occurred_at DESC, id DESC
LIMIT 100;
