---
name: Contact alert privacy
description: Why contact alerts use aggregate outcomes and a notification path independent of contact delivery.
---

Use aggregate, enumerated outcomes for contact operational alerts rather than
forwarding raw invocation logs. Keep alert delivery independent of contact mail.

**Why:** Raw platform tail events can contain request headers, URLs and exception
messages even when application log lines are safe. Sending alerts through the
same mail path being monitored would also suppress alerts during its outage.
These were engineering tradeoffs chosen for privacy-safe contact monitoring,
not evidence that any live monitoring endpoint was activated.

**How to apply:** When extending monitoring, reconstruct payloads from fixed
safe fields; do not forward raw log envelopes or caught errors. Keep synthetic
verification separate from real mail sends, and distinguish provider acceptance
from confirmed inbox delivery.
