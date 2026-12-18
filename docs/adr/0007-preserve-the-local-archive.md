# Keep the production archive outside the checkout

The archive should survive replacing the application or deleting a development checkout. Keep the production SQLite file in per-user application data and isolate development and test databases. Apply forward-only SQL migrations at startup and back up an existing archive before upgrading so recovery does not depend on reversing a data transformation.
