import { describe, expect, it } from "vitest";
import { extractRepoShortName, isValidGithubRepo, stripAnsi } from "../format";

describe("isValidGithubRepo", () => {
  it.each([
    "octocat/Hello-World",
    "github.com/octocat/hello",
    "https://github.com/octocat/hello",
    "https://www.github.com/octocat/hello/",
    "git@github.com:octocat/hello.git",
  ])("accepts %s", (repo) => expect(isValidGithubRepo(repo)).toBe(true));

  it.each(["", "   ", "octocat", "https://gitlab.com/a/b", "a/b/c", "a b/c"])(
    "rejects %j",
    (repo) => expect(isValidGithubRepo(repo)).toBe(false)
  );
});

describe("extractRepoShortName", () => {
  it.each([
    ["octocat/hello", "octocat/hello"],
    ["octocat/hello.git", "octocat/hello"],
    ["https://github.com/octocat/hello.git", "octocat/hello"],
    ["https://www.github.com/octocat/hello/", "octocat/hello"],
    ["github.com/octocat/hello", "octocat/hello"],
    ["git@github.com:octocat/hello.git", "octocat/hello"],
  ])("%s -> %s", (input, want) => expect(extractRepoShortName(input)).toBe(want));
});

describe("stripAnsi", () => {
  it("removes colour codes and keeps text", () => {
    expect(stripAnsi("\x1b[32mok\x1b[0m done\n")).toBe("ok done\n");
  });
});
