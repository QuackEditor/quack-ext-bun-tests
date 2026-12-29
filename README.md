![Bun Tests icon](assets/bun-tests.png)

# Bun Tests

Run JavaScript and TypeScript tests with Bun from Quack. Inspect expected and received values, rerun one nested test, or find tests affected by your changes.

![Bun Tests shows the Shipping suite and a linked assertion in Output](assets/bun-tests-native-summary-2x.png)

Right-click a JavaScript or TypeScript test file in the file tree or right-click its tab and choose **Run Test File**. You can leave another file active.

## Install

Use a local project and a Quack build with extension API 11.

1. Open **Settings → Extensions**, search for **Bun Tests** (`quack.bun-tests`) and choose **Install**.
2. Open the command palette with `Ctrl+Shift+P` and type **Bun Tests**.
3. Choose a command and review the permissions the first time you use it in each project.

You can also run **Extensions: Install from Git** and paste `https://github.com/QuackEditor/quack-ext-bun-tests.git`.

## Try a nested test

Install [Bun](https://bun.com/) on PATH. In a scratch project save the following as `price.test.ts`.

```ts
import { describe, expect, test } from "bun:test"

function total(price: number, quantity: number) {
  return price * (quantity || 1)
}

describe("Checkout", () => {
  test("handles an empty basket", () => {
    expect(total(1499, 0)).toBe(0)
  })
})
```

1. Put the caret on `expect` and choose **Bun Tests: Run Test at Cursor**.
2. Click **handles an empty basket** in Results to read the assertion. **Problems** takes you to the source line. The expected total is 0 and the actual total is 1499.
3. Change the calculation to `price * quantity`. Choose **Rerun Failed Tests** and **Save All and Run**. Check that the problem disappears.

## Commands

| Command | What it does |
| --- | --- |
| Run Test at Cursor | Run the enclosing test in the current saved file. |
| Run Test File | Run the tests declared in this file. |
| Rerun Failed Tests | Retry the failures from the most recent run. |
| Run All Tests | Run the entire project suite. |
| Run Again | Repeat the previous target even after moving the caret. |
| Run Affected Tests | Use `bun test --changed` in a Git project. A clean project can have no affected tests. |
| Open Test Results | Show the results sidebar. The status bar opens it too. |
| Show Output | Read the captured output in Quack. |
| Clear Results | Clear the last run, Problems and the status entry. |
| Reset Save Preference | Ask again when this project has unsaved changes. |

Use the buttons in the sidebar header to run all tests, a file or the test at the cursor. Hover for labels. More actions appear under **…**. Expand files and suites to see individual tests. The first failing branch opens automatically. Click a test for details in **Output**, or right-click for **Run This Test**. Click the summary to return to the report. Choose **Log** in the channel menu for the full captured transcript. Click a linked failure location to jump to the assertion. Use **Extensions: Cancel Running Commands** to stop a run.

## Drafts and permissions

Quack asks once per project to read open documents and project files and to run the [declared commands](quack.json). The executable and flags are fixed. Quack checks project paths and escapes test names. Tests and their dependencies run with your user permissions. Only allow trusted projects. A change of repository or permissions requires approval again.

With unsaved files, **Save All and Run** writes every named draft first, including unrelated changes. **Run Saved Files** leaves drafts alone. **Cancel** starts nothing. Untitled tabs stay untouched. An “Always” choice applies only to this runner in this project. A failed save stops the run.

If the saved file differs at the cursor or the runner cannot identify a unique target, it offers a wider scope or cancellation. Check the offered scope before accepting. A command has ten minutes and 1 MiB of captured output. Large runs can show **Incomplete results**. Narrow the scope to see the rest.

## Bun behavior and troubleshooting

- **Run All Tests** runs `bun test` at the project root. **Run Test File** supplies a project-relative path. **Run Test at Cursor** also supplies an anchored `-t` filter for the full suite and test name. The sidebar displays `Checkout > handles an empty basket` while Bun’s filter uses spaces.
- Literal `describe`, `test` and `it` calls are recognized. Generated names, duplicate names and ambiguous lines can require a file run. Filtering can still execute file setup and hooks.
- **No affected tests?** Use a Bun version with `--changed` in a Git working tree. A clean working tree can produce an empty run. It is reported separately from a pass.
- **No rows or source link?** Check `bun test ./price.test.ts` in a terminal. The parser reads Bun’s default console output. A custom reporter, unusual stack frame or syntax error can leave only the log. **Show Output** keeps it available.

## Develop

Clone the repository and choose **Extensions: Load Folder** to try local changes. From this checkout, with Bun and Quack’s `quack-ext` on your PATH, run the following commands.

```sh
bun install --frozen-lockfile
quack-ext types .
quack-ext check . --json
quack-ext test . --json
```

Check that `types` says `passed`. Use **Extensions: Reload** after changing the manifest or source. The tests use Quack’s fake editor. Repeat the walkthrough above in a scratch project to check the actual tools and UI.

Created from [QuackEditor/quack-ext-template](https://github.com/QuackEditor/quack-ext-template). [MIT license](LICENSE).
