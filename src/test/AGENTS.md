# src/test
- The `canvas` package is overridden to the empty stand-in in `src/test/canvas-stub` | the DOM test environment loads native canvas when installed, its binary cannot be built here, and every DOM test file crashed.
