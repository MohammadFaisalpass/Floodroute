// Vercel does not consistently dispatch nested Admin URLs through the root catch-all
// in this monorepo deployment. Give /api/admin/* an explicit nested function entrypoint
// while reusing the same Express app and server-side auth/role middleware.
import { createApp } from '../../src/app.js';

const app = createApp();

export default app;
