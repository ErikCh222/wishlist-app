export const DEFAULT_MCP_URL = 'https://api.efli.sk/mcp';

export const deriveMcpUrl = (apiUrl) => {
    if (typeof apiUrl !== 'string' || !apiUrl.trim()) {
        return DEFAULT_MCP_URL;
    }
    try {
        const parsed = new URL(apiUrl.trim());
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
            return DEFAULT_MCP_URL;
        }
        return `${parsed.origin}/mcp`;
    } catch {
        return DEFAULT_MCP_URL;
    }
};

export const getMcpServerUrl = () => deriveMcpUrl(import.meta.env.VITE_API_URL);
