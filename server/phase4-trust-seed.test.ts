import { describe, expect, it } from "vitest";
import {
  SAMPLE_BOOKS,
  SAMPLE_JOURNALS,
  assertSeedAllowed,
  validateSampleData,
} from "../scripts/seed-data";

describe("Phase 4 sample seed guards", () => {
  it("refuses production even with confirmation", () => {
    expect(() =>
      assertSeedAllowed(
        { NODE_ENV: "production", SEED_SAMPLE: "1", DATABASE_URL: "mysql://x" },
        ["--confirm-sample"]
      )
    ).toThrow(/production/);
  });

  it("refuses without explicit confirmation", () => {
    expect(() => assertSeedAllowed({ DATABASE_URL: "mysql://x" }, [])).toThrow(
      /confirmation/
    );
  });

  it("requires DATABASE_URL outside dry-run", () => {
    expect(() => assertSeedAllowed({ SEED_SAMPLE: "1" }, [])).toThrow(
      /DATABASE_URL/
    );
  });

  it("allows dry-run validation with no database", () => {
    expect(assertSeedAllowed({}, ["--dry-run"])).toEqual({ dryRun: true });
  });

  it("allows confirmed local seeding", () => {
    expect(
      assertSeedAllowed({ SEED_SAMPLE: "1", DATABASE_URL: "mysql://x" }, [])
    ).toEqual({ dryRun: false });
  });

  it("sample catalogue is valid, labelled and complete", () => {
    expect(validateSampleData()).toEqual([]);
    expect(SAMPLE_BOOKS).toHaveLength(6);
    expect(SAMPLE_JOURNALS).toHaveLength(3);
    const categories = new Set(SAMPLE_BOOKS.map(book => book.category));
    expect(categories.size).toBeGreaterThanOrEqual(5);
  });
});
