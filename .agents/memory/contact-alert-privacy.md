---
name: Contact alert scope
description: The owner does not want a separate webhook-based contact alert destination.
---

Do not add a separate webhook-based operational alert destination for the contact
form unless the owner asks for it. The owner explicitly said the organization
does not need this alert channel.

**Why:** A separate external notification destination was not needed for this
project and added operational setup and release dependencies.

**How to apply:** Keep contact email delivery independent of any alert webhook.
Retain ordinary safe application logs if useful, but do not recreate the webhook
Worker, its Durable Object, or `CONTACT_MONITOR` service bindings without a new
owner request.
