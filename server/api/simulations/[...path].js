// Vercel nested routing requires an explicit function entrypoint for /api/simulations/*
// in this monorepo. Reuse the same Express router and read-only public simulation feed.
import { createApp } from '../../src/app.js';

const app = createApp();

export default app;
