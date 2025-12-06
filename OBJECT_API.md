# JavaScript-Native API for Jsonnet Generation

This is a high-level, intuitive API for generating Jsonnet templates using plain JavaScript objects. It follows the same pattern as `yaml-updater` and `object-updater`, making it familiar and easy to use.

## Quick Comparison

### Low-Level AST API (builders)
```typescript
import * as b from '@hiscojs/jsonnet-updater/builders';

const ast = b.object([
  b.field('name', b.identifier('appName')),
  b.field('namespace', b.string('default')),
]);
```

### ✨ High-Level Object API (NEW!)
```typescript
import { objectToJsonnet, identifier } from '@hiscojs/jsonnet-updater';

const result = objectToJsonnet({
  name: identifier('appName'),
  namespace: 'default',
});
```

## API Reference

### `objectToJsonnet(obj, options?)`

Convert a plain JavaScript object to Jsonnet code.

```typescript
import { objectToJsonnet, identifier, extVar, concat, addInstructions } from '@hiscojs/jsonnet-updater';

const result = objectToJsonnet(
  {
    // Your plain JS object
    apiVersion: 'v1',
    kind: 'ConfigMap',
    metadata: {
      name: identifier('appName'), // Variable reference
      namespace: 'default',
    },
  },
  {
    // Optional: Local variables
    locals: [
      { name: 'appName', value: extVar('appName') },
    ],
    // Optional: Document header
    header: '// Auto-generated file\n',
    // Optional: Formatting
    indent: '  ',
    trailingCommas: true,
  }
);
```

## Helper Functions

### `identifier(name)`
Creates a variable reference (not a string).

```typescript
// Input
{ name: identifier('appName') }

// Output
{ name: appName }  // Variable reference, not "appName"
```

### `extVar(name)`
Creates an external variable reference (`std.extVar("name")`).

```typescript
// Input
{
  locals: [
    { name: 'appName', value: extVar('appName') }
  ]
}

// Output
{
  local appName = std.extVar("appName");
  ...
}
```

### `concat(left, right)`
Creates a string concatenation expression.

```typescript
// Input
{
  description: concat('App: ', identifier('appName'))
}

// Output
{
  description: "App: " + appName,
}
```

### `addInstructions({ prop, multiline?, comment? })`
Add formatting instructions for a specific property (like `yaml-updater`).

```typescript
// Input
{
  ...addInstructions({ prop: 'destinations', multiline: true }),
  destinations: [
    { server: '...', namespace: '*' }
  ]
}

// Output
{
  destinations: [
    {
      server: "...",
      namespace: "*",
    },
  ],  // Multi-line format
}
```

## Complete Example

```typescript
import {
  objectToJsonnet,
  identifier,
  extVar,
  concat,
  addInstructions,
} from '@hiscojs/jsonnet-updater';

const template = objectToJsonnet(
  {
    apiVersion: 'argoproj.io/v1alpha1',
    kind: 'AppProject',
    metadata: {
      name: identifier('projectName'),
      namespace: 'argocd',
      annotations: {
        'argocd.argoproj.io/sync-options': 'Delete=false',
        'cluster.name': identifier('clusterName'),
      },
    },
    spec: {
      description: concat('Project for: ', identifier('clusterName')),
      sourceRepos: ['*'], // Inline array

      // Multi-line array with explicit control
      ...addInstructions({ prop: 'destinations', multiline: true }),
      destinations: [
        {
          server: identifier('clusterAddress'),
          namespace: '*',
        },
      ],
    },
  },
  {
    locals: [
      { name: 'projectName', value: extVar('projectName') },
      { name: 'clusterName', value: extVar('clusterName') },
      { name: 'clusterAddress', value: extVar('clusterAddress') },
    ],
    header: '// AUTO-GENERATED FILE\n\n',
  }
);

console.log(template);
```

**Output:**
```jsonnet
// AUTO-GENERATED FILE

{
  local projectName = std.extVar("projectName");
  local clusterName = std.extVar("clusterName");
  local clusterAddress = std.extVar("clusterAddress");

  apiVersion: "argoproj.io/v1alpha1",
  kind: "AppProject",
  metadata: {
    name: projectName,
    namespace: "argocd",
    annotations: {
      argocd.argoproj.io/sync-options: "Delete=false",
      cluster.name: clusterName,
    },
  },
  spec: {
    description: "Project for: " + clusterName,
    sourceRepos: ["*"],
    destinations: [
      {
        server: clusterAddress,
        namespace: "*",
      },
    ],
  },
}
```

## When to Use Which API

| Use Case | API | Example |
|----------|-----|---------|
| **Simple templates** | Object API | Plain JS objects with helpers |
| **Complex AST manipulation** | Builder API | Full control over AST nodes |
| **Familiar with yaml-updater** | Object API | Same `addInstructions` pattern |
| **Need low-level control** | Builder API | Manual AST construction |
| **Quick prototyping** | Object API | Faster, more intuitive |

## Running Examples

```bash
# See the Object API in action
npm run example:object-api

# See AST builders
npm run example:appproject-programmatic
```

## Key Benefits

1. **✅ JavaScript-Native** - Write normal JS objects
2. **✅ Minimal Learning Curve** - Familiar `addInstructions` pattern
3. **✅ Type-Safe** - Full TypeScript support
4. **✅ Flexible** - Use helpers only when needed
5. **✅ Consistent** - Same pattern as yaml-updater and object-updater

This API makes Jsonnet generation feel natural for JavaScript developers!
