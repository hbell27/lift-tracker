# Keep desktop and mobile persistence independent

The desktop MVP uses a local REST API backed by SQLite to give the developer hands-on experience with HTTP and relational data. A future iOS wrapper will reuse the responsive UI and business rules but access SQLite on the device so the phone works away from the desktop. Keep persistence behind an interface and use stable record identifiers so independent archives can support future synchronization.
