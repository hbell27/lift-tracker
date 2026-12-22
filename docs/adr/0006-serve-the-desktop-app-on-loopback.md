# Serve the desktop application on loopback

The desktop app must work without internet access and has no user accounts. In production, Fastify serves both the built React app and its REST API on loopback so the user starts a single process. During development, Vite proxies relative API requests to Fastify, preserving the same browser request paths while allowing independent restarts.
 
Keep network access out of scope until access control has been designed.
