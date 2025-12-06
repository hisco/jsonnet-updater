/**
 * AppProject Template Generation with Explicit Formatting Control
 *
 * This example demonstrates how to use the multiline option to control
 * array formatting explicitly, following the yaml-updater pattern.
 */

import { generate, Document } from '../src-peggy/index';
import * as b from '../src-peggy/builders';
import { writeFileSync } from 'fs';
import { join } from 'path';

/**
 * Build the AppProject template with explicit formatting control
 */
function buildAppProjectTemplate(): Document {
  const locals = [
    b.local('projectName', b.extVar('projectName')),
    b.local('clusterName', b.extVar('clusterName')),
    b.local('clusterAddress', b.extVar('clusterAddress')),
  ];

  const templateObject = b.object(
    [
      b.field('apiVersion', b.string('argoproj.io/v1alpha1')),
      b.field('kind', b.string('AppProject')),

      b.field(
        'metadata',
        b.object([
          b.field('name', b.identifier('projectName')),
          b.field('namespace', b.string('argocd')),
          b.field(
            'annotations',
            b.object([
              b.field(
                b.string('argocd.argoproj.io/sync-options'),
                b.string('Delete=false')
              ),
              b.field(b.string('cluster.name'), b.identifier('clusterName')),
              b.field(b.string('cluster.address'), b.identifier('clusterAddress')),
            ])
          ),
        ])
      ),

      b.field(
        'spec',
        b.object([
          b.field(
            'description',
            b.binary('+', b.string('AppProject for cluster: '), b.identifier('clusterName'))
          ),

          // Inline array (simple strings) - explicit control not needed
          b.field('sourceRepos', b.array([b.string('*')])),

          // Multi-line array (contains objects) - explicit multiline=true
          b.field(
            'destinations',
            b.array(
              [
                b.object([
                  b.field('server', b.identifier('clusterAddress')),
                  b.field('namespace', b.string('*')),
                ]),
              ],
              {
                comment: 'Allow deployments to this specific cluster',
                multiline: true, // EXPLICIT CONTROL: force multi-line
              }
            )
          ),

          // Multi-line array (contains objects) - explicit multiline=true
          b.field(
            'clusterResourceWhitelist',
            b.array(
              [
                b.object([
                  b.field('group', b.string('*')),
                  b.field('kind', b.string('*')),
                ]),
              ],
              {
                comment: 'Cluster-scoped resources whitelist',
                multiline: true, // EXPLICIT CONTROL: force multi-line
              }
            )
          ),

          // Multi-line array (contains objects) - explicit multiline=true
          b.field(
            'namespaceResourceWhitelist',
            b.array(
              [
                b.object([
                  b.field('group', b.string('*')),
                  b.field('kind', b.string('*')),
                ]),
              ],
              {
                comment: 'Namespace-scoped resources (allow all by default)',
                multiline: true, // EXPLICIT CONTROL: force multi-line
              }
            )
          ),
        ])
      ),
    ],
    locals
  );

  return {
    type: 'Document',
    body: templateObject,
  };
}

/**
 * Example 1: Generate with explicit formatting control
 */
function example1_ExplicitFormatting() {
  console.log('Example 1: Explicit Formatting Control\n');
  console.log('=' .repeat(70));

  const ast = buildAppProjectTemplate();
  const result = generate(ast, { indent: '  ', trailingCommas: true });

  console.log('\nGenerated Template with Explicit Formatting:\n');
  console.log(result);

  return result;
}

/**
 * Example 2: Force inline formatting (for comparison)
 */
