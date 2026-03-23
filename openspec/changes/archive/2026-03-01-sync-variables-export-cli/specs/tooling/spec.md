# tooling Specification (delta)

## Modified Requirements

### Requirement: Bun workspace monorepo (updated)
The project SHALL use Bun workspaces with packages: root (app), packages/core (@penboard/core), packages/cli (@penboard/cli). The workspace is configured in the root package.json. CLI is runnable via `bun penboard` in the workspace.

### Requirement: npm publishing preparation
@penboard/core and @penboard/cli SHALL have proper package.json fields for npm publishing: name, version, description, exports, main, types, files, license, repository.

#### Scenario: Core package.json is valid
- **WHEN** `npm pack --dry-run` is run in packages/core
- **THEN** the package includes the correct files and metadata
