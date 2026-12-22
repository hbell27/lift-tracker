# Keep desktop and mobile persistence independent

The desktop application uses a local REST API backed by SQLite so the lifter's archive remains independent of browser storage and survives clearing site data or switching browsers.

The planned iOS wrapper will reuse the responsive UI and business rules. It will access SQLite on the device so the lifter can use the app offline even if the backend later moves to the cloud.

Keep persistence behind an interface so each client can use its own storage implementation. Use stable record identifiers to support future synchronization between independent archives.
