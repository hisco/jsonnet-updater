/**
 * Example: Patch API - Update existing Jsonnet files programmatically
 *
 * This demonstrates the patch API that works like git patch/merge:
 * - Updates only specified fields
 * - Adds new fields
 * - Preserves everything else (fields, locals, comments)
 * - Deep merges nested objects
 */

import { patchJsonnet, identifier, extVar, concat, addInstructions } from '../src-peggy/index';

console.log('='.repeat(80));
console.log('Patch API Examples');
console.log('='.repeat(80));
console.log();

// Example 1: Basic patch - update and add fields
console.log('Example 1: Basic Patch - Update & Add Fields');
console.log('-'.repeat(80));

const existing1 = `local oldVar = 'old-value';

{
  apiVersion: 'v1',
  kind: 'ConfigMap',
  metadata: {
    name: 'old-name',
    namespace: 'default',
  },
  data: {
    key1: 'value1',
  },
}`;

const result1 = patchJsonnet({
  jsonnetString: existing1,
  patches: {
    metadata: {
      name: identifier('newName'), // Update existing field
      labels: {
        // Add new nested field
        app: 'my-app',
      },
    },
    spec: {
      // Add completely new field
      replicas: 3,
    },
  },
  locals: [
    { name: 'newName', value: extVar('projectName') }, // Add new local
  ],
});

console.log('Original:');
console.log(existing1);
console.log('\nPatches applied:');
console.log('  - metadata.name: updated to identifier(\'newName\')');
console.log('  - metadata.labels: added');
console.log('  - spec: added');
console.log('  - local newName: added');
console.log('\nResult:');
console.log(result1.result);
console.log('\nSummary:');
console.log(`  Added fields: ${result1.addedFields.join(', ')}`);
console.log(`  Updated fields: ${result1.updatedFields.join(', ')}`);
console.log(`  Added locals: ${result1.addedLocals.join(', ')}`);
console.log();

// Example 2: Deep merge - nested object updates
console.log('Example 2: Deep Merge - Nested Objects');
console.log('-'.repeat(80));

const existing2 = `{
  metadata: {
    name: 'my-app',
    namespace: 'default',
    annotations: {
      'existing.annotation': 'value1',
    },
  },
  spec: {
    replicas: 1,
    template: {
      spec: {
        containers: [],
      },
    },
  },
}`;

const result2 = patchJsonnet({
  jsonnetString: existing2,
  patches: {
    metadata: {
      annotations: {
        'new.annotation': 'value2', // Add to existing annotations
      },
      labels: {
        // Add new sibling to annotations
        app: 'my-app',
      },
    },
    spec: {
      replicas: 3, // Update existing
    },
  },
});

console.log('Original:');
console.log(existing2);
console.log('\nPatches (deep merge):');
console.log('  - metadata.annotations[\'new.annotation\']: added');
console.log('  - metadata.labels: added');
console.log('  - spec.replicas: updated from 1 to 3');
console.log('\nResult:');
console.log(result2.result);
console.log();

// Example 3: Array formatting with addInstructions
console.log('Example 3: Patch with Array Formatting Control');
console.log('-'.repeat(80));

const existing3 = `{
  apiVersion: 'argoproj.io/v1alpha1',
  kind: 'AppProject',
  metadata: {
    name: 'old-project',
  },
}`;

const result3 = patchJsonnet({
  jsonnetString: existing3,
  patches: {
    metadata: {
      name: identifier('projectName'), // Update to variable
    },
    spec: {
      // Add new spec section
      sourceRepos: ['*'],
      ...addInstructions({ prop: 'destinations', multiline: true }),
      destinations: [
        {
          server: identifier('clusterAddress'),
          namespace: '*',
        },
      ],
    },
  },
  locals: [
    { name: 'projectName', value: extVar('projectName') },
    { name: 'clusterAddress', value: extVar('clusterAddress') },
  ],
});

console.log('Original:');
console.log(existing3);
console.log('\nPatches:');
console.log('  - metadata.name: updated to variable');
console.log('  - spec: added with multi-line destinations array');
console.log('  - locals: added');
console.log('\nResult:');
console.log(result3.result);
console.log();

