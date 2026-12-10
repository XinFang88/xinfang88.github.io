let ready;

self.onmessage = async ({ data }) => {
  try {
    if (!ready) {
      importScripts('highs-1.8.0/highs.js');
      ready = self.Module({ locateFile: file => new URL('highs-1.8.0/' + file, self.location.href).href });
    }
    const highs = await ready;
    const options = { solver: 'simplex', time_limit: 3 };
    const network = highs.solve(data.networkLP, options);
    const benchmark = highs.solve(data.edLP, options);
    self.postMessage({ id: data.id, network, benchmark });
  } catch (error) {
    self.postMessage({ id: data.id, error: error.message || 'Solver error' });
  }
};
