# One request worth keeping

A recording is a local JSON contract. [loadSuite(path)](../src/harness/suite.ts) validates it without sending requests. Here is one complete example for the pinned fixture.

```json
{
  "schemaVersion": 1,
  "recipeId": "express-4-to-5",
  "capturedFrom": "express@4.21.2",
  "cases": [{
    "id": "health",
    "description": "The app is ready",
    "method": "GET",
    "path": "/health",
    "expected": {
      "status": 200,
      "headers": { "content-type": "application/json; charset=utf-8" },
      "bodyType": "json",
      "body": { "status": "ok", "timestamp": "<iso>" }
    },
    "normalizers": [{ "kind": "iso", "field": "timestamp" }]
  }]
}
```

- [Suite](../src/harness/suite.ts) fixes schemaVersion at 1. recipeId identifies the migration. capturedFrom pins a package to a numeric major.minor.patch release. cases is nonempty.
- [RecordedCase](../src/harness/suite.ts) names a unique id, description, uppercase method and local path. Optional request headers are strings. An optional body is wire text, excluded for GET and HEAD.
- [Observation](../src/harness/suite.ts) records expected status, selected headers, bodyType (json or text) and body after cleaning. Header names compare in lowercase.
- [Rule](../src/harness/suite.ts) lists optional normalizers. The [cleaners](../src/harness/normalizers.ts) replace one top-level ISO UTC field with milliseconds, a hex or HTTP-date header, a secret header or loopback ports in text. Use the markers `<iso>`, `<hex>`, `<http-date>`, `<redacted>` or `<port>`. Header rules specify header and the non-secret variant requires pattern. Missing or malformed targets fail.

Keep credentials out of files. Redaction handles literal header values and exact echoes, never arbitrary encodings. An expected 200 still matters after the timestamp changes. Nothing in this case checks the redirect.

Use a path that survives URL parsing unchanged. Encode large IDs as strings. Suite v1 rejects JSON integers outside the JavaScript safe range and cannot represent repeated selected cookies. The port rule recognizes standalone loopback addresses and HTTP(S) authorities at the start of a whitespace-delimited token. A quoted URL such as `href="http://localhost:3000/"` also qualifies. In a path such as `/assets/key=http://localhost:3000/logo`, the port stays literal.

Use UTF-8 without a byte order mark for JSON. The file loader rejects malformed bytes and number tokens that change decimal value when read and printed by Node. For example, `0.10` and `1e-1` represent the same value, while `1.0000000000000001` and `1e-400` would lose information. Recorded and returned JSON treat `-0` and `0` as the same number, consistent with the serialized report. Use strings for exact identifiers and high-precision amounts. A previously decoded object cannot reveal its original spelling.
