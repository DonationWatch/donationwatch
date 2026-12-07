import { TrackedCountry } from "@donationwatch/core/types/country";
import { EventEmitter } from "node:events";
import { describe, expect, it } from "vitest";

import {
  QUEUED_STAGE,
  runCountryWorkers,
  type WorkerLike,
} from "./country-workers";

class FakeWorker extends EventEmitter implements WorkerLike {}

const DUMMY_URL = new URL("file:///fake-worker.ts");

describe("runCountryWorkers", () => {
  it("collects results and stage updates across worker groups", async () => {
    const stages: Array<[TrackedCountry, string]> = [];
    const done: Array<[TrackedCountry, string | undefined, boolean]> = [];

    const { results, errors } = await runCountryWorkers<
      { tag: string },
      number
    >({
      countries: [TrackedCountry.germany, TrackedCountry.austria],
      workerUrl: DUMMY_URL,
      input: { tag: "ok" },
      workerCount: 2,
      onStage: (country, stage) => stages.push([country, stage]),
      onCountryDone: (country, error, { workerCrashed }) =>
        done.push([country, error, workerCrashed]),
      spawnWorker: (_url, rawData) => {
        const worker = new FakeWorker();
        const { countries } = rawData as { countries: TrackedCountry[] };
        queueMicrotask(() => {
          for (const country of countries) {
            worker.emit("message", {
              type: "stage",
              country,
              stage: "processing",
            });
            worker.emit("message", {
              type: "done",
              country,
              result: country.length,
            });
          }
          worker.emit("exit", 0);
        });
        return worker;
      },
    });

    expect(errors).toEqual({});
    expect(results.get(TrackedCountry.germany)).toBe(
      TrackedCountry.germany.length,
    );
    expect(results.get(TrackedCountry.austria)).toBe(
      TrackedCountry.austria.length,
    );
    expect(stages).toHaveLength(2);
    expect(done).toEqual(
      expect.arrayContaining([
        [TrackedCountry.germany, undefined, false],
        [TrackedCountry.austria, undefined, false],
      ]),
    );
  });

  it("attributes worker crashes to active and queued countries differently", async () => {
    const crashed: Array<[TrackedCountry, boolean]> = [];

    const { errors } = await runCountryWorkers<void, void>({
      countries: [
        TrackedCountry.germany,
        TrackedCountry.austria,
        TrackedCountry.switzerland,
      ],
      workerUrl: DUMMY_URL,
      input: undefined,
      workerCount: 1,
      onCountryDone: (country, _error, { workerCrashed }) =>
        crashed.push([country, workerCrashed]),
      spawnWorker: (_url, rawData) => {
        const worker = new FakeWorker();
        const { countries } = rawData as { countries: TrackedCountry[] };
        const [first, second, third] = countries;
        queueMicrotask(() => {
          worker.emit("message", {
            type: "done",
            country: first,
            result: undefined,
          });
          worker.emit("message", {
            type: "stage",
            country: second,
            stage: "extracting",
          });
          worker.emit("message", {
            type: "stage",
            country: third,
            stage: QUEUED_STAGE,
          });
          worker.emit("error", new Error("out of memory"));
          worker.emit("exit", 1);
        });
        return worker;
      },
    });

    expect(Object.keys(errors)).toHaveLength(2);
    expect(Object.values(errors)).toContain("out of memory");
    expect(Object.values(errors)).toContain(
      "not loaded, its worker failed first: out of memory",
    );
    expect(crashed.filter(([, flag]) => flag)).toHaveLength(2);
  });

  it("surfaces non-zero exit after all countries finished without double-reporting after error", async () => {
    const postFinishEvents: string[] = [];

    const { errors } = await runCountryWorkers<void, void>({
      countries: [TrackedCountry.germany, TrackedCountry.austria],
      workerUrl: DUMMY_URL,
      input: undefined,
      workerCount: 2,
      onWorkerPostFinishError: (_group, message) =>
        postFinishEvents.push(message),
      spawnWorker: (_url, rawData) => {
        const worker = new FakeWorker();
        const { countries } = rawData as { countries: TrackedCountry[] };
        queueMicrotask(() => {
          for (const country of countries) {
            worker.emit("message", {
              type: "done",
              country,
              result: undefined,
            });
          }
          if (countries.includes(TrackedCountry.germany)) {
            // Exits non-zero without emitting an "error" event.
            worker.emit("exit", 2);
          } else {
            // Emits "error" followed by non-zero "exit": should report once.
            worker.emit("error", new Error("teardown crash"));
            worker.emit("exit", 1);
          }
        });
        return worker;
      },
    });

    expect(errors["worker for DE"]).toBe(
      "worker exited with code 2 after finishing",
    );
    expect(errors["worker for AT"]).toBe("teardown crash");
    expect(postFinishEvents).toHaveLength(2);
  });

  it("rejects on first error or non-zero exit when failFast is true", async () => {
    await expect(
      runCountryWorkers<void, number>({
        countries: [TrackedCountry.germany],
        workerUrl: DUMMY_URL,
        input: undefined,
        failFast: true,
        workerCount: 1,
        spawnWorker: () => {
          const worker = new FakeWorker();
          queueMicrotask(() => {
            worker.emit("message", {
              type: "done",
              country: TrackedCountry.germany,
              result: 42,
            });
            worker.emit("exit", 1);
          });
          return worker;
        },
      }),
    ).rejects.toThrow("worker exited with code 1 after finishing");
  });
});