// Example 4: Preserve existing locals while adding new ones
console.log('Example 4: Preserve Existing Locals');
console.log('-'.repeat(80));

const existing4 = `local existingVar1 = 'value1';
local existingVar2 = 'value2';

{
  field1: existingVar1,
  field2: existingVar2,
}`;

const result4 = patchJsonnet({
  jsonnetString: existing4,
  patches: {
    field3: identifier('newVar'), // Add new field
  },
  locals: [
    { name: 'newVar', value: extVar('newExtVar') }, // Add new local
    { name: 'existingVar2', value: extVar('updatedExtVar') }, // Update existing local
  ],
});

console.log('Original:');
console.log(existing4);
console.log('\nPatches:');
console.log('  - field3: added');
console.log('  - local newVar: added');
console.log('  - local existingVar2: updated');
console.log('\nResult:');
console.log(result4.result);
console.log('\nSummary:');
console.log(`  Added locals: ${result4.addedLocals.join(', ')}`);
console.log(`  Updated locals: ${result4.updatedLocals.join(', ')}`);
console.log();

// Example 5: Complex real-world scenario - AppProject patch
console.log('Example 5: Real-World AppProject Patch');
console.log('-'.repeat(80));

const existingAppProject = `// Existing AppProject with some custom fields
local projectName = 'legacy-project';
local clusterName = 'legacy-cluster';

{
  apiVersion: 'argoproj.io/v1alpha1',
  kind: 'AppProject',
  metadata: {
    name: projectName,
    namespace: 'argocd',
    annotations: {
      'legacy.annotation': 'keep-this',
    },
  },
  spec: {
    description: 'Legacy description',
    sourceRepos: ['https://legacy-repo.git'],
    customField: 'preserve-me',
  },
}`;

const resultAppProject = patchJsonnet({
  jsonnetString: existingAppProject,
  patches: {
    metadata: {
      annotations: {
        'cluster.name': identifier('clusterName'), // Add new annotation
        'cluster.address': identifier('clusterAddress'), // Add new annotation
      },
    },
    spec: {
      description: concat('AppProject for cluster: ', identifier('clusterName')), // Update
      ...addInstructions({ prop: 'destinations', multiline: true }),
      destinations: [
        // Add new array
        {
          server: identifier('clusterAddress'),
          namespace: '*',
        },
      ],
      ...addInstructions({ prop: 'clusterResourceWhitelist', multiline: true }),
      clusterResourceWhitelist: [
        // Add new array
        {
          group: '*',
          kind: '*',
        },
      ],
    },
  },
  locals: [
    { name: 'clusterAddress', value: extVar('clusterAddress') }, // Add new local
  ],
});

console.log('Original AppProject:');
console.log(existingAppProject);
console.log('\nPatches Applied:');
console.log('  - metadata.annotations: added cluster.name and cluster.address (preserved legacy.annotation)');
console.log('  - spec.description: updated to use concatenation');
console.log('  - spec.destinations: added');
console.log('  - spec.clusterResourceWhitelist: added');
console.log('  - spec.sourceRepos: PRESERVED');
console.log('  - spec.customField: PRESERVED');
console.log('  - local clusterAddress: added');
console.log('  - local projectName: PRESERVED');
console.log('  - local clusterName: PRESERVED');
console.log('\nResult:');
console.log(resultAppProject.result);
console.log('\nSummary:');
console.log(`  Added fields: ${resultAppProject.addedFields.join(', ')}`);
console.log(`  Updated fields: ${resultAppProject.updatedFields.join(', ')}`);
console.log(`  Added locals: ${resultAppProject.addedLocals.join(', ')}`);
console.log(`  Updated locals: ${resultAppProject.updatedLocals.join(', ')}`);
console.log();

console.log('='.repeat(80));
console.log('✓ All patch examples completed successfully!');
console.log('='.repeat(80));
console.log();
console.log('Key Features:');
console.log('1. Updates only specified fields - everything else preserved');
console.log('2. Deep merges nested objects automatically');
console.log('3. Adds new fields and locals');
console.log('4. Updates existing fields and locals');
console.log('5. Works like git patch/merge - minimal changes');
console.log('6. Developer doesn\'t need to know all existing fields');
console.log('7. Perfect for incremental updates to existing templates');
console.log();
