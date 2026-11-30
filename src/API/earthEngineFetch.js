// Prompt for reconnection when an Earth Engine-backed request fails upstream.
export async function earthEngineFetch(...args) {
  const response = await fetch(...args);
  if (response.status === 502 && typeof window !== 'undefined') {
    window.dispatchEvent(new Event('earthengine:reconnect'));
  }
  return response;
}
