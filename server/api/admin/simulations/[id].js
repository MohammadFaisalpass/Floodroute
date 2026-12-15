// Explicit Vercel function entrypoint for PATCH /api/admin/simulations/:id.
// This avoids relying on nested catch-all route resolution for this Admin mutation.
// The shared Express app retains CORS, authentication, authorization and business logic.
import { createApp } from '../../../src/app.js';

const app = createApp();

export default app;
