import { describe, expect, it } from "vitest";
import { parseVocabFile } from "../src/excel";

function csvBuffer(text: string) {
  return new TextEncoder().encode(text).buffer;
}

describe("parseVocabFile", () => {
  it("reads English headers and skips duplicate lemmas", async () => {
    const rows = await parseVocabFile(
      csvBuffer("Word,Translation,Level,Topic\nhello,привет,A1,everyday\nHello,HI,B2,work\n"),
      "B2",
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      word: "hello",
      translation: "привет",
      level: "A1",
      topic: "everyday",
      source: "Excel",
    });
  });

  it("maps native-language headers and falls back for a bad CEFR", async () => {
    const rows = await parseVocabFile(
      csvBuffer("слово,перевод,уровень\nдом,house,ZZ\n"),
      "A2",
    );
    expect(rows[0]).toMatchObject({ word: "дом", translation: "house", level: "A2" });
  });

  it("maps Polish headers", async () => {
    const rows = await parseVocabFile(csvBuffer("słowo,tłumaczenie,poziom\nbilet,ticket,A2\n"), "B1");
    expect(rows[0]).toMatchObject({ word: "bilet", translation: "ticket", level: "A2" });
  });
});
