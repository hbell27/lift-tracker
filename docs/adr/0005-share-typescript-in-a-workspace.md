# Share TypeScript through a workspace monorepo

The React client and Node.js API evolve together, and a future mobile client will need the same exercise rules without a running server. Keep the apps in one workspace with separate packages for domain logic and HTTP contracts so a change can be tested across both apps without publishing packages or coupling the rules to HTTP.
