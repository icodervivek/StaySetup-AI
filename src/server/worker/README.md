# Worker boundary

Background work belongs in this module rather than in HTTP request handlers. Future document extraction and handoff delivery jobs should expose typed handlers here and be invoked by a queue-backed runtime.

The current release has no asynchronous jobs enabled; this boundary is intentionally explicit so adding them does not leak queue or retry concerns into the domain and route layers.
