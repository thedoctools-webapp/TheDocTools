# How to pick a text tool

A decision guide for the DocTools Text category hub.

## Start with the outcome

| Outcome | Pick |
|---|---|
| Change case (upper, lower, title) | Case converter |
| Count words or characters | Word counter |
| Remove duplicates or sort lines | Line tools |
| Find and replace across a block | Text replacer |

## Decision rules

1. **Keep the source.** Text transforms are destructive; paste into the tool,
   never overwrite your original until you have reviewed the diff.
2. **Watch invisible characters.** Non-breaking spaces and zero-width
   joiners silently break comparisons; use the whitespace inspector first.
3. **Use regex sparingly.** Prefer simple find/replace unless you need
   patterns; regex mistakes cascade across a document.

## Anti-patterns

- Do not batch case changes on proper nouns without review; title-case
  destroys brand capitalization ("iPhone" -> "Iphone").
