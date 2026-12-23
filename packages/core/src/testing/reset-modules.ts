import { vi } from "vitest";

// Vitest setup file, runs before each test file. With `isolate: false`, a module
// that an earlier file loaded stays loaded, with or without that file's mocks.
// Vitest drops the `vi.mock` registrations itself, but not these modules, so the
// results would depend on the file order and the worker count.
vi.resetModules();
