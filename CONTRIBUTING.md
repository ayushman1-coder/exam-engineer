# Contributing

Corrections to questions and improvements to the site are welcome.

## Report a mistake in a question

Open an issue with the "Question error" form. Give the exam, year, shift and question number.

## Change the code or the data

1. Create a branch from `main`.
2. Make one focused change.
3. Run the checks:

   ```bash
   npm run lint
   npm run typecheck
   npm run preview   # then, in a second terminal: npm test
   ```

4. Open a pull request that says what changed and how you tested it.

`main` is protected: a pull request can be merged only when all checks pass, and a merge goes live.

## Rules

- Never commit `.env` files, keys, tokens or database addresses.
- Write solutions in your own words. Do not copy text, figures or solutions from other websites or books.
- Every figure needs a short description of what it shows, for visitors who use a screen reader.
- After a change to `seed/bank.json.gz`, run `npm run catalog` and commit the result.
