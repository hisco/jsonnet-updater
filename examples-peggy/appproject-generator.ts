/**
 * Example: Generating an ArgoCD AppProject Jsonnet Template
 *
 * This example demonstrates how to create the exact AppProject template
 * using the jsonnet-updater library programmatically.
 */

import { updateJsonnet, generate, parse } from '../src-peggy/index';
import { writeFileSync } from 'fs';
import { join } from 'path';

/**
 * Creates an ArgoCD AppProject Jsonnet template with external variables
 */
function createAppProjectTemplate(): string {
  // Define the base template structure
  const template = {
    // External variables passed from the ApplicationSet
    local: {
      projectName: "std.extVar('projectName')",
      clusterName: "std.extVar('clusterName')",
      clusterAddress: "std.extVar('clusterAddress')",
    },

    apiVersion: 'argoproj.io/v1alpha1',
    kind: 'AppProject',

    metadata: {
      name: 'projectName', // Will reference the local variable
      namespace: 'argocd',
      annotations: {
        'argocd.argoproj.io/sync-options': 'Delete=false',
        'cluster.name': 'clusterName', // Will reference the local variable
        'cluster.address': 'clusterAddress', // Will reference the local variable
      },
    },

    spec: {
      description: "'AppProject for cluster: ' + clusterName",

      // Allow all source repositories (can be restricted per cluster if needed)
      sourceRepos: ['*'],

      // Allow deployments to this specific cluster
      destinations: [
        {
          server: 'clusterAddress', // Will reference the local variable
          namespace: '*',
        },
      ],

      // Cluster-scoped resources whitelist
      clusterResourceWhitelist: [
        {
          group: '*',
          kind: '*',
        },
      ],

      // Namespace-scoped resources (allow all by default)
      namespaceResourceWhitelist: [
        {
          group: '*',
          kind: '*',
        },
      ],
    },
  };

  // Convert to Jsonnet string
  // Note: This is a simplified example. In practice, you'd construct the exact Jsonnet
  // with local variables properly defined inside the object.

  const jsonnetTemplate = `{
  // External variables passed from the ApplicationSet
  local projectName = std.extVar('projectName'),
  local clusterName = std.extVar('clusterName'),
  local clusterAddress = std.extVar('clusterAddress'),

  apiVersion: 'argoproj.io/v1alpha1',
  kind: 'AppProject',
  metadata: {
    name: projectName,
    namespace: 'argocd',
    annotations: {
      'argocd.argoproj.io/sync-options': 'Delete=false',
      'cluster.name': clusterName,
      'cluster.address': clusterAddress,
    },
  },
  spec: {
    description: 'AppProject for cluster: ' + clusterName,

    // Allow all source repositories (can be restricted per cluster if needed)
    sourceRepos: ['*'],

    // Allow deployments to this specific cluster
    destinations: [
      {
        server: clusterAddress,
        namespace: '*',
      },
    ],

    // Cluster-scoped resources whitelist
    clusterResourceWhitelist: [
      {
        group: '*',
        kind: '*',
      },
    ],

    // Namespace-scoped resources (allow all by default)
    namespaceResourceWhitelist: [
      {
        group: '*',
        kind: '*',
      },
    ],
  },
}`;

  return jsonnetTemplate;
}

/**
 * Example 1: Create and validate the template
 */
function example1_CreateTemplate() {
  console.log('Example 1: Creating AppProject Template\n');
  console.log('=' .repeat(60));

  const template = createAppProjectTemplate();

  // Validate that it parses correctly
  try {
    const ast = parse(template);
    console.log('✓ Template parses successfully');
    console.log(`✓ AST type: ${ast.body.type}`);

    // Generate formatted output
    const formatted = generate(ast, { indent: '  ' });
    console.log('\nFormatted template:\n');
    console.log(formatted);
  } catch (error) {
    console.error('✗ Error parsing template:', error);
  }
}

/**
 * Example 2: Customize the template for a specific cluster
 */
