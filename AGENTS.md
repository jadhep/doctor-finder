## Account access architecture
- Keep account sign-in and approval UI in a client-side gate, while every private server function independently verifies identity, approval, and admin role because route visibility alone cannot secure RPC endpoints.
- Keep the account-gated home route client-rendered so browser-held auth state does not depend on server-side page rendering.
- Supply the generated browser client with public Lovable Cloud connection values at build time, because browser bundles cannot read server-only environment variables.