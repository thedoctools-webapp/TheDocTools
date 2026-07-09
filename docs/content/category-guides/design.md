# How to pick a design tool

A decision guide for the DocTools Design category hub.

## Start with the outcome

| Outcome | Pick |
|---|---|
| Pick or convert a color | Color picker, HEX/RGB/HSL converters |
| Sample colors from an image | Image color extractor |
| Generate a palette | Palette generator |
| Check contrast for accessibility | Contrast checker |

## Decision rules

1. **Design for accessibility.** Verify text against WCAG AA (4.5:1) or AAA
   (7:1) before shipping.
2. **Prefer tokens, not hex codes.** Reference a shared palette so brand
   updates propagate.
3. **Test on real content.** Palette previews on lorem ipsum lie; drop your
   actual headline into the tool.

## Anti-patterns

- Do not judge color on a single monitor; verify on at least one calibrated
  display.
- Do not ship palettes that fail contrast for body copy, even if the design
  looks striking on the artboard.