function example2_ForceInline() {
  console.log('\n\nExample 2: Force Inline Formatting\n');
  console.log('=' .repeat(70));

  const locals = [
    b.local('projectName', b.extVar('projectName')),
    b.local('clusterName', b.extVar('clusterName')),
    b.local('clusterAddress', b.extVar('clusterAddress')),
  ];

  const templateObject = b.object(
    [
      b.field('apiVersion', b.string('argoproj.io/v1alpha1')),
      b.field('kind', b.string('AppProject')),
      b.field(
        'metadata',
        b.object([
          b.field('name', b.identifier('projectName')),
          b.field('namespace', b.string('argocd')),
        ])
      ),
      b.field(
        'spec',
        b.object([
          b.field('description', b.binary('+', b.string('AppProject for cluster: '), b.identifier('clusterName'))),
          // Force inline even though it contains objects (NOT RECOMMENDED!)
          b.field('sourceRepos', b.array([b.string('*')])),
          b.field(
            'destinations',
            b.array(
              [b.object([b.field('server', b.identifier('clusterAddress')), b.field('namespace', b.string('*'))])],
              { multiline: false } // EXPLICIT: force inline (not recommended for objects)
            )
          ),
        ])
      ),
    ],
    locals
  );

  const ast: Document = { type: 'Document', body: templateObject };
  const result = generate(ast, { indent: '  ' });

  console.log('\nGenerated Template (Forced Inline - Not Recommended):\n');
  console.log(result);
}

/**
 * Example 3: Mixed formatting - some inline, some multi-line
 */
function example3_MixedFormatting() {
  console.log('\n\nExample 3: Mixed Formatting\n');
  console.log('=' .repeat(70));

  const ast: Document = {
    type: 'Document',
    body: b.object([
      b.field('name', b.string('test')),

      // Simple array - inline (default)
      b.field('tags', b.array([b.string('tag1'), b.string('tag2'), b.string('tag3')])),

      // Force multi-line for simple strings (for better readability)
      b.field(
        'longTags',
        b.array(
          [b.string('very-long-tag-name-1'), b.string('very-long-tag-name-2'), b.string('very-long-tag-name-3')],
          { multiline: true } // EXPLICIT: make readable despite being simple strings
        )
      ),

      // Objects - auto multi-line (but can be explicit)
      b.field(
        'configs',
        b.array(
          [
            b.object([b.field('key', b.string('value1'))]),
            b.object([b.field('key', b.string('value2'))]),
          ],
          { multiline: true } // EXPLICIT: (redundant but clear)
        )
      ),
    ]),
  };

  const result = generate(ast, { indent: '  ', trailingCommas: true });

  console.log('\nMixed Formatting Example:\n');
  console.log(result);
}

/**
 * Example 4: Save with header and proper formatting
 */
function example4_SaveWithHeader() {
  console.log('\n\nExample 4: Save Template with Header\n');
  console.log('=' .repeat(70));

  const header = `// AUTO-GENERATED FILE - DO NOT EDIT MANUALLY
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

  const ast = buildAppProjectTemplate();
  const body = generate(ast, { indent: '  ', trailingCommas: true });
  const fullTemplate = header + body;

  const outputPath = join(__dirname, '../generated-appproject-formatted.jsonnet');
  writeFileSync(outputPath, fullTemplate, 'utf-8');

  console.log(`✓ Template saved to: ${outputPath}\n`);
  console.log('Full template:\n');
  console.log(fullTemplate);

  return fullTemplate;
}

// Run all examples
if (require.main === module) {
  console.log('AppProject Template Generation with Explicit Formatting Control');
  console.log('='.repeat(70));
  console.log();

  example1_ExplicitFormatting();
  example2_ForceInline();
  example3_MixedFormatting();
  example4_SaveWithHeader();

  console.log('\n\n' + '='.repeat(70));
  console.log('✓ All examples completed successfully!');
  console.log('='.repeat(70));
  console.log('\nKey Takeaways:');
  console.log('- Use multiline: true for arrays that should be multi-line');
  console.log('- Use multiline: false to force inline (use sparingly)');
  console.log('- Omit multiline to use automatic heuristics');
  console.log('- Objects in arrays are automatically multi-line unless forced inline');
}

export { buildAppProjectTemplate, example1_ExplicitFormatting, example2_ForceInline, example3_MixedFormatting, example4_SaveWithHeader };