function example2_CustomizeTemplate() {
  console.log('\n\nExample 2: Customizing Template for Production Cluster\n');
  console.log('=' .repeat(60));

  const template = createAppProjectTemplate();

  // Customize for production: restrict source repos
  const result = updateJsonnet({
    jsonnetString: template,
    updates: {
      'spec.sourceRepos': [
        'https://github.com/myorg/production-apps/*',
        'https://github.com/myorg/common-configs/*',
      ],
      'metadata.namespace': 'argocd-production',
    },
  });

  console.log('Customized template for production:\n');
  console.log(result.result);
}

/**
 * Example 3: Add additional annotations
 */
function example3_AddAnnotations() {
  console.log('\n\nExample 3: Adding Custom Annotations\n');
  console.log('=' .repeat(60));

  const template = createAppProjectTemplate();

  const result = updateJsonnet({
    jsonnetString: template,
    updates: {
      'metadata.annotations.team': 'platform-engineering',
      'metadata.annotations.environment': 'production',
      'metadata.annotations.contact': 'platform@example.com',
    },
  });

  console.log('Template with additional annotations:\n');
  console.log(result.result);
}

/**
 * Example 4: Save template to file with header comments
 */
function example4_SaveTemplateWithComments() {
  console.log('\n\nExample 4: Saving Template with Header Comments\n');
  console.log('=' .repeat(60));

  const headerComments = `// AUTO-GENERATED FILE - DO NOT EDIT MANUALLY
//
// This Jsonnet template generates ArgoCD AppProject resources for each cluster.
// It is used by the cluster-appprojects ApplicationSet which scans
// cluster-config/*/config.json files.
//
// Purpose: Define AppProject structure with cluster-specific permissions
// Generated by: Infrastructure FS Generator Service
//
// To modify:
// - Update this template file for structural changes
// - Update cluster configurations in cluster-config/*/config.json for data
// - Regenerate using the infrastructure service
//
// External variables (passed from ApplicationSet):
// - projectName: Name of the AppProject resource (project-{cluster})
// - clusterName: Short cluster name without suffix
// - clusterAddress: Kubernetes API server address

`;

  const template = createAppProjectTemplate();
  const fullTemplate = headerComments + template;

  const outputPath = join(__dirname, '../generated-appproject-template.jsonnet');
  writeFileSync(outputPath, fullTemplate, 'utf-8');

  console.log(`✓ Template saved to: ${outputPath}`);
  console.log('\nFull template:\n');
  console.log(fullTemplate);
}

/**
 * Example 5: Validate external variable usage
 */
function example5_ValidateExternalVars() {
  console.log('\n\nExample 5: Validating External Variable Usage\n');
  console.log('=' .repeat(60));

  const template = createAppProjectTemplate();
  const result = updateJsonnet({ jsonnetString: template });

  // Check that all external variables are properly defined
  const requiredVars = [
    'std.extVar("projectName")',
    'std.extVar("clusterName")',
    'std.extVar("clusterAddress")',
  ];

  console.log('Checking external variables:');
  requiredVars.forEach(varDef => {
    const found = result.result.includes(varDef);
    console.log(`  ${found ? '✓' : '✗'} ${varDef}`);
  });

  // Check variable usage
  const usages = [
    { var: 'projectName', location: 'name: projectName' },
    { var: 'clusterName', location: '"cluster.name": clusterName' },
    { var: 'clusterAddress', location: 'server: clusterAddress' },
  ];

  console.log('\nChecking variable usage:');
  usages.forEach(({ var: varName, location }) => {
    const found = result.result.includes(location);
    console.log(`  ${found ? '✓' : '✗'} ${varName} used in: ${location}`);
  });
}

// Run all examples
if (require.main === module) {
  console.log('ArgoCD AppProject Template Generator Examples');
  console.log('='.repeat(60));
  console.log();

  example1_CreateTemplate();
  example2_CustomizeTemplate();
  example3_AddAnnotations();
  example4_SaveTemplateWithComments();
  example5_ValidateExternalVars();

  console.log('\n\n' + '='.repeat(60));
  console.log('All examples completed!');
  console.log('='.repeat(60));
}

export {
  createAppProjectTemplate,
  example1_CreateTemplate,
  example2_CustomizeTemplate,
  example3_AddAnnotations,
  example4_SaveTemplateWithComments,
  example5_ValidateExternalVars,
};
