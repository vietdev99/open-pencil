## ADDED Requirements

### Requirement: Eval command for headless scripting

The CLI SHALL provide `penboard eval <file>` command for executing JavaScript against .fig files with a Figma-compatible `figma` global object.

#### Scenario: Inline code execution
- **WHEN** `bun penboard eval design.fig --code 'return figma.currentPage.children.length'` is run
- **THEN** system loads design.fig, executes code, and prints result

#### Scenario: Reading code from stdin
- **WHEN** `cat script.js | bun penboard eval design.fig --stdin` is run
- **THEN** system reads script from stdin and executes

#### Scenario: Writing changes back
- **WHEN** `bun penboard eval design.fig --code 'frame.name = "Updated"' --write` is run
- **THEN** system modifies design.fig in-place after execution

#### Scenario: Writing to output file
- **WHEN** `bun penboard eval design.fig --code '...' -o modified.fig` is run
- **THEN** system writes modified document to modified.fig

#### Scenario: JSON output
- **WHEN** `bun penboard eval design.fig --code '...' --json` is run
- **THEN** system formats result as JSON

#### Scenario: Figma API access
- **WHEN** eval code accesses `figma.createFrame()`, `figma.currentPage.findAll()`, etc.
- **THEN** system provides FigmaAPI instance bound to loaded document

#### Scenario: Error handling
- **WHEN** eval code throws error
- **THEN** system prints error message and stack trace to stderr

## MODIFIED Requirements

### Requirement: CLI commands

The CLI SHALL support the following commands:
- `penboard info <file>` — document stats, node type counts, font list
- `penboard tree <file>` — visual node tree with formatted output
- `penboard find <file>` — search nodes by name or type
- `penboard export <file>` — render to PNG/JPG/WEBP at any scale
- `penboard analyze colors <file>` — color palette usage with clustering
- `penboard analyze typography <file>` — font/size/weight distribution
- `penboard analyze spacing <file>` — gap/padding values with grid alignment check
- `penboard analyze clusters <file>` — repeated patterns (potential components)
- `penboard node <file> <id>` — detailed properties of a specific node
- `penboard pages <file>` — list pages with node counts
- `penboard variables <file>` — list design variables and collections
- **`penboard eval <file>` — execute JavaScript with Figma Plugin API (NEW)**

All commands SHALL support `--json` for machine-readable output.

#### Scenario: Info command
- **WHEN** `bun penboard info design.fig` is run
- **THEN** document stats, node type counts, and font list are printed

#### Scenario: Export command
- **WHEN** `bun penboard export design.fig --format png --scale 2` is run
- **THEN** the document is rendered headlessly and exported as 2× PNG

#### Scenario: JSON output
- **WHEN** `bun penboard tree design.fig --json` is run
- **THEN** the node tree is output as JSON

#### Scenario: Eval command
- **WHEN** `bun penboard eval design.fig --code 'return figma.currentPage.children.length'` is run
- **THEN** system executes JavaScript with `figma` global and prints result
