# Include a dedicated local backend

The web application uses a local backend to manage the lifter's archive independently of browser storage. The backend keeps the SQLite file in a predictable location and backs it up before applying schema migrations.

The REST API separates the web UI from database access. A future deployment could run the backend on a cloud provider instead of the lifter's computer while preserving the same API contract. That change would require access controls and a plan to preserve offline use.
