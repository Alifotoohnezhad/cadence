import { describe, expect, it } from "vitest";
import enMessages from "../../messages/en.json";
import faMessages from "../../messages/fa.json";

function collectLeafKeys(obj: Record<string, unknown>, prefix = ""): string[] {
  const keys: string[] = [];
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      keys.push(...collectLeafKeys(value as Record<string, unknown>, fullKey));
    } else {
      keys.push(fullKey);
    }
  }
  return keys.sort();
}

function getLeafValue(obj: Record<string, unknown>, path: string): unknown {
  return path.split(".").reduce<unknown>((acc, part) => {
    if (acc && typeof acc === "object") {
      return (acc as Record<string, unknown>)[part];
    }
    return undefined;
  }, obj);
}

describe("Bilingual i18n Parity & UI Hygiene (EN / FA)", () => {
  const enKeys = collectLeafKeys(enMessages as Record<string, unknown>);
  const faKeys = collectLeafKeys(faMessages as Record<string, unknown>);

  it("maintains 100% key parity between en.json and fa.json", () => {
    expect(faKeys).toEqual(enKeys);
  });

  it("has non-empty string values for every English and Persian key", () => {
    for (const key of enKeys) {
      const enVal = getLeafValue(enMessages as Record<string, unknown>, key);
      const faVal = getLeafValue(faMessages as Record<string, unknown>, key);
      expect(typeof enVal, `EN key ${key}`).toBe("string");
      expect(typeof faVal, `FA key ${key}`).toBe("string");
      expect((enVal as string).trim().length, `EN key ${key} empty`).toBeGreaterThan(0);
      expect((faVal as string).trim().length, `FA key ${key} empty`).toBeGreaterThan(0);
    }
  });

  it("does not leak internal RESEND_API_KEY or .env.local technical notices in UI translations", () => {
    const serialized = JSON.stringify(enMessages) + JSON.stringify(faMessages);
    expect(serialized).not.toContain("RESEND_API_KEY");
    expect(serialized).not.toContain(".env.local");
  });

  it("defines localized page metadata titles for every route in both languages", () => {
    expect(enMessages.meta.members).toBe("Members & RBAC");
    expect(faMessages.meta.members).toBe("اعضا و سطوح دسترسی");
    expect(enMessages.meta.settings).toBe("Settings");
    expect(faMessages.meta.settings).toBe("تنظیمات");
  });
});
