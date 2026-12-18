# SQLite migrations

Start with `001_description.sql`. Increment by one and keep applied files immutable.
The runner handles transactions and SQLite user_version. Omit transaction control and version statements from SQL files.
Ship this directory alongside the compiled API.
