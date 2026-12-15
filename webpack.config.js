/**
 * Configuration Webpack de OGE Parser.
 * L'arborescence de sortie (`Model/ContentScript.bundle.js` et `View/gradesStyle.css`)
 * reprend la structure du manifest original d'OGE Parser v5.7 créé par Helix (`helix7090`,
 * Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg) — voir README.md (art. L122-6-1 CPI).
 */
const path = require('path');
const CopyPlugin = require('copy-webpack-plugin');

const VERSIONS = ['basic', 'origin', 'max'];
const TARGETS = ['chrome', 'firefox'];

function makeConfig(version, target) {
  const isFirefox = target === 'firefox';
  const outDir = path.resolve(__dirname, 'dist', version, target);
  const manifestFile = isFirefox ? 'manifest.firefox.json' : 'manifest.chrome.json';
  const entryFile = path.resolve(__dirname, 'src', 'versions', version, 'index.ts');

  const copyPatterns = [
    {
      from: path.resolve(__dirname, 'manifests', version, manifestFile),
      to: path.resolve(outDir, 'manifest.json'),
    },
    {
      from: path.resolve(__dirname, 'src/core/view/styles/gradesStyle.css'),
      to: path.resolve(outDir, 'View/gradesStyle.css'),
    },
    {
      from: path.resolve(__dirname, 'assets/icons'),
      to: path.resolve(outDir, 'icons'),
    },
  ];

  if (version === 'origin' || version === 'max') {
    copyPatterns.push({
      from: path.resolve(__dirname, 'src/versions/max/styles/rawTableGlass.css'),
      to: path.resolve(outDir, 'View/rawTableGlass.css'),
    });
  }

  if (version === 'max') {
    copyPatterns.push({
      from: path.resolve(__dirname, 'src/versions/max/styles/maxStyle.css'),
      to: path.resolve(outDir, 'View/maxStyle.css'),
    });
  }

  return {
    name: `${version}-${target}`,
    mode: 'production',
    entry: {
      'Model/ContentScript.bundle': entryFile,
    },
    output: {
      path: outDir,
      filename: '[name].js',
      clean: true,
    },
    resolve: {
      extensions: ['.ts', '.js'],
    },
    module: {
      rules: [
        {
          test: /\.ts$/,
          use: 'ts-loader',
          exclude: /node_modules/,
        },
      ],
    },
    plugins: [
      new CopyPlugin({
        patterns: copyPatterns,
      }),
    ],
    devtool: 'source-map',
  };
}

module.exports = (env) => {
  const selectedVersions = env && env.version ? [env.version] : VERSIONS;
  const selectedTargets = env && env.target ? [env.target] : TARGETS;

  const configs = [];
  for (const v of selectedVersions) {
    for (const t of selectedTargets) {
      configs.push(makeConfig(v, t));
    }
  }
  return configs;
};
