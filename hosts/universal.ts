import type { HostConfig } from '../scripts/host-config';

const universal: HostConfig = {
  name: 'universal',
  displayName: 'Universal AI Tool',
  cliCommand: 'gstack',
  cliAliases: [],

  globalRoot: '.gstack/skills',
  localSkillRoot: '.gstack/skills',
  hostSubdir: '.gstack',
  usesEnvVars: true,

  frontmatter: {
    mode: 'allowlist',
    keepFields: ['name', 'description'],
    descriptionLimit: null,
  },

  generation: {
    generateMetadata: false,
    skipSkills: ['codex'],
  },

  pathRewrites: [
    { from: '~/.claude/skills/gstack', to: '~/.gstack/skills' },
    { from: '.claude/skills/gstack', to: '.gstack/skills' },
    { from: '.claude/skills', to: '.gstack/skills' },
  ],

  runtimeRoot: {
    globalSymlinks: ['bin', 'browse/dist', 'browse/bin', 'gstack-upgrade', 'ETHOS.md'],
    globalFiles: {
      'review': ['checklist.md', 'TODOS-format.md'],
    },
  },

  install: {
    prefixable: false,
    linkingStrategy: 'symlink-generated',
  },

  learningsMode: 'basic',
};

export default universal;
