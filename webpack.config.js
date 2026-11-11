const path = require('path');
const CopyPlugin = require('copy-webpack-plugin');

function makeConfig(target) {
  const isFirefox = target === 'firefox';
  const outDir = path.resolve(__dirname, 'dist', target);
  const manifestFile = isFirefox ? 'manifest.firefox.json' : 'manifest.chrome.json';

  return {
    name: target,
    mode: 'production',
    entry: {
      'Model/ContentScript.bundle': './src/ContentScript.ts',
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
        patterns: [
          {
            from: path.resolve(__dirname, 'manifests', manifestFile),
            to: path.resolve(outDir, 'manifest.json'),
          },
          {
            from: path.resolve(__dirname, 'src/View/gradesStyle.css'),
            to: path.resolve(outDir, 'View/gradesStyle.css'),
          },
          {
            from: path.resolve(__dirname, 'assets/OGE-Parser-Logo.png'),
            to: path.resolve(outDir, 'OGE-Parser-Logo.png'),
          },
        ],
      }),
    ],
    devtool: 'source-map',
  };
}

module.exports = (env) => {
  if (env && env.target) {
    return makeConfig(env.target);
  }
  return [makeConfig('chrome'), makeConfig('firefox')];
};
