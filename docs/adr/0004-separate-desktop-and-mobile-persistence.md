# Keep desktop and mobile persistence independent

The desktop application uses a local REST API backed by SQLite to give the developer hands-on experience with HTTP and relational data.

The planned iOS wrapper will reuse the responsive UI and business rules. It will access SQLite on the device so the lifter can use the app while the desktop server is offline.

Keep persistence behind an interface so each client can use its own storage implementation. Use stable record identifiers to support future synchronization between independent archives.
